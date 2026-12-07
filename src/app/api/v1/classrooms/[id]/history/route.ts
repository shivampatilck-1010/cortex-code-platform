import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { applyPagination, parsePaginationQuery } from '@/lib/classroom/pagination';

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

    const sinceRaw = Number(req.nextUrl?.searchParams?.get('sinceSequence') || '0');
    const sinceSequence = Number.isFinite(sinceRaw) && sinceRaw >= 0 ? Math.floor(sinceRaw) : 0;
    const { limit, offset } = parsePaginationQuery(req.nextUrl?.searchParams || new URL(req.url).searchParams, {
      defaultLimit: 500,
      maxLimit: 1000,
    });

    const isInstructor = Boolean(auth.context?.isTeacher || auth.context?.isAdmin);
    const allEvents = await classroomDb.getEventsSince(id, sinceSequence);

    const events = allEvents.filter((ev) => {
      // 1. Direct message privacy: only sender, recipient, and instructors
      if (ev.type === 'message.created' && (ev.payload?.message?.recipientType === 'direct' || ev.payload?.message?.recipientType === 'teacher')) {
        const recipientId = ev.payload?.message?.recipientId;
        const senderId = ev.payload?.message?.senderId || ev.actorId;
        return isInstructor || user.id === recipientId || user.id === senderId;
      }
      // 2. Grade event privacy: only target student and instructors
      if (ev.type === 'grade.updated' || ev.type === 'submission.graded') {
        const gradeStudentId = ev.payload?.submission?.studentId || ev.payload?.studentId;
        return isInstructor || user.id === gradeStudentId;
      }
      return true;
    });

    const paged = applyPagination(events, limit, offset);
    return NextResponse.json({ events: paged.items, pagination: paged.pagination });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get history' }, { status: 500 });
  }
}
