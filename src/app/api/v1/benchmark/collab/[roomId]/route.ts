import { NextRequest, NextResponse } from 'next/server';
import {
  applyBenchmarkRoomAction,
  BenchmarkActionPayload,
  BenchmarkParticipant,
  BenchmarkRoomStateData,
  pruneBenchmarkParticipants,
  toBenchmarkRoomSnapshot,
} from '@/lib/benchmark/benchmark-collab';
import { DBInstance, getDbInstance } from '@/lib/db';

export const dynamic = 'force-dynamic';

const memoryRooms = new Map<string, BenchmarkRoomStateData>();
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

async function loadRoomState(roomId: string): Promise<BenchmarkRoomStateData> {
  const cached = memoryRooms.get(roomId);
  if (cached) {
    return cached;
  }

  const db = await getCollabDb();
  if (!db) {
    const fresh: BenchmarkRoomStateData = { seq: 0, participants: new Map() };
    memoryRooms.set(roomId, fresh);
    return fresh;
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

  const loaded: BenchmarkRoomStateData = {
    seq: typeof row?.seq === 'number' ? row.seq : 0,
    participants,
  };
  memoryRooms.set(roomId, loaded);
  return loaded;
}

async function saveRoomState(
  roomId: string,
  room: BenchmarkRoomStateData,
  now: number
): Promise<void> {
  memoryRooms.set(roomId, room);
  const db = await getCollabDb();
  if (!db) {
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

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const now = Date.now();
  const room = await loadRoomState(roomId);
  const pruned = pruneBenchmarkParticipants(room, now);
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
  return NextResponse.json(toBenchmarkRoomSnapshot(roomId, room), {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  let body: BenchmarkActionPayload;
  try {
    body = (await req.json()) as BenchmarkActionPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const now = Date.now();
  const room = await loadRoomState(roomId);
  const result = applyBenchmarkRoomAction(roomId, room, body, now);

  if (result.mutated) {
    await saveRoomState(roomId, room, now);
  }

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(result.snapshot, { status: 200 });
}
