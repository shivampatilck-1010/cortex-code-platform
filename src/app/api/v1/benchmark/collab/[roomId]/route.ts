import { NextRequest, NextResponse } from 'next/server';
import {
  BENCHMARK_PARTICIPANT_TTL_MS,
  BenchmarkPaneMetrics,
  BenchmarkParticipant,
  BenchmarkRoomSnapshot,
  MAX_BENCHMARK_PARTICIPANTS,
} from '@/lib/benchmark/benchmark-collab';
import { DBInstance, getDbInstance } from '@/lib/db';

export const dynamic = 'force-dynamic';

interface RoomState {
  seq: number;
  participants: Map<string, BenchmarkParticipant>;
}

const memoryRooms = new Map<string, RoomState>();
let schemaInitializedForDb: DBInstance | null = null;

async function getCollabDb(): Promise<DBInstance | null> {
  try {
    const db = await getDbInstance('.cortex-data/benchmark-collab.db');
    if (!db) return null;
    if (schemaInitializedForDb !== db) {
      await db.exec(`
        CREATE TABLE IF NOT EXISTS benchmark_collab_rooms (
          room_id TEXT PRIMARY KEY,
          seq INTEGER NOT NULL DEFAULT 0,
          participants_json TEXT NOT NULL DEFAULT '[]',
          updated_at INTEGER NOT NULL DEFAULT 0
        )
      `);
      schemaInitializedForDb = db;
    }
    return db;
  } catch {
    return null;
  }
}

async function loadRoomState(roomId: string): Promise<RoomState> {
  const db = await getCollabDb();
  if (!db) {
    let mem = memoryRooms.get(roomId);
    if (!mem) {
      mem = { seq: 0, participants: new Map() };
      memoryRooms.set(roomId, mem);
    }
    return mem;
  }

  const row = (await db
    .prepare('SELECT seq, participants_json FROM benchmark_collab_rooms WHERE room_id = ?')
    .get(roomId)) as { seq?: number; participants_json?: string } | null | undefined;

  const participants = new Map<string, BenchmarkParticipant>();
  if (row && typeof row.participants_json === 'string') {
    try {
      const parsed = JSON.parse(row.participants_json);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.clientId === 'string') {
            participants.set(item.clientId, item as BenchmarkParticipant);
          }
        }
      }
    } catch {
      // Ignore malformed rows
    }
  }

  return {
    seq: typeof row?.seq === 'number' ? row.seq : 0,
    participants,
  };
}

async function saveRoomState(roomId: string, room: RoomState, now: number): Promise<void> {
  const db = await getCollabDb();
  if (!db) {
    memoryRooms.set(roomId, room);
    return;
  }

  const participantsJson = JSON.stringify(Array.from(room.participants.values()));
  await db
    .prepare(
      `INSERT INTO benchmark_collab_rooms (room_id, seq, participants_json, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(room_id) DO UPDATE SET
         seq = excluded.seq,
         participants_json = excluded.participants_json,
         updated_at = excluded.updated_at`
    )
    .run(roomId, room.seq, participantsJson, now);
}

function pruneStaleParticipants(room: RoomState, now: number): boolean {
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

function toSnapshot(roomId: string, room: RoomState): BenchmarkRoomSnapshot {
  return {
    roomId,
    seq: room.seq,
    participants: Array.from(room.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    ),
    maxParticipants: MAX_BENCHMARK_PARTICIPANTS,
  };
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const now = Date.now();
  const room = await loadRoomState(roomId);
  const pruned = pruneStaleParticipants(room, now);
  if (pruned) {
    await saveRoomState(roomId, room, now);
  }
  const sinceSeqParam = req.nextUrl.searchParams.get('sinceSeq');
  if (sinceSeqParam !== null) {
    const sinceSeq = Number(sinceSeqParam);
    if (Number.isFinite(sinceSeq) && room.seq <= sinceSeq && !pruned) {
      return new NextResponse(null, { status: 204 });
    }
  }
  return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
}

interface CollabPostBody {
  action?: 'join' | 'update' | 'heartbeat' | 'leave';
  participant?: Partial<BenchmarkParticipant>;
  clientId?: string;
  joinedAt?: number;
  code?: string;
  language?: string;
  fileName?: string;
  metrics?: BenchmarkPaneMetrics;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  let body: CollabPostBody;
  try {
    body = (await req.json()) as CollabPostBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const now = Date.now();
  const room = await loadRoomState(roomId);
  const pruned = pruneStaleParticipants(room, now);

  const action = body.action;

  if (action === 'join') {
    const incoming = body.participant;
    const clientId = incoming?.clientId || body.clientId;
    if (!clientId) {
      return NextResponse.json(
        { error: 'clientId is required to join.' },
        { status: 400 }
      );
    }

    const existing = room.participants.get(clientId);
    if (!existing && room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
      if (pruned) await saveRoomState(roomId, room, now);
      return NextResponse.json(
        { error: 'Room is full (4/4 participants).' },
        { status: 409 }
      );
    }

    const participant: BenchmarkParticipant = {
      clientId,
      name: incoming?.name || existing?.name || 'Collaborator',
      color: incoming?.color || existing?.color || '#38bdf8',
      code: incoming?.code ?? existing?.code ?? '',
      language: incoming?.language ?? existing?.language ?? 'python',
      fileName: incoming?.fileName ?? existing?.fileName ?? 'main.py',
      metrics: incoming?.metrics ?? existing?.metrics,
      joinedAt: incoming?.joinedAt ?? existing?.joinedAt ?? now,
      updatedAt: now,
    };

    room.participants.set(clientId, participant);
    room.seq += 1;
    await saveRoomState(roomId, room, now);
    return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
  }

  if (action === 'update') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return NextResponse.json(
        { error: 'clientId is required to update.' },
        { status: 400 }
      );
    }

    const existing = room.participants.get(clientId);
    if (!existing) {
      if (room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
        if (pruned) await saveRoomState(roomId, room, now);
        return NextResponse.json(
          { error: 'Room is full (4/4 participants).' },
          { status: 409 }
        );
      }
      room.participants.set(clientId, {
        clientId,
        name: body.participant?.name || 'Collaborator',
        color: body.participant?.color || '#38bdf8',
        code: body.code ?? '',
        language: body.language ?? 'python',
        fileName: body.fileName ?? 'main.py',
        metrics: body.metrics,
        joinedAt: now,
        updatedAt: now,
      });
    } else {
      room.participants.set(clientId, {
        ...existing,
        ...(body.participant?.name ? { name: body.participant.name } : {}),
        ...(body.participant?.color ? { color: body.participant.color } : {}),
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.language !== undefined ? { language: body.language } : {}),
        ...(body.fileName !== undefined ? { fileName: body.fileName } : {}),
        ...(body.metrics !== undefined ? { metrics: body.metrics } : {}),
        updatedAt: now,
      });
    }

    room.seq += 1;
    await saveRoomState(roomId, room, now);
    return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
  }

  if (action === 'heartbeat') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return NextResponse.json(
        { error: 'clientId is required for heartbeat.' },
        { status: 400 }
      );
    }

    const existing = room.participants.get(clientId);
    if (existing) {
      room.participants.set(clientId, { ...existing, updatedAt: now });
      if (pruned) {
        room.seq += 1;
      }
      await saveRoomState(roomId, room, now);
      return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
    }

    if (room.participants.size >= MAX_BENCHMARK_PARTICIPANTS) {
      if (pruned) await saveRoomState(roomId, room, now);
      return NextResponse.json(
        { error: 'Room is full (4/4 participants).' },
        { status: 409 }
      );
    }

    if (body.participant) {
      room.participants.set(clientId, {
        clientId,
        name: body.participant.name || 'Collaborator',
        color: body.participant.color || '#38bdf8',
        code: body.participant.code ?? '',
        language: body.participant.language ?? 'python',
        fileName: body.participant.fileName ?? 'main.py',
        metrics: body.participant.metrics,
        joinedAt: body.participant.joinedAt ?? now,
        updatedAt: now,
      });
      room.seq += 1;
      await saveRoomState(roomId, room, now);
      return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
    }

    if (pruned) await saveRoomState(roomId, room, now);
    return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
  }

  if (action === 'leave') {
    const clientId = body.clientId || body.participant?.clientId;
    if (!clientId) {
      return NextResponse.json(
        { error: 'clientId is required to leave.' },
        { status: 400 }
      );
    }

    const existing = room.participants.get(clientId);
    if (
      existing &&
      typeof body.joinedAt === 'number' &&
      existing.joinedAt > body.joinedAt
    ) {
      return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
    }

    if (room.participants.delete(clientId)) {
      room.seq += 1;
      await saveRoomState(roomId, room, now);
    } else if (pruned) {
      await saveRoomState(roomId, room, now);
    }
    return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
