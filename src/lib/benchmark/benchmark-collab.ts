/**
 * Cortex Benchmark Collaboration Engine
 *
 * Provides pure helpers, room state types, and a BroadcastChannel + HTTP polling
 * collaboration client supporting up to 4 concurrent benchmark participants.
 */

export const MAX_BENCHMARK_PARTICIPANTS = 4;
export const BENCHMARK_PARTICIPANT_TTL_MS = 5 * 60 * 1000;

export interface BenchmarkPaneMetrics {
  executionTimeMs?: number;
  memoryKb?: number;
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
  language?: string;
  fileName?: string;
  metrics?: BenchmarkPaneMetrics;
}

export type BenchmarkJoinParticipantInput = Omit<
  BenchmarkParticipant,
  'joinedAt' | 'updatedAt'
> &
  Partial<Pick<BenchmarkParticipant, 'joinedAt' | 'updatedAt'>>;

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

export class BenchmarkCollabClient {
  private roomId: string | null = null;
  private localParticipant: BenchmarkParticipant | null = null;
  private snapshot: BenchmarkRoomSnapshot | null = null;
  private lastServerSeq = 0;
  private listeners: Set<(snapshot: BenchmarkRoomSnapshot) => void> = new Set();
  private channel: BroadcastChannel | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private isPolling = false;
  private pollIntervalMs: number;

  constructor(pollIntervalMs = 450) {
    this.pollIntervalMs = pollIntervalMs;
  }

  getSnapshot(): BenchmarkRoomSnapshot | null {
    return this.snapshot;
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

  private emitSnapshot(next: BenchmarkRoomSnapshot): void {
    this.snapshot = next;
    for (const cb of Array.from(this.listeners)) {
      cb(next);
    }
  }

  private mergeRemoteParticipant(participant: BenchmarkParticipant): void {
    const current: BenchmarkRoomSnapshot = this.snapshot || {
      roomId: this.roomId || '',
      seq: 0,
      participants: [],
      maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
    };
    const idx = current.participants.findIndex((p) => p.clientId === participant.clientId);
    let nextParticipants: BenchmarkParticipant[];
    if (idx !== -1) {
      nextParticipants = current.participants.map((p, i) =>
        i === idx ? participant : p
      );
    } else if (current.participants.length < MAX_BENCHMARK_PARTICIPANTS) {
      nextParticipants = [...current.participants, participant];
    } else {
      return;
    }
    this.emitSnapshot({
      ...current,
      seq: current.seq + 1,
      participants: nextParticipants,
    });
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

  private async pollOnce(): Promise<void> {
    if (!this.roomId || typeof fetch === 'undefined' || this.isPolling) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.isPolling = true;
    try {
      const res = await fetch(
        `/api/v1/benchmark/collab/${encodeURIComponent(this.roomId)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json()) as BenchmarkRoomSnapshot;
      if (data && Array.isArray(data.participants)) {
        if (!this.snapshot || data.seq >= this.lastServerSeq) {
          this.lastServerSeq = Math.max(this.lastServerSeq, data.seq);
          const latestLocal = this.localParticipant;
          let participants = data.participants;
          if (latestLocal) {
            const hasLocal = participants.some((p) => p.clientId === latestLocal.clientId);
            if (!hasLocal && participants.length < MAX_BENCHMARK_PARTICIPANTS) {
              participants = [...participants, latestLocal];
            } else {
              participants = participants.map((p) =>
                p.clientId === latestLocal.clientId && latestLocal.updatedAt > p.updatedAt
                  ? latestLocal
                  : p
              );
            }
          }
          this.emitSnapshot({
            ...data,
            seq: Math.max(data.seq, this.snapshot?.seq ?? 0),
            participants,
          });
        }
      }
    } catch {
      // Ignore transient polling failures
    } finally {
      this.isPolling = false;
    }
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

    if (typeof setInterval !== 'undefined' && this.pollIntervalMs > 0) {
      this.pollTimer = setInterval(() => {
        void this.pollOnce();
      }, this.pollIntervalMs);
    }

    return initialSnapshot;
  }

  async updateLocalPane(patch: BenchmarkPaneUpdate): Promise<void> {
    if (!this.roomId || !this.localParticipant) return;

    const updated: BenchmarkParticipant = {
      ...this.localParticipant,
      ...(patch.code !== undefined ? { code: patch.code } : {}),
      ...(patch.language !== undefined ? { language: patch.language } : {}),
      ...(patch.fileName !== undefined ? { fileName: patch.fileName } : {}),
      ...(patch.metrics !== undefined ? { metrics: patch.metrics } : {}),
      updatedAt: Date.now(),
    };
    this.localParticipant = updated;

    this.mergeRemoteParticipant(updated);
    this.postToBroadcastChannel({ type: 'update', participant: updated });

    const serverSnapshot = await this.postApi({
      action: 'update',
      clientId: updated.clientId,
      participant: {
        name: updated.name,
        color: updated.color,
      },
      ...patch,
    });
    if (serverSnapshot && (!this.snapshot || serverSnapshot.seq >= this.lastServerSeq)) {
      this.lastServerSeq = Math.max(this.lastServerSeq, serverSnapshot.seq);
      const latestLocal = this.localParticipant;
      const mergedParticipants = latestLocal
        ? serverSnapshot.participants.map((p) =>
            p.clientId === latestLocal.clientId && latestLocal.updatedAt > p.updatedAt
              ? latestLocal
              : p
          )
        : serverSnapshot.participants;
      this.emitSnapshot({
        ...serverSnapshot,
        seq: Math.max(serverSnapshot.seq, this.snapshot?.seq ?? 0),
        participants: mergedParticipants,
      });
    }
  }

  async leave(): Promise<void> {
    const prevRoomId = this.roomId;
    const prevClientId = this.localParticipant?.clientId;
    const prevJoinedAt = this.localParticipant?.joinedAt;

    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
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
}
