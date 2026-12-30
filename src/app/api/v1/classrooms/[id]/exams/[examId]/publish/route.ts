import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { VALID_EXAM_TRANSITIONS, ExamStatus } from '@/lib/classroom/models';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, examId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const body = rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody) ? rawBody : {};
    const targetStatus: ExamStatus = body.status || (exam.status === 'draft' ? 'published' : 'draft');

    const allowed = VALID_EXAM_TRANSITIONS[exam.status] || [];
    if (!allowed.includes(targetStatus)) {
      return NextResponse.json({
        error: `Cannot transition from '${exam.status}' to '${targetStatus}'. Allowed: ${allowed.join(', ')}`,
      }, { status: 400 });
    }

    const updated = await classroomDb.updateExam(examId, { status: targetStatus });
    const { sebQuitPasswordHash, sebQuitPassword, ...safeExam } = (updated || {}) as any;
    return NextResponse.json({
      exam: {
        ...safeExam,
        hasQuitPassword: !!updated?.hasQuitPassword || !!sebQuitPasswordHash,
      },
      status: targetStatus,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to toggle publish status' }, { status: 500 });
  }
}
