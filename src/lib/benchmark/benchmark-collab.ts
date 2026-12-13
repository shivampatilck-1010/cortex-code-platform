/**
 * Cortex Benchmark Collaboration Engine
 *
 * Provides pure room-state & text-delta helpers plus a low-latency
 * WebSocket + BroadcastChannel + adaptive HTTP fallback collaboration client
 * supporting up to 4 concurrent benchmark participants.
 */

export const MAX_BENCHMARK_PARTICIPANTS = 4;
export const BENCHMARK_PARTICIPANT_TTL_MS = 60 * 60 * 1000;

export interface BenchmarkCursor {
  lineNumber: number;
  column: number;
}

export interface BenchmarkTextDelta {
  rangeOffset: number;
  rangeLength: number;
  text: string;
}

export interface BenchmarkPaneMetrics {
  executionTimeMs?: number;
  memoryKb?: number;
  timeComplexity?: string;
  spaceComplexity?: string;
  timeScore?: number;
  spaceScore?: number;
  status?: 'idle' | 'running' | 'success' | 'error';
  stdout?: string;
  stderr?: string;
}

export interface BenchmarkParticipant {
  clientId: string;
  name: string;
  color: string;
  code: string;
  language: string;
  fileName: string;
  cursor?: BenchmarkCursor;
  metrics?: BenchmarkPaneMetrics;
  joinedAt: number;
  updatedAt: number;
}

export interface BenchmarkRoomSnapshot {
  roomId: string;
  seq: number;
  participants: BenchmarkParticipant[];
  maxParticipants: number;
}

export interface BenchmarkPaneUpdate {
  code?: string;
  delta?: BenchmarkTextDelta;
  cursor?: BenchmarkCursor;
  language?: string;
  fileName?: string;
  metrics?: BenchmarkPaneMetrics;
}

export interface BenchmarkRemotePatchEvent {
  type: 'patch' | 'cursor';
  roomId: string;
  seq: number;
  clientId: string;
  name?: string;
  color?: string;
  code?: string;
  delta?: BenchmarkTextDelta;
  checksum?: string;
  cursor?: BenchmarkCursor;
  typing?: boolean;
  language?: string;
  fileName?: string;
  metrics?: BenchmarkPaneMetrics;
  updatedAt: number;
}

export type BenchmarkJoinParticipantInput = Omit<
  BenchmarkParticipant,
  'joinedAt' | 'updatedAt'
> &
  Partial<Pick<BenchmarkParticipant, 'joinedAt' | 'updatedAt'>>;

export interface BenchmarkRoomStateData {
  seq: number;
  participants: Map<string, BenchmarkParticipant>;
}

export interface BenchmarkActionPayload {
  action?: 'join' | 'update' | 'heartbeat' | 'leave';
  participant?: Partial<BenchmarkParticipant>;
  clientId?: string;
  joinedAt?: number;
  code?: string;
  delta?: BenchmarkTextDelta;
  checksum?: string;
  cursor?: BenchmarkCursor;
  language?: string;
  fileName?: string;
  metrics?: BenchmarkPaneMetrics;
}

export function buildBenchmarkInviteUrl(origin: string, roomId: string): string {
  return `${origin.replace(/\/+$/, '')}/ide?tab=benchmark&benchRoom=${encodeURIComponent(roomId)}`;
}

export function getBenchmarkGridClass(paneCount: number): string {
  if (paneCount <= 2) return 'grid-cols-2';
  if (paneCount === 3) return 'grid-cols-3';
  return 'grid-cols-2 grid-rows-2';
}

export function extractOptimizedCodeFromStream(text: string): string {
  if (!text) return '';
  const openFenceMatch = text.match(/```[a-zA-Z0-9_+-]*[ \t]*\r?\n/);
  if (openFenceMatch && openFenceMatch.index !== undefined) {
    const startIdx = openFenceMatch.index + openFenceMatch[0].length;
    const afterOpen = text.slice(startIdx);
    const closeIdx = afterOpen.indexOf('```');
    if (closeIdx !== -1) {
      return afterOpen.slice(0, closeIdx).trim();
    }
    return afterOpen.replace(/^\r?\n+/, '');
  }
  return text.trim();
}

/** Fast non-cryptographic length+FNV1a checksum to catch any delta drift in O(N). */
export function computeTextChecksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${text.length}:${(hash >>> 0).toString(36)}`;
}

/** Compute minimal single-range edit between prev and next text. */
export function computeMinimalTextDelta(
  prev: string,
  next: string
): BenchmarkTextDelta | null {
  if (prev === next) return null;
  let prefix = 0;
  const minLen = Math.min(prev.length, next.length);
  while (prefix < minLen && prev.charCodeAt(prefix) === next.charCodeAt(prefix)) {
    prefix++;
  }
  let prevEnd = prev.length;
  let nextEnd = next.length;
  while (
    prevEnd > prefix &&
    nextEnd > prefix &&
    prev.charCodeAt(prevEnd - 1) === next.charCodeAt(nextEnd - 1)
  ) {
    prevEnd--;
    nextEnd--;
  }
  return {
    rangeOffset: prefix,
    rangeLength: prevEnd - prefix,
    text: next.slice(prefix, nextEnd),
  };
}

/** Apply a single-range edit to source string, returning null on invalid bounds. */
export function applyBenchmarkTextDelta(
  source: string,
  delta: BenchmarkTextDelta
): string | null {
  if (
    !delta ||
    !Number.isInteger(delta.rangeOffset) ||
    !Number.isInteger(delta.rangeLength) ||
    delta.rangeOffset < 0 ||
    delta.rangeLength < 0 ||
    delta.rangeOffset + delta.rangeLength > source.length ||
    typeof delta.text !== 'string'
  ) {
    return null;
  }
  return (
    source.slice(0, delta.rangeOffset) +
    delta.text +
    source.slice(delta.rangeOffset + delta.rangeLength)
  );
}

/** Merge two sequential deltas into one when contiguous/nested, else return null. */
export function mergeContiguousDeltas(
  first: BenchmarkTextDelta,
  second: BenchmarkTextDelta
): BenchmarkTextDelta | null {
  const firstEndAfter = first.rangeOffset + first.text.length;
  // Pure append/insert right after previous insert
  if (second.rangeLength === 0 && second.rangeOffset === firstEndAfter) {
    return {
      rangeOffset: first.rangeOffset,
      rangeLength: first.rangeLength,
      text: first.text + second.text,
    };
  }
  // Single backspace/delete inside newly typed tail
  if (
    second.text.length === 0 &&
    second.rangeLength > 0 &&
    second.rangeOffset >= first.rangeOffset &&
    second.rangeOffset + second.rangeLength === firstEndAfter &&
    second.rangeLength <= first.text.length
  ) {
    return {
      rangeOffset: first.rangeOffset,
      rangeLength: first.rangeLength,
      text: first.text.slice(0, first.text.length - second.rangeLength),
    };
  }
  return null;
}

export function pruneBenchmarkParticipants(
  room: BenchmarkRoomStateData,
  now: number
): boolean {
  let removed = false;
  for (const [clientId, participant] of Array.from(room.participants.entries())) {
    if (now - participant.updatedAt > BENCHMARK_PARTICIPANT_TTL_MS) {
      room.participants.delete(clientId);
      removed = true;
    }
  }
  if (removed) {
    room.seq += 1;
  }
  return removed;
}

export function toBenchmarkRoomSnapshot(
  roomId: string,
  room: BenchmarkRoomStateData
): BenchmarkRoomSnapshot {
  return {
    roomId,
    seq: room.seq,
    participants: Array.from(room.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    ),
    maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
  };
}

export interface BenchmarkActionResult {
  status: number;
  snapshot?: BenchmarkRoomSnapshot;
  error?: string;
  mutated: boolean;
  needsSync?: boolean;
}

export function applyBenchmarkRoomAction(
  roomId: string,
  room: BenchmarkRoomStateData,
  body: BenchmarkActionPayload,
  now: number
): BenchmarkActionResult {
  const pruned = pruneBenchmarkParticipants(room, now);
  const action = body.action;

  if (action === 'join') {
    const incoming = body.participant;
    const clientId = incoming?.clientId || body.clientId;
    if (!clientId) {
      return { status: 400, error: 'clientId is required to join.', mutated: pruned };
    }

    const existing = room.participants.get(clientId);
    if (!existing && room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
      return {
        status: 409,
        error: 'Room is full (4/4 participants).',
        mutated: pruned,
      };
    }

    const participant: BenchmarkParticipant = {
      clientId,
      name: incoming?.name || existing?.name || 'Collaborator',
      color: incoming?.color || existing?.color || '#38bdf8',
      code: incoming?.code ?? existing?.code ?? '',
      language: incoming?.language ?? existing?.language ?? 'python',
      fileName: incoming?.fileName ?? existing?.fileName ?? 'main.py',
      ...(incoming?.cursor ?? existing?.cursor
        ? { cursor: incoming?.cursor ?? existing?.cursor }
        : {}),
      metrics: incoming?.metrics ?? existing?.metrics,
      joinedAt: incoming?.joinedAt ?? existing?.joinedAt ?? now,
      updatedAt: now,
    };

    room.participants.set(clientId, participant);
    room.seq += 1;
    return {
      status: 200,
      snapshot: toBenchmarkRoomSnapshot(roomId, room),
      mutated: true,
    };
  }

  if (action === 'update') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return { status: 400, error: 'clientId is required to update.', mutated: pruned };
    }

    const existing = room.participants.get(clientId);
    if (!existing) {
      if (room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
        return {
          status: 409,
          error: 'Room is full (4/4 participants).',
          mutated: pruned,
        };
      }
      if (body.code === undefined && body.delta !== undefined) {
        return { status: 409, error: 'Resync required.', mutated: pruned, needsSync: true };
      }
      room.participants.set(clientId, {
        clientId,
        name: body.participant?.name || 'Collaborator',
        color: body.participant?.color || '#38bdf8',
        code: body.code ?? '',
        language: body.language ?? 'python',
        fileName: body.fileName ?? 'main.py',
        ...(body.cursor ? { cursor: body.cursor } : {}),
        metrics: body.metrics,
        joinedAt: now,
        updatedAt: now,
      });
    } else {
      let nextCode = existing.code;
      if (body.code !== undefined) {
        nextCode = body.code;
      } else if (body.delta !== undefined) {
        const applied = applyBenchmarkTextDelta(existing.code, body.delta);
        if (applied === null || (body.checksum && computeTextChecksum(applied) !== body.checksum)) {
          return { status: 409, error: 'Resync required.', mutated: pruned, needsSync: true };
        }
        nextCode = applied;
      }

      room.participants.set(clientId, {
        ...existing,
        ...(body.participant?.name ? { name: body.participant.name } : {}),
        ...(body.participant?.color ? { color: body.participant.color } : {}),
        code: nextCode,
        ...(body.cursor ? { cursor: body.cursor } : {}),
        ...(body.language !== undefined ? { language: body.language } : {}),
        ...(body.fileName !== undefined ? { fileName: body.fileName } : {}),
        ...(body.metrics !== undefined ? { metrics: body.metrics } : {}),
        updatedAt: now,
      });
    }

    room.seq += 1;
    return {
      status: 200,
      snapshot: toBenchmarkRoomSnapshot(roomId, room),
      mutated: true,
    };
  }

  if (action === 'heartbeat') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return { status: 400, error: 'clientId is required for heartbeat.', mutated: pruned };
    }

    const existing = room.participants.get(clientId);
    if (existing) {
      room.participants.set(clientId, { ...existing, updatedAt: now });
      if (pruned) room.seq += 1;
      return {
        status: 200,
        snapshot: toBenchmarkRoomSnapshot(roomId, room),
        mutated: true,
      };
    }

    if (room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
      return {
        status: 409,
        error: 'Room is full (4/4 participants).',
        mutated: pruned,
      };
    }

    if (body.participant) {
      room.participants.set(clientId, {
        clientId,
        name: body.participant.name || 'Collaborator',
        color: body.participant.color || '#38bdf8',
        code: body.participant.code ?? '',
        language: body.participant.language ?? 'python',
        fileName: body.participant.fileName ?? 'main.py',
        ...(body.participant.cursor ? { cursor: body.participant.cursor } : {}),
        metrics: body.participant.metrics,
        joinedAt: body.participant.joinedAt ?? now,
        updatedAt: now,
      });
      room.seq += 1;
      return {
        status: 200,
        snapshot: toBenchmarkRoomSnapshot(roomId, room),
        mutated: true,
      };
    }

    return {
      status: 200,
      snapshot: toBenchmarkRoomSnapshot(roomId, room),
      mutated: pruned,
    };
  }

  if (action === 'leave') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return { status: 400, error: 'clientId is required to leave.', mutated: pruned };
    }

    const existing = room.participants.get(clientId);
    if (
      existing &&
      typeof body.joinedAt === 'number' &&
      existing.joinedAt > body.joinedAt
    ) {
      return {
        status: 200,
        snapshot: toBenchmarkRoomSnapshot(roomId, room),
        mutated: pruned,
      };
    }

    const deleted = room.participants.delete(clientId);
    if (deleted) room.seq += 1;
    return {
      status: 200,
      snapshot: toBenchmarkRoomSnapshot(roomId, room),
      mutated: deleted || pruned,
    };
  }

  return { status: 400, error: 'Unsupported action.', mutated: pruned };
}

export class BenchmarkCollabClient {
  private roomId: string | null = null;
  private localParticipant: BenchmarkParticipant | null = null;
  private snapshot: BenchmarkRoomSnapshot | null = null;
  private lastServerSeq = 0;
  private listeners: Set<(snapshot: BenchmarkRoomSnapshot) => void> = new Set();
  private remotePatchListeners: Set<(event: BenchmarkRemotePatchEvent) => void> = new Set();
  private transportListeners: Set<(connected: boolean) => void> = new Set();
  private channel: BroadcastChannel | null = null;
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private wsReconnectAttempt = 0;
  private wsPingTimer: ReturnType<typeof setInterval> | null = null;
  private wsRoomGen = 0;
  private lastWsSendAt = 0;
  private pendingWsPatch: BenchmarkPaneUpdate | null = null;
  private wsFlushTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private isPolling = false;
  private pollIntervalMs: number;
  private heartbeatIntervalMs = 25000;
  private pendingPatch: BenchmarkPaneUpdate | null = null;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private isFlushing = false;
  private syncThrottleMs = 16;
  private snapshotSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private cursorSendTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingCursor: BenchmarkCursor | null = null;
  private lastCursorSendAt = 0;
  private lastSentCursor: BenchmarkCursor | null = null;

  constructor(pollIntervalMs = 200) {
    this.pollIntervalMs = pollIntervalMs;
  }

  getSnapshot(): BenchmarkRoomSnapshot | null {
    return this.snapshot;
  }

  isRealtimeConnected(): boolean {
    return this.wsConnected;
  }

  subscribe(cb: (snapshot: BenchmarkRoomSnapshot) => void): () => void {
    this.listeners.add(cb);
    if (this.snapshot) {
      cb(this.snapshot);
    }
    return () => {
      this.listeners.delete(cb);
    };
  }

  subscribeRemotePatch(cb: (event: BenchmarkRemotePatchEvent) => void): () => void {
    this.remotePatchListeners.add(cb);
    return () => {
      this.remotePatchListeners.delete(cb);
    };
  }

  subscribeTransport(cb: (connected: boolean) => void): () => void {
    this.transportListeners.add(cb);
    cb(this.wsConnected);
    return () => {
      this.transportListeners.delete(cb);
    };
  }

  private setWsConnected(connected: boolean): void {
    if (this.wsConnected === connected) return;
    this.wsConnected = connected;
    for (const cb of Array.from(this.transportListeners)) {
      cb(connected);
    }
    this.restartPollTimer();
  }

  private emitSnapshot(next: BenchmarkRoomSnapshot): void {
    this.snapshot = next;
    for (const cb of Array.from(this.listeners)) {
      cb(next);
    }
  }

  private emitRemotePatch(event: BenchmarkRemotePatchEvent): void {
    for (const cb of Array.from(this.remotePatchListeners)) {
      cb(event);
    }
  }

  private scheduleSnapshotMirror(): void {
    if (this.snapshotSyncTimer || !this.snapshot) return;
    this.snapshotSyncTimer = setTimeout(() => {
      this.snapshotSyncTimer = null;
      if (this.snapshot) {
        this.emitSnapshot({ ...this.snapshot });
      }
    }, 280);
  }

  private handleIncomingRemotePatch(msg: BenchmarkRemotePatchEvent): void {
    if (!this.roomId || msg.clientId === this.localParticipant?.clientId) return;
    if (msg.seq > this.lastServerSeq) {
      this.lastServerSeq = msg.seq;
    }

    const current: BenchmarkRoomSnapshot = this.snapshot || {
      roomId: this.roomId,
      seq: msg.seq,
      participants: [],
      maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
    };

    const idx = current.participants.findIndex((p) => p.clientId === msg.clientId);
    const prevParticipant = idx !== -1 ? current.participants[idx] : null;
    let nextCode = prevParticipant?.code ?? '';

    if (msg.code !== undefined) {
      nextCode = msg.code;
    } else if (msg.delta !== undefined && prevParticipant) {
      const applied = applyBenchmarkTextDelta(prevParticipant.code, msg.delta);
      if (applied !== null && (!msg.checksum || computeTextChecksum(applied) === msg.checksum)) {
        nextCode = applied;
      } else {
        // Checksum or offset mismatch: request an authoritative snapshot over WS once
        this.sendWsFrame({ type: 'bench_sync_req', clientId: this.localParticipant?.clientId });
        return;
      }
    } else if (msg.delta !== undefined && !prevParticipant) {
      this.sendWsFrame({ type: 'bench_sync_req', clientId: this.localParticipant?.clientId });
      return;
    }

    const updatedParticipant: BenchmarkParticipant = prevParticipant
      ? {
          ...prevParticipant,
          ...(msg.name ? { name: msg.name } : {}),
          ...(msg.color ? { color: msg.color } : {}),
          code: nextCode,
          ...(msg.cursor ? { cursor: msg.cursor } : {}),
          ...(msg.language !== undefined ? { language: msg.language } : {}),
          ...(msg.fileName !== undefined ? { fileName: msg.fileName } : {}),
          ...(msg.metrics !== undefined ? { metrics: msg.metrics } : {}),
          updatedAt: msg.updatedAt || Date.now(),
        }
      : {
          clientId: msg.clientId,
          name: msg.name || 'Collaborator',
          color: msg.color || '#38bdf8',
          code: nextCode,
          language: msg.language || 'python',
          fileName: msg.fileName || 'main.py',
          ...(msg.cursor ? { cursor: msg.cursor } : {}),
          ...(msg.metrics !== undefined ? { metrics: msg.metrics } : {}),
          joinedAt: msg.updatedAt || Date.now(),
          updatedAt: msg.updatedAt || Date.now(),
        };

    const nextParticipants =
      idx !== -1
        ? current.participants.map((p, i) => (i === idx ? updatedParticipant : p))
        : current.participants.length < MAX_BENCHMARK_PARTICIPANTS
          ? [...current.participants, updatedParticipant]
          : current.participants;

    const structuralChange =
      !prevParticipant ||
      prevParticipant.language !== updatedParticipant.language ||
      prevParticipant.name !== updatedParticipant.name ||
      prevParticipant.color !== updatedParticipant.color ||
      prevParticipant.metrics?.status !== updatedParticipant.metrics?.status ||
      prevParticipant.metrics?.executionTimeMs !== updatedParticipant.metrics?.executionTimeMs ||
      prevParticipant.metrics?.stdout !== updatedParticipant.metrics?.stdout ||
      prevParticipant.metrics?.stderr !== updatedParticipant.metrics?.stderr;

    const nextSnap: BenchmarkRoomSnapshot = {
      ...current,
      seq: Math.max(current.seq + 1, msg.seq),
      participants: nextParticipants,
    };

    if (structuralChange) {
      this.emitSnapshot(nextSnap);
    } else {
      this.snapshot = nextSnap;
      this.scheduleSnapshotMirror();
    }

    // Deliver directly to remote Monaco editor listeners for <1ms incremental edit + caret glide
    this.emitRemotePatch({
      ...msg,
      code: nextCode,
    });
  }

  private mergeRemoteParticipant(participant: BenchmarkParticipant): void {
    const current: BenchmarkRoomSnapshot = this.snapshot || {
      roomId: this.roomId || '',
      seq: 0,
      participants: [],
      maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
    };
    const idx = current.participants.findIndex((p) => p.clientId === participant.clientId);
    const prev = idx !== -1 ? current.participants[idx] : null;
    let nextParticipants: BenchmarkParticipant[];
    if (idx !== -1) {
      nextParticipants = current.participants.map((p, i) => (i === idx ? participant : p));
    } else if (current.participants.length < MAX_BENCHMARK_PARTICIPANTS) {
      nextParticipants = [...current.participants, participant];
    } else {
      return;
    }

    const codeOnlyUpdate =
      prev !== null &&
      prev.name === participant.name &&
      prev.color === participant.color &&
      prev.language === participant.language &&
      prev.metrics?.status === participant.metrics?.status &&
      prev.metrics?.executionTimeMs === participant.metrics?.executionTimeMs;

    const nextSnap: BenchmarkRoomSnapshot = {
      ...current,
      seq: current.seq + 1,
      participants: nextParticipants,
    };

    if (codeOnlyUpdate && this.remotePatchListeners.size > 0) {
      this.snapshot = nextSnap;
      this.scheduleSnapshotMirror();
    } else {
      this.emitSnapshot(nextSnap);
    }

    if (participant.clientId !== this.localParticipant?.clientId) {
      this.emitRemotePatch({
        type: 'patch',
        roomId: current.roomId,
        seq: nextSnap.seq,
        clientId: participant.clientId,
        name: participant.name,
        color: participant.color,
        code: participant.code,
        cursor: participant.cursor,
        language: participant.language,
        fileName: participant.fileName,
        metrics: participant.metrics,
        updatedAt: participant.updatedAt,
      });
    }
  }

  private removeRemoteParticipant(clientId: string): void {
    if (!this.snapshot) return;
    this.emitSnapshot({
      ...this.snapshot,
      seq: this.snapshot.seq + 1,
      participants: this.snapshot.participants.filter((p) => p.clientId !== clientId),
    });
  }

  private postToBroadcastChannel(payload: unknown): void {
    if (!this.channel) return;
    try {
      this.channel.postMessage(payload);
    } catch {
      // Ignore closed channel errors
    }
  }

  private sendWsFrame(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== 1) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private connectWebSocket(roomId: string, clientId: string, gen: number): void {
    if (
      typeof window === 'undefined' ||
      typeof WebSocket === 'undefined' ||
      !window.location?.host
    ) {
      return;
    }
    this.closeWebSocket();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/api/v1/benchmark/collab/${encodeURIComponent(
      roomId
    )}/ws?clientId=${encodeURIComponent(clientId)}`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.wsRoomGen !== gen || this.ws !== ws) {
          ws.close();
          return;
        }
        this.wsReconnectAttempt = 0;
        this.setWsConnected(true);
        // Reconcile local participant state over WS immediately after open
        if (this.localParticipant) {
          this.sendWsFrame({
            type: 'bench_update',
            clientId: this.localParticipant.clientId,
            participant: {
              name: this.localParticipant.name,
              color: this.localParticipant.color,
            },
            code: this.localParticipant.code,
            checksum: computeTextChecksum(this.localParticipant.code),
            ...(this.localParticipant.cursor ? { cursor: this.localParticipant.cursor } : {}),
            language: this.localParticipant.language,
            fileName: this.localParticipant.fileName,
          });
        }
        if (this.wsPingTimer) clearInterval(this.wsPingTimer);
        this.wsPingTimer = setInterval(() => {
          this.sendWsFrame({ type: 'bench_ping', ts: Date.now() });
        }, 20000);
      };

      ws.onmessage = (ev: MessageEvent) => {
        if (this.wsRoomGen !== gen || typeof ev.data !== 'string') return;
        try {
          const msg = JSON.parse(ev.data);
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'bench_patch' && msg.clientId) {
            this.handleIncomingRemotePatch({
              ...msg,
              type: 'patch',
            } as BenchmarkRemotePatchEvent);
          } else if (msg.type === 'bench_cursor' && msg.clientId) {
            if (msg.clientId !== this.localParticipant?.clientId && msg.cursor) {
              this.emitRemotePatch({
                type: 'cursor',
                roomId: this.roomId || roomId,
                seq: this.snapshot?.seq ?? 0,
                clientId: msg.clientId,
                cursor: msg.cursor,
                typing: Boolean(msg.typing),
                updatedAt: msg.updatedAt || Date.now(),
              });
            }
          } else if (msg.type === 'bench_resync_req') {
            if (this.localParticipant) {
              this.sendWsFrame({
                type: 'bench_update',
                clientId: this.localParticipant.clientId,
                participant: {
                  name: this.localParticipant.name,
                  color: this.localParticipant.color,
                },
                code: this.localParticipant.code,
                checksum: computeTextChecksum(this.localParticipant.code),
                ...(this.localParticipant.cursor ? { cursor: this.localParticipant.cursor } : {}),
                language: this.localParticipant.language,
                fileName: this.localParticipant.fileName,
              });
            }
          } else if (msg.type === 'bench_snapshot' && msg.snapshot) {
            const incoming = msg.snapshot as BenchmarkRoomSnapshot;
            this.applyAuthoritativeSnapshot(incoming);
          }
        } catch {
          // Ignore malformed WS frames
        }
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
        if (this.wsPingTimer) {
          clearInterval(this.wsPingTimer);
          this.wsPingTimer = null;
        }
        this.setWsConnected(false);
        if (this.wsRoomGen === gen && this.roomId === roomId) {
          const delay = Math.min(2000, 250 * Math.pow(2, this.wsReconnectAttempt));
          this.wsReconnectAttempt = Math.min(4, this.wsReconnectAttempt + 1);
          this.wsReconnectTimer = setTimeout(() => {
            this.wsReconnectTimer = null;
            if (this.wsRoomGen === gen && this.roomId === roomId && this.localParticipant) {
              this.connectWebSocket(roomId, this.localParticipant.clientId, gen);
            }
          }, delay);
        }
      };

      ws.onerror = () => {
        // Close handler manages reconnect & HTTP poll continuity
      };
    } catch {
      // Non-WS environment falls back silently to HTTP/BroadcastChannel
    }
  }

  private closeWebSocket(): void {
    if (this.wsReconnectTimer) {
      clearTimeout(this.wsReconnectTimer);
      this.wsReconnectTimer = null;
    }
    if (this.wsFlushTimer) {
      clearTimeout(this.wsFlushTimer);
      this.wsFlushTimer = null;
    }
    this.pendingWsPatch = null;
    if (this.wsPingTimer) {
      clearInterval(this.wsPingTimer);
      this.wsPingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
    this.wsConnected = false;
  }

  private applyAuthoritativeSnapshot(data: BenchmarkRoomSnapshot): void {
    if (!data || !Array.isArray(data.participants)) return;
    if (!this.snapshot || data.seq > this.lastServerSeq) {
      this.lastServerSeq = Math.max(this.lastServerSeq, data.seq);
      const latestLocal = this.localParticipant;
      let participants = data.participants;
      if (latestLocal) {
        const hasLocal = participants.some((p) => p.clientId === latestLocal.clientId);
        if (!hasLocal && participants.length < MAX_BENCHMARK_PARTICIPANTS) {
          participants = [...participants, latestLocal];
        } else {
          participants = participants.map((p) =>
            p.clientId === latestLocal.clientId &&
            (this.isFlushing ||
              this.pendingPatch !== null ||
              this.pendingWsPatch !== null ||
              latestLocal.updatedAt > p.updatedAt)
              ? latestLocal
              : p
          );
        }
      }
      const prevSnap = this.snapshot;
      const nextSnap: BenchmarkRoomSnapshot = {
        ...data,
        seq: Math.max(data.seq, this.snapshot?.seq ?? 0),
        participants,
      };
      if (this.hasSnapshotVisualChange(prevSnap, nextSnap, latestLocal?.clientId)) {
        this.emitSnapshot(nextSnap);
        if (latestLocal) {
          for (const p of nextSnap.participants) {
            if (p.clientId === latestLocal.clientId) continue;
            const prevP = prevSnap?.participants.find((o) => o.clientId === p.clientId);
            if (!prevP || prevP.code !== p.code || prevP.cursor !== p.cursor) {
              this.emitRemotePatch({
                type: 'patch',
                roomId: nextSnap.roomId,
                seq: nextSnap.seq,
                clientId: p.clientId,
                name: p.name,
                color: p.color,
                code: p.code,
                cursor: p.cursor,
                language: p.language,
                fileName: p.fileName,
                metrics: p.metrics,
                updatedAt: p.updatedAt,
              });
            }
          }
        }
      } else {
        this.snapshot = nextSnap;
      }
    }
  }

  private async postApi(
    body: Record<string, unknown>,
    targetRoomId?: string
  ): Promise<BenchmarkRoomSnapshot | null> {
    const rid = targetRoomId ?? this.roomId;
    if (!rid || typeof fetch === 'undefined') return null;
    try {
      const res = await fetch(
        `/api/v1/benchmark/collab/${encodeURIComponent(rid)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 409) {
          const err = new Error(data?.error || 'Room is full (4/4 participants).');
          (err as Error & { status?: number }).status = 409;
          throw err;
        }
        return null;
      }
      return data as BenchmarkRoomSnapshot;
    } catch (err) {
      if (
        err instanceof Error &&
        ((err as Error & { status?: number }).status === 409 ||
          err.message.includes('Room is full'))
      ) {
        throw err;
      }
      return null;
    }
  }

  private hasSnapshotVisualChange(
    prev: BenchmarkRoomSnapshot | null,
    next: BenchmarkRoomSnapshot,
    localClientId?: string
  ): boolean {
    if (!prev) return true;
    if (prev.participants.length !== next.participants.length) return true;
    const prevMap = new Map(prev.participants.map((p) => [p.clientId, p]));
    for (const p of next.participants) {
      const old = prevMap.get(p.clientId);
      if (!old) return true;
      if (p.clientId === localClientId) {
        if (old.name !== p.name || old.color !== p.color || old.language !== p.language) {
          return true;
        }
        continue;
      }
      if (
        old.code !== p.code ||
        old.language !== p.language ||
        old.name !== p.name ||
        old.color !== p.color ||
        old.metrics?.executionTimeMs !== p.metrics?.executionTimeMs ||
        old.metrics?.status !== p.metrics?.status ||
        old.metrics?.stdout !== p.metrics?.stdout ||
        old.metrics?.stderr !== p.metrics?.stderr
      ) {
        return true;
      }
    }
    return false;
  }

  private async pollOnce(): Promise<void> {
    if (!this.roomId || typeof fetch === 'undefined' || this.isPolling) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.isPolling = true;
    try {
      const res = await fetch(
        `/api/v1/benchmark/collab/${encodeURIComponent(this.roomId)}?sinceSeq=${this.lastServerSeq}`,
        { cache: 'no-store' }
      );
      if (res.status === 204 || !res.ok) return;
      const data = (await res.json()) as BenchmarkRoomSnapshot;
      this.applyAuthoritativeSnapshot(data);
    } catch {
      // Ignore transient polling failures
    } finally {
      this.isPolling = false;
    }
  }

  private restartPollTimer(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (typeof setInterval === 'undefined' || this.pollIntervalMs <= 0 || !this.roomId) {
      return;
    }
    // When WebSocket push is active, slow down HTTP backup poll to 8s reconciliation
    const interval = this.wsConnected ? Math.max(8000, this.pollIntervalMs) : this.pollIntervalMs;
    this.pollTimer = setInterval(() => {
      void this.pollOnce();
    }, interval);
  }

  async join(
    roomId: string,
    initialParticipant: BenchmarkJoinParticipantInput
  ): Promise<BenchmarkRoomSnapshot> {
    await this.leave();

    const now = Date.now();
    const participant: BenchmarkParticipant = {
      ...initialParticipant,
      joinedAt: initialParticipant.joinedAt ?? now,
      updatedAt: initialParticipant.updatedAt ?? now,
    };

    let serverSnapshot: BenchmarkRoomSnapshot | null = null;
    try {
      serverSnapshot = await this.postApi(
        {
          action: 'join',
          participant,
        },
        roomId
      );
    } catch (err) {
      this.roomId = null;
      this.localParticipant = null;
      this.snapshot = null;
      this.lastServerSeq = 0;
      throw err;
    }

    if (serverSnapshot) {
      this.lastServerSeq = Math.max(this.lastServerSeq, serverSnapshot.seq);
    }

    this.roomId = roomId;
    this.localParticipant = participant;
    const gen = ++this.wsRoomGen;

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`cortex-benchmark-collab-${roomId}`);
      this.channel.onmessage = (event: MessageEvent) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'snapshot' && msg.snapshot) {
          const incoming = msg.snapshot as BenchmarkRoomSnapshot;
          if (!this.snapshot || incoming.seq >= this.snapshot.seq) {
            this.emitSnapshot(incoming);
          }
        } else if (msg.type === 'bench_patch' && msg.clientId) {
          this.handleIncomingRemotePatch({
            ...msg,
            type: 'patch',
          } as BenchmarkRemotePatchEvent);
        } else if (msg.type === 'bench_cursor' && msg.clientId) {
          if (msg.clientId !== this.localParticipant?.clientId && msg.cursor) {
            this.emitRemotePatch({
              type: 'cursor',
              roomId: this.roomId || roomId,
              seq: this.snapshot?.seq ?? 0,
              clientId: msg.clientId,
              cursor: msg.cursor,
              typing: Boolean(msg.typing),
              updatedAt: msg.updatedAt || Date.now(),
            });
          }
        } else if (
          (msg.type === 'join' || msg.type === 'update') &&
          msg.participant
        ) {
          this.mergeRemoteParticipant(msg.participant as BenchmarkParticipant);
        } else if (msg.type === 'leave' && typeof msg.clientId === 'string') {
          this.removeRemoteParticipant(msg.clientId);
        }
      };
    }

    const initialSnapshot: BenchmarkRoomSnapshot = serverSnapshot || {
      roomId,
      seq: 1,
      participants: [participant],
      maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
    };

    this.emitSnapshot(initialSnapshot);
    this.postToBroadcastChannel({ type: 'join', participant });

    this.connectWebSocket(roomId, participant.clientId, gen);
    this.restartPollTimer();

    if (typeof setInterval !== 'undefined') {
      this.heartbeatTimer = setInterval(() => {
        void this.sendHeartbeat();
      }, this.heartbeatIntervalMs);
    }

    return initialSnapshot;
  }

  private async sendHeartbeat(): Promise<void> {
    if (!this.roomId || !this.localParticipant) return;
    this.localParticipant = {
      ...this.localParticipant,
      updatedAt: Date.now(),
    };
    try {
      await this.postApi({
        action: 'heartbeat',
        clientId: this.localParticipant.clientId,
        participant: this.localParticipant,
      });
    } catch {
      // Ignore transient heartbeat errors
    }
  }

  private flushWsPatch(): void {
    if (!this.pendingWsPatch || !this.roomId || !this.localParticipant) return;
    const patch = this.pendingWsPatch;
    this.pendingWsPatch = null;
    this.lastWsSendAt = Date.now();
    const localAtSend = this.localParticipant;

    const useDelta =
      patch.delta !== undefined &&
      patch.delta.text.length < Math.max(64, Math.floor(localAtSend.code.length * 0.5));

    const sent = this.sendWsFrame({
      type: 'bench_update',
      clientId: localAtSend.clientId,
      participant: {
        name: localAtSend.name,
        color: localAtSend.color,
      },
      ...(useDelta && patch.delta
        ? {
            delta: patch.delta,
            checksum: computeTextChecksum(localAtSend.code),
          }
        : patch.code !== undefined
          ? {
              code: localAtSend.code,
              checksum: computeTextChecksum(localAtSend.code),
            }
          : {}),
      ...(patch.cursor ? { cursor: patch.cursor } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.fileName !== undefined ? { fileName: patch.fileName } : {}),
      ...(patch.metrics !== undefined ? { metrics: patch.metrics } : {}),
    });

    if (!sent) {
      // Socket closed before send; enqueue into HTTP fallback
      this.pendingPatch = {
        ...(this.pendingPatch || {}),
        ...patch,
        ...(patch.code === undefined && patch.delta !== undefined
          ? { code: localAtSend.code }
          : {}),
      };
      if (!this.isFlushing && !this.flushTimer) {
        this.flushTimer = setTimeout(() => {
          this.flushTimer = null;
          void this.flushPendingUpdates();
        }, 0);
      }
    }
  }

  private async flushPendingUpdates(): Promise<void> {
    if (this.isFlushing || !this.roomId || !this.localParticipant) return;
    this.isFlushing = true;
    try {
      while (this.pendingPatch && this.roomId && this.localParticipant) {
        const batch = this.pendingPatch;
        this.pendingPatch = null;
        const localAtSend = this.localParticipant;
        const { delta: _ignoredDelta, ...httpSafe } = batch;
        const serverSnapshot = await this.postApi({
          action: 'update',
          clientId: localAtSend.clientId,
          participant: {
            name: localAtSend.name,
            color: localAtSend.color,
          },
          ...httpSafe,
          ...(batch.delta !== undefined && batch.code === undefined
            ? { code: localAtSend.code }
            : {}),
        });
        if (serverSnapshot) {
          this.applyAuthoritativeSnapshot(serverSnapshot);
        }
      }
    } finally {
      this.isFlushing = false;
      if (this.pendingPatch && this.roomId && this.localParticipant && !this.flushTimer) {
        this.flushTimer = setTimeout(() => {
          this.flushTimer = null;
          void this.flushPendingUpdates();
        }, 0);
      }
    }
  }

  sendCursorPosition(cursor: BenchmarkCursor, typing = true): void {
    if (!this.roomId || !this.localParticipant) return;
    if (
      !typing &&
      this.lastSentCursor &&
      this.lastSentCursor.lineNumber === cursor.lineNumber &&
      this.lastSentCursor.column === cursor.column
    ) {
      return;
    }
    this.localParticipant = {
      ...this.localParticipant,
      cursor,
    };
    const now = Date.now();
    this.pendingCursor = cursor;

    const emitCursorNow = () => {
      if (!this.roomId || !this.localParticipant || !this.pendingCursor) return;
      const cur = this.pendingCursor;
      this.pendingCursor = null;
      this.lastCursorSendAt = Date.now();
      this.lastSentCursor = cur;
      this.postToBroadcastChannel({
        type: 'bench_cursor',
        roomId: this.roomId,
        clientId: this.localParticipant.clientId,
        cursor: cur,
        typing,
        updatedAt: this.lastCursorSendAt,
      });
      this.sendWsFrame({
        type: 'bench_cursor',
        clientId: this.localParticipant.clientId,
        cursor: cur,
        typing,
      });
    };

    if (!this.cursorSendTimer && now - this.lastCursorSendAt >= 32) {
      emitCursorNow();
      return;
    }

    if (!this.cursorSendTimer) {
      this.cursorSendTimer = setTimeout(() => {
        this.cursorSendTimer = null;
        emitCursorNow();
      }, 32);
    }
  }

  async updateLocalPane(patch: BenchmarkPaneUpdate): Promise<void> {
    if (!this.roomId || !this.localParticipant) return;

    const prevCode = this.localParticipant.code;
    const nextCode =
      patch.code !== undefined
        ? patch.code
        : patch.delta !== undefined
          ? applyBenchmarkTextDelta(prevCode, patch.delta) ?? prevCode
          : prevCode;

    const delta =
      patch.delta ??
      (patch.code !== undefined ? computeMinimalTextDelta(prevCode, nextCode) ?? undefined : undefined);

    const updated: BenchmarkParticipant = {
      ...this.localParticipant,
      code: nextCode,
      ...(patch.cursor ? { cursor: patch.cursor } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.fileName !== undefined ? { fileName: patch.fileName } : {}),
      ...(patch.metrics !== undefined ? { metrics: patch.metrics } : {}),
      updatedAt: Date.now(),
    };
    this.localParticipant = updated;
    if (patch.cursor) {
      this.lastSentCursor = patch.cursor;
      this.lastCursorSendAt = updated.updatedAt;
    }

    // Update internal snapshot synchronously; only emit to React listeners when
    // non-code fields (metrics/language) changed so local typing stays 120fps.
    if (this.snapshot) {
      const idx = this.snapshot.participants.findIndex((p) => p.clientId === updated.clientId);
      const nextParticipants =
        idx !== -1
          ? this.snapshot.participants.map((p, i) => (i === idx ? updated : p))
          : [...this.snapshot.participants, updated];
      const nextSnap: BenchmarkRoomSnapshot = {
        ...this.snapshot,
        participants: nextParticipants,
      };
      if (patch.metrics !== undefined || patch.language !== undefined) {
        this.emitSnapshot({ ...nextSnap, seq: nextSnap.seq + 1 });
      } else {
        this.snapshot = nextSnap;
      }
    }

    // Immediate zero-latency local-tab BroadcastChannel patch
    this.postToBroadcastChannel({
      type: 'bench_patch',
      roomId: this.roomId,
      seq: (this.snapshot?.seq ?? 0) + 1,
      clientId: updated.clientId,
      name: updated.name,
      color: updated.color,
      ...(delta ? { delta, checksum: computeTextChecksum(nextCode) } : { code: nextCode }),
      ...(updated.cursor ? { cursor: updated.cursor } : {}),
      typing: patch.code !== undefined || patch.delta !== undefined,
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.fileName !== undefined ? { fileName: patch.fileName } : {}),
      ...(patch.metrics !== undefined ? { metrics: patch.metrics } : {}),
      updatedAt: updated.updatedAt,
    });

    // Fast Edge WebSocket path (leading 0ms send, 16ms max trailing coalesce)
    if (this.wsConnected && this.ws && this.ws.readyState === 1) {
      if (patch.metrics !== undefined || patch.language !== undefined) {
        if (this.wsFlushTimer) {
          clearTimeout(this.wsFlushTimer);
          this.wsFlushTimer = null;
        }
        this.pendingWsPatch = {
          ...(this.pendingWsPatch || {}),
          ...patch,
          code: nextCode,
        };
        this.flushWsPatch();
        return;
      }

      if (this.pendingWsPatch?.delta && delta) {
        const merged = mergeContiguousDeltas(this.pendingWsPatch.delta, delta);
        if (merged) {
          this.pendingWsPatch = {
            ...this.pendingWsPatch,
            ...patch,
            delta: merged,
            code: nextCode,
          };
        } else {
          this.pendingWsPatch = {
            ...this.pendingWsPatch,
            ...patch,
            delta: undefined,
            code: nextCode,
          };
        }
      } else {
        this.pendingWsPatch = {
          ...(this.pendingWsPatch || {}),
          ...patch,
          delta: this.pendingWsPatch ? undefined : delta,
          code: nextCode,
        };
      }

      const elapsed = Date.now() - this.lastWsSendAt;
      if (elapsed >= this.syncThrottleMs && !this.wsFlushTimer) {
        this.flushWsPatch();
      } else if (!this.wsFlushTimer) {
        this.wsFlushTimer = setTimeout(() => {
          this.wsFlushTimer = null;
          this.flushWsPatch();
        }, Math.max(4, this.syncThrottleMs - elapsed));
      }
      return;
    }

    // Fallback HTTP path when WS is disconnected or unavailable (e.g., Node local dev/test)
    this.pendingPatch = {
      ...(this.pendingPatch || {}),
      ...patch,
      code: nextCode,
    };

    if (patch.metrics !== undefined || patch.language !== undefined) {
      if (this.flushTimer) {
        clearTimeout(this.flushTimer);
        this.flushTimer = null;
      }
      await this.flushPendingUpdates();
      return;
    }

    if (!this.isFlushing && !this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        void this.flushPendingUpdates();
      }, this.syncThrottleMs);
    }
  }

  async leave(): Promise<void> {
    const prevRoomId = this.roomId;
    const prevClientId = this.localParticipant?.clientId;
    const prevJoinedAt = this.localParticipant?.joinedAt;

    this.wsRoomGen++;
    this.closeWebSocket();

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.snapshotSyncTimer) {
      clearTimeout(this.snapshotSyncTimer);
      this.snapshotSyncTimer = null;
    }
    if (this.cursorSendTimer) {
      clearTimeout(this.cursorSendTimer);
      this.cursorSendTimer = null;
    }
    this.pendingPatch = null;
    this.pendingCursor = null;

    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    if (prevRoomId && prevClientId) {
      this.postToBroadcastChannel({ type: 'leave', clientId: prevClientId });
      await this.postApi(
        {
          action: 'leave',
          clientId: prevClientId,
          ...(typeof prevJoinedAt === 'number' ? { joinedAt: prevJoinedAt } : {}),
        },
        prevRoomId
      );
    }

    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        // Ignore close errors
      }
      this.channel = null;
    }

    this.roomId = null;
    this.localParticipant = null;
    this.snapshot = null;
    this.lastServerSeq = 0;
  }

  leaveBeacon(): void {
    const prevRoomId = this.roomId;
    const prevClientId = this.localParticipant?.clientId;
    const prevJoinedAt = this.localParticipant?.joinedAt;
    if (!prevRoomId || !prevClientId) {
      return;
    }

    this.wsRoomGen++;
    this.closeWebSocket();

    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    if (this.snapshotSyncTimer) {
      clearTimeout(this.snapshotSyncTimer);
      this.snapshotSyncTimer = null;
    }
    if (this.cursorSendTimer) {
      clearTimeout(this.cursorSendTimer);
      this.cursorSendTimer = null;
    }
    this.pendingPatch = null;
    this.pendingCursor = null;

    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    this.roomId = null;
    this.localParticipant = null;

    const payload = JSON.stringify({
      action: 'leave',
      clientId: prevClientId,
      ...(typeof prevJoinedAt === 'number' ? { joinedAt: prevJoinedAt } : {}),
    });

    this.postToBroadcastChannel({ type: 'leave', clientId: prevClientId });

    const url = `/api/v1/benchmark/collab/${encodeURIComponent(prevRoomId)}`;
    const sent =
      typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
        ? navigator.sendBeacon(url, new Blob([payload], { type: 'application/json' }))
        : false;
    if (!sent && typeof fetch !== 'undefined') {
      try {
        void fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Ignore unload network errors
      }
    }
  }
}
