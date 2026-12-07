import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { applyPagination, parsePaginationQuery } from '@/lib/classroom/pagination';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  try {
    const { id, examId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const sessions = await classroomDb.listExamSessions(examId);
    const { limit, offset } = parsePaginationQuery(req.nextUrl.searchParams, {
      defaultLimit: 200,
      maxLimit: 1000,
    });
    const pagedSessions = applyPagination(sessions, limit, offset);

    // Enrich only paginated sessions with integrity event counts
    const enrichedSessions = await Promise.all(
      pagedSessions.items.map(async (sess) => {
        const events = await classroomDb.listExamIntegrityEvents(sess.id);
        const responses = await classroomDb.listExamResponses(sess.id);
        return {
          ...sess,
          integrityEventCount: events.length,
          integrityEvents: events,
          responseCount: responses.length,
        };
      })
    );

    return NextResponse.json({ submissions: enrichedSessions, pagination: pagedSessions.pagination });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list submissions' }, { status: 500 });
  }
}
