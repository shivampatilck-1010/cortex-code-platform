import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Only instructors can archive a classroom.' }, { status });
    }

    const archived = await classroomDb.archiveClassroom(id);
    if (!archived) {
      return NextResponse.json({ error: 'Classroom not found or already archived' }, { status: 404 });
    }

    const user = auth.context?.user;
    realtimeCoordinator.broadcast(
      id,
      'classroom.archived',
      { classroomId: id, archivedAt: archived.archivedAt },
      { id: user?.id || 'unknown', name: user?.name || 'Instructor' }
    );

    return NextResponse.json({ success: true, classroom: archived });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to archive classroom' }, { status: 500 });
  }
}
