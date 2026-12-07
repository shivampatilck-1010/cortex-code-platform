import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { ExamIntegrityEventType } from '@/lib/classroom/models';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; sessionId: string }> }
) {
  try {
    const { id, examId, sessionId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const session = await classroomDb.getExamSession(sessionId);
    if (!session || session.examId !== examId) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    if (session.userId !== user.id) {
      return NextResponse.json({ error: 'Unauthorized session event' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const validEventTypes: ExamIntegrityEventType[] = [
      'fullscreen_exit',
      'window_blur',
      'tab_hidden',
      'paste_attempt',
      'reconnect',
    ];

    const eventType: ExamIntegrityEventType = body.eventType;
    if (!validEventTypes.includes(eventType)) {
      return NextResponse.json({ error: `Invalid eventType '${eventType}'` }, { status: 400 });
    }

    const details = body.details && typeof body.details === 'object' && !Array.isArray(body.details)
      ? body.details
      : {};

    const event = await classroomDb.createExamIntegrityEvent({
      sessionId,
      eventType,
      timestamp: Date.now(),
      details,
    });

    return NextResponse.json({ success: true, event });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to record integrity event' }, { status: 500 });
  }
}
