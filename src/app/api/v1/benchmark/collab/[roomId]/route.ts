import { NextRequest, NextResponse } from 'next/server';
import {
  BENCHMARK_PARTICIPANT_TTL_MS,
  BenchmarkPaneMetrics,
  BenchmarkParticipant,
  BenchmarkRoomSnapshot,
  MAX_BENCHMARK_PARTICIPANTS,
} from '@/lib/benchmark/benchmark-collab';

export const dynamic = 'force-dynamic';

interface RoomState {
  seq: number;
  participants: Map<string, BenchmarkParticipant>;
}

const rooms = new Map<string, RoomState>();

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = { seq: 0, participants: new Map() };
    rooms.set(roomId, room);
  }
  return room;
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
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  const { roomId } = await params;
  const room = getOrCreateRoom(roomId);
  pruneStaleParticipants(room, Date.now());
  return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
}

interface CollabPostBody {
  action?: 'join' | 'update' | 'leave';
  participant?: Partial<BenchmarkParticipant>;
  clientId?: string;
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
  const room = getOrCreateRoom(roomId);
  pruneStaleParticipants(room, now);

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
      joinedAt: existing?.joinedAt ?? incoming?.joinedAt ?? now,
      updatedAt: now,
    };

    room.participants.set(clientId, participant);
    room.seq += 1;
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
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.language !== undefined ? { language: body.language } : {}),
        ...(body.fileName !== undefined ? { fileName: body.fileName } : {}),
        ...(body.metrics !== undefined ? { metrics: body.metrics } : {}),
        updatedAt: now,
      });
    }

    room.seq += 1;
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

    if (room.participants.delete(clientId)) {
      room.seq += 1;
    }
    return NextResponse.json(toSnapshot(roomId, room), { status: 200 });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
