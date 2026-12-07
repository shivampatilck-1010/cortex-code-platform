import { NextRequest, NextResponse } from 'next/server';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { createSfuParticipantSession } from '@/lib/classroom/sfu-adapter';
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
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const user = auth.context?.user;
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {};
    const requestedCount = typeof body.activePeerCount === 'number' && Number.isFinite(body.activePeerCount)
      ? Math.max(0, Math.floor(body.activePeerCount))
      : realtimeCoordinator.getOnlineCount(id);

    const role: 'teacher' | 'student' =
      auth.context?.isTeacher || auth.context?.isAdmin ? 'teacher' : 'student';

    const sfuSession = createSfuParticipantSession({
      classroomId: id,
      userId: user.id,
      userName: user.name,
      role,
      activePeerCount: requestedCount,
    });

    return NextResponse.json(sfuSession, {
      headers: {
        'Cache-Control': 'private, no-store, must-revalidate',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to provision SFU session' }, { status: 500 });
  }
}
