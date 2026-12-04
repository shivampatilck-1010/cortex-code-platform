import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 403 });
    }

    const classroom = await classroomDb.getClassroom(id);
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }

    const currentUserId = auth.context?.user?.id;
    if (currentUserId) {
      await classroomDb.updateMemberPresence(classroom.id, currentUserId, true).catch(() => {});
    }

    let members = await classroomDb.listMembers(classroom.id);

    // Query authoritative live WebSocket state from Durable Object when running on Cloudflare Workers
    const classroomDo = (process.env as unknown as { CLASSROOM_ROOM_DO?: DurableObjectNamespace }).CLASSROOM_ROOM_DO;
    if (classroomDo) {
      try {
        const stub = classroomDo.get(classroomDo.idFromName(id));
        const res = await stub.fetch(new Request('https://do.internal/presence', { method: 'GET' }));
        if (res.ok) {
          const doData = (await res.json()) as { activeUserIds?: string[] };
          if (Array.isArray(doData?.activeUserIds)) {
            const liveUserIds = new Set(doData.activeUserIds);
            members = members.map((m) => ({
              ...m,
              isOnline: liveUserIds.has(m.userId) || (Boolean(currentUserId) && m.userId === currentUserId),
            }));
          }
        }
      } catch {
        // Fallback to DB freshness-bounded isOnline values if DO lookup fails
      }
    }

    // If student and member visibility is restricted, show instructors only
    if (!auth.context?.isTeacher && classroom.settings?.memberVisibility === false) {
      members = members.filter((m) => m.role === 'teacher' || m.role === 'ta');
    }

    return NextResponse.json({ members });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list members' }, { status: 500 });
  }
}
