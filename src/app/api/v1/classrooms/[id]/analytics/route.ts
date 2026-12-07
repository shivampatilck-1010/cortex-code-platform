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
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const classroom = await classroomDb.getClassroom(id);
    const isTeacher =
      classroom?.teacherId === user.id ||
      auth.context?.membership?.role === 'teacher' ||
      Boolean(auth.context?.isTeacher) ||
      user.role === 'admin';

    const analytics = await classroomDb.getClassroomAnalytics(id);
    const studentProgress = !isTeacher ? await classroomDb.getStudentProgress(id, user.id) : undefined;

    return NextResponse.json({
      analytics,
      studentProgress,
      isTeacher,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get analytics' }, { status: 500 });
  }
}
