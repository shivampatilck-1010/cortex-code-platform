import {
  applyBenchmarkRoomAction,
  BenchmarkActionPayload,
  BenchmarkParticipant,
  BenchmarkRoomStateData,
  computeTextChecksum,
  MAX_BENCHMARK_PARTICIPANTS,
  pruneBenchmarkParticipants,
  toBenchmarkRoomSnapshot,
} from './benchmark-collab';

export interface BenchmarkSocketAttachment {
  kind: 'benchmark';
  roomId: string;
  clientId?: string;
}

interface PersistedBenchmarkRoom {
  roomId: string;
  seq: number;
  participants: BenchmarkParticipant[];
}

const MAX_WS_PAYLOAD_BYTES = 256 * 1024;
const PERSIST_DEBOUNCE_MS = 600;

export function parseBenchmarkCollabPath(
  pathname: string
): { roomId: string; isWebSocketPath: boolean } | null {
  const prefix = '/api/v1/benchmark/collab/';
  if (!pathname.startsWith(prefix)) return null;
  const rest = pathname.slice(prefix.length).replace(/\/+$/, '');
  const parts = rest.split('/').filter(Boolean);
  if (parts.length === 1) {
    return { roomId: decodeURIComponent(parts[0]).trim(), isWebSocketPath: false };
  }
  if (parts.length === 2 && parts[1] === 'ws') {
    return { roomId: decodeURIComponent(parts[0]).trim(), isWebSocketPath: true };
  }
  return null;
}

/**
 * Isolated Durable Object handler for Benchmark Split Workspace rooms.
 * Keeps active collaboration state in memory for <1ms WebSocket broadcasts and
 * debounces durable storage writes so typing never waits on disk or D1 I/O.
 */
export class BenchmarkRoomDoHandler {
  private state: DurableObjectState | any;
  private roomId = '';
  private room: BenchmarkRoomStateData = {
    seq: 0,
    participants: new Map(),
  };
  private loaded = false;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private fallbackSockets: Set<any> = new Set();

  constructor(state: DurableObjectState | any) {
    this.state = state;
  }

  hasActivity(): boolean {
    return this.loaded || this.room.participants.size > 0 || this.fallbackSockets.size > 0;
  }

  ownsSocket(ws: any): boolean {
    if (this.fallbackSockets.has(ws)) return true;
    if (typeof ws?.deserializeAttachment === 'function') {
      try {
        const att = ws.deserializeAttachment();
        return Boolean(att && att.kind === 'benchmark');
      } catch {
        return false;
      }
    }
    return false;
  }

  private async ensureLoaded(hintRoomId?: string): Promise<void> {
    if (hintRoomId && !this.roomId) {
      this.roomId = hintRoomId;
    }
    if (this.loaded) return;
    this.loaded = true;
    try {
      const saved = (await this.state?.storage?.get?.('bench:room')) as
        | PersistedBenchmarkRoom
        | undefined;
      if (saved && typeof saved === 'object') {
        if (!this.roomId && typeof saved.roomId === 'string') {
          this.roomId = saved.roomId;
        }
        if (typeof saved.seq === 'number') {
          this.room.seq = saved.seq;
        }
        if (Array.isArray(saved.participants)) {
          for (const p of saved.participants) {
            if (p && typeof p.clientId === 'string') {
              this.room.participants.set(p.clientId, p);
            }
          }
        }
      }
    } catch {
      // Non-fatal storage restore error; fall back to clean memory state
    }
  }

  private schedulePersist(): void {
    if (!this.state?.storage?.put || this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      void this.flushStorage();
    }, PERSIST_DEBOUNCE_MS);
  }

  async flushStorage(): Promise<void> {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (!this.state?.storage?.put || !this.loaded) return;
    try {
      const payload: PersistedBenchmarkRoom = {
        roomId: this.roomId,
        seq: this.room.seq,
        participants: Array.from(this.room.participants.values()),
      };
      await this.state.storage.put('bench:room', payload);
    } catch {
      // Ignore transient storage write errors
    }
  }

  private getSockets(): any[] {
    const out: any[] = [];
    const seen = new Set<any>();
    if (typeof this.state?.getWebSockets === 'function') {
      try {
        const cfSockets = this.state.getWebSockets('bench');
        if (Array.isArray(cfSockets)) {
          for (const ws of cfSockets) {
            if (!seen.has(ws) && (ws.readyState === undefined || ws.readyState === 1)) {
              out.push(ws);
              seen.add(ws);
            }
          }
        }
      } catch {
        // Ignore hibernation tag lookup issues in mock envs
      }
    }
    for (const ws of this.fallbackSockets) {
      if (!seen.has(ws) && (ws.readyState === undefined || ws.readyState === 1)) {
        out.push(ws);
        seen.add(ws);
      }
    }
    return out;
  }

  private broadcast(payload: Record<string, unknown>, excludeWs?: any): void {
    const raw = JSON.stringify(payload);
    for (const ws of this.getSockets()) {
      if (ws === excludeWs) continue;
      if (ws.readyState !== undefined && ws.readyState !== 1) continue;
      try {
        ws.send(raw);
      } catch {
        this.fallbackSockets.delete(ws);
      }
    }
  }

  async handleFetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const parsedPath = parseBenchmarkCollabPath(url.pathname);
    const roomId = parsedPath?.roomId || this.roomId || 'default';
    await this.ensureLoaded(roomId);

    // WebSocket upgrade path: /api/v1/benchmark/collab/:roomId/ws
    if (request.headers.get('Upgrade') === 'websocket') {
      const origin = request.headers.get('Origin');
      if (origin && origin !== url.origin) {
        return new Response(JSON.stringify({ error: 'Cross-origin WebSocket rejected' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (this.getSockets().length >= 32) {
        return new Response(JSON.stringify({ error: 'Benchmark room socket limit reached' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      const rawClientId = url.searchParams.get('clientId')?.trim() || '';
      const clientId = /^[a-zA-Z0-9_-]{1,64}$/.test(rawClientId) ? rawClientId : undefined;
      const WsPairClass =
        typeof WebSocketPair !== 'undefined'
          ? WebSocketPair
          : (globalThis as any).WebSocketPair;

      let client: any;
      let server: any;
      if (typeof WsPairClass === 'function') {
        const pair = new WsPairClass();
        [client, server] = Object.values(pair) as [any, any];
      } else {
        const noopWs = () => ({
          readyState: 1,
          send: () => {},
          close: () => {},
          addEventListener: () => {},
          serializeAttachment: () => {},
          deserializeAttachment: () => null,
        });
        client = noopWs();
        server = noopWs();
      }

      const attachment: BenchmarkSocketAttachment = {
        kind: 'benchmark',
        roomId: this.roomId,
        clientId,
      };
      if (typeof server.serializeAttachment === 'function') {
        try {
          server.serializeAttachment(attachment);
        } catch {
          // Ignore test mock attachment errors
        }
      }

      const tags = ['bench', ...(clientId ? [`bench-client:${clientId}`] : [])];
      if (typeof this.state?.acceptWebSocket === 'function') {
        this.state.acceptWebSocket(server, tags);
      } else {
        if (typeof server.accept === 'function') server.accept();
        server.addEventListener('message', (ev: any) => {
          void this.handleWebSocketMessage(
            server,
            typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data),
            attachment
          );
        });
        server.addEventListener('close', () => {
          this.handleWebSocketClose(server);
        });
      }

      this.fallbackSockets.add(server);

      const now = Date.now();
      if (pruneBenchmarkParticipants(this.room, now)) {
        this.schedulePersist();
      }

      try {
        server.send(
          JSON.stringify({
            type: 'bench_snapshot',
            snapshot: toBenchmarkRoomSnapshot(this.roomId, this.room),
          })
        );
      } catch {
        // Ignore send errors before handshake completion
      }

      try {
        return new Response(null, { status: 101, webSocket: client });
      } catch {
        return new Response(null, { status: 200, webSocket: client });
      }
    }

    if (request.method === 'GET') {
      const now = Date.now();
      const pruned = pruneBenchmarkParticipants(this.room, now);
      if (pruned) {
        this.schedulePersist();
      }
      const sinceSeqParam = url.searchParams.get('sinceSeq');
      if (sinceSeqParam !== null) {
        const sinceSeq = Number(sinceSeqParam);
        if (Number.isFinite(sinceSeq) && this.room.seq <= sinceSeq && !pruned) {
          return new Response(null, { status: 204 });
        }
      }
      return new Response(JSON.stringify(toBenchmarkRoomSnapshot(this.roomId, this.room)), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    if (request.method === 'POST') {
      let body: BenchmarkActionPayload;
      try {
        body = (await request.json()) as BenchmarkActionPayload;
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid JSON body.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      const now = Date.now();
      const result = applyBenchmarkRoomAction(this.roomId, this.room, body, now);

      if (result.mutated) {
        if (body.action === 'join' || body.action === 'leave') {
          this.schedulePersist();
          if (result.snapshot) {
            this.broadcast({ type: 'bench_snapshot', snapshot: result.snapshot });
          }
        } else if (body.action === 'update') {
          this.schedulePersist();
          const cid = body.clientId || body.participant?.clientId;
          const updated = cid ? this.room.participants.get(cid) : undefined;
          if (updated && result.snapshot) {
            this.broadcast({
              type: 'bench_patch',
              roomId: this.roomId,
              seq: result.snapshot.seq,
              clientId: updated.clientId,
              name: updated.name,
              color: updated.color,
              ...(body.delta !== undefined
                ? { delta: body.delta, checksum: computeTextChecksum(updated.code) }
                : body.code !== undefined
                  ? { code: updated.code, checksum: computeTextChecksum(updated.code) }
                  : {}),
              ...(updated.cursor ? { cursor: updated.cursor } : {}),
              ...(body.language !== undefined ? { language: updated.language } : {}),
              ...(body.fileName !== undefined ? { fileName: updated.fileName } : {}),
              ...(body.metrics !== undefined ? { metrics: updated.metrics } : {}),
              updatedAt: updated.updatedAt,
            });
          }
        } else {
          this.schedulePersist();
        }
      }

      if (result.status !== 200) {
        return new Response(JSON.stringify({ error: result.error }), {
          status: result.status,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify(result.snapshot), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async handleWebSocketMessage(
    ws: any,
    raw: string,
    attachment?: BenchmarkSocketAttachment | null
  ): Promise<void> {
    if (raw.length > MAX_WS_PAYLOAD_BYTES) return;
    await this.ensureLoaded(attachment?.roomId);

    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'bench_ping') {
      try {
        ws.send(JSON.stringify({ type: 'bench_pong', ts: msg.ts || Date.now() }));
      } catch {}
      return;
    }

    if (msg.type === 'bench_sync_req') {
      try {
        ws.send(
          JSON.stringify({
            type: 'bench_snapshot',
            snapshot: toBenchmarkRoomSnapshot(this.roomId, this.room),
          })
        );
      } catch {}
      return;
    }

    const clientId =
      (typeof msg.clientId === 'string' && msg.clientId) || attachment?.clientId;
    if (!clientId) return;

    if (msg.type === 'bench_cursor') {
      const existing = this.room.participants.get(clientId);
      const now = Date.now();
      if (existing && msg.cursor) {
        this.room.participants.set(clientId, {
          ...existing,
          cursor: msg.cursor,
          updatedAt: now,
        });
      }
      this.broadcast(
        {
          type: 'bench_cursor',
          roomId: this.roomId,
          clientId,
          cursor: msg.cursor,
          typing: Boolean(msg.typing),
          updatedAt: now,
        },
        ws
      );
      return;
    }

    if (msg.type === 'bench_update') {
      const now = Date.now();
      const existing = this.room.participants.get(clientId);
      if (!existing && this.room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
        return;
      }

      const result = applyBenchmarkRoomAction(
        this.roomId,
        this.room,
        {
          action: 'update',
          clientId,
          participant: msg.participant,
          code: msg.code,
          delta: msg.delta,
          checksum: msg.checksum,
          cursor: msg.cursor,
          language: msg.language,
          fileName: msg.fileName,
          metrics: msg.metrics,
        },
        now
      );

      if (result.needsSync) {
        try {
          ws.send(
            JSON.stringify({
              type: 'bench_resync_req',
              clientId,
              roomId: this.roomId,
            })
          );
        } catch {}
        return;
      }

      if (result.mutated && result.snapshot) {
        const updated = this.room.participants.get(clientId);
        if (updated) {
          this.broadcast(
            {
              type: 'bench_patch',
              roomId: this.roomId,
              seq: result.snapshot.seq,
              clientId: updated.clientId,
              name: updated.name,
              color: updated.color,
              ...(msg.delta !== undefined
                ? {
                    delta: msg.delta,
                    checksum: msg.checksum || computeTextChecksum(updated.code),
                  }
                : msg.code !== undefined
                  ? {
                      code: updated.code,
                      checksum: msg.checksum || computeTextChecksum(updated.code),
                    }
                  : {}),
              ...(updated.cursor ? { cursor: updated.cursor } : {}),
              ...(msg.language !== undefined ? { language: updated.language } : {}),
              ...(msg.fileName !== undefined ? { fileName: updated.fileName } : {}),
              ...(msg.metrics !== undefined ? { metrics: updated.metrics } : {}),
              updatedAt: updated.updatedAt,
            },
            ws
          );
          this.schedulePersist();
        }
      }
    }
  }

  handleWebSocketClose(ws: any): void {
    this.fallbackSockets.delete(ws);
    if (this.fallbackSockets.size === 0 && this.getSockets().length === 0) {
      void this.flushStorage();
    }
  }
}
