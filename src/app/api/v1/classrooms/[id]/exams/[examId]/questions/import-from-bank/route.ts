import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function POST(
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

    if (exam.status !== 'draft') {
      return NextResponse.json({ error: 'Cannot add questions to a published or active examination' }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { bankQuestionId, sectionId, pointsOverride, sortOrder } = body;

    if (typeof bankQuestionId !== 'string' || !bankQuestionId.trim()) {
      return NextResponse.json({ error: 'bankQuestionId is required' }, { status: 400 });
    }
    const parsedPoints = pointsOverride !== undefined ? Number(pointsOverride) : undefined;
    if (parsedPoints !== undefined && (!Number.isFinite(parsedPoints) || parsedPoints <= 0)) {
      return NextResponse.json({ error: 'pointsOverride must be a positive finite number' }, { status: 400 });
    }
    const parsedOrder = sortOrder !== undefined ? Number(sortOrder) : undefined;
    if (parsedOrder !== undefined && !Number.isFinite(parsedOrder)) {
      return NextResponse.json({ error: 'sortOrder must be a finite number' }, { status: 400 });
    }

    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Immutable snapshot: copies question data completely into exam_questions
    const importedQuestion = await classroomDb.importQuestionBankItemToExam({
      bankQuestionId: bankQuestionId.trim(),
      examId,
      sectionId,
      pointsOverride: parsedPoints,
      sortOrder: parsedOrder !== undefined ? Math.floor(parsedOrder) : undefined,
      teacherId: user.role === 'admin' ? undefined : user.id,
    });

    return NextResponse.json({ success: true, question: importedQuestion }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to import question from bank' }, { status: 500 });
  }
}
