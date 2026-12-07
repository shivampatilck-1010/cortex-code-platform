import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher authorization required' }, { status: 403 });
    }

    const question = await classroomDb.getQuestionBankItem(id);
    if (!question) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    if (question.teacherId !== user.id && user.role !== 'admin') {
      return NextResponse.json({ error: 'Access denied to this question' }, { status: 403 });
    }

    return NextResponse.json({ question });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to fetch question' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher authorization required' }, { status: 403 });
    }

    const existing = await classroomDb.getQuestionBankItem(id);
    if (!existing) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    if (existing.teacherId !== user.id && user.role !== 'admin') {
      return NextResponse.json({ error: 'Access denied to modify this question' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    const updatePatch: Record<string, any> = {};
    if (body.subject !== undefined && typeof body.subject === 'string' && body.subject.trim()) {
      updatePatch.subject = body.subject.trim();
    }
    if (body.topic !== undefined && typeof body.topic === 'string' && body.topic.trim()) {
      updatePatch.topic = body.topic.trim();
    }
    if (body.difficulty !== undefined && ['easy', 'medium', 'hard'].includes(body.difficulty)) {
      updatePatch.difficulty = body.difficulty;
    }
    if (body.questionType !== undefined && typeof body.questionType === 'string' && body.questionType.trim()) {
      updatePatch.questionType = body.questionType.trim();
    }
    if (body.promptText !== undefined) {
      if (typeof body.promptText !== 'string' || !body.promptText.trim()) {
        return NextResponse.json({ error: 'promptText must be a non-empty string' }, { status: 400 });
      }
      updatePatch.promptText = body.promptText.trim();
    }
    if (body.promptMediaUrl !== undefined) {
      if (body.promptMediaUrl === null || body.promptMediaUrl === '') {
        updatePatch.promptMediaUrl = undefined;
      } else if (typeof body.promptMediaUrl === 'string') {
        const trimmed = body.promptMediaUrl.trim();
        if (!/^https?:\/\//i.test(trimmed) && !(trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
          return NextResponse.json({ error: 'Invalid promptMediaUrl scheme' }, { status: 400 });
        }
        updatePatch.promptMediaUrl = trimmed;
      }
    }
    if (body.options !== undefined && Array.isArray(body.options)) {
      updatePatch.options = body.options;
    }
    if (body.correctAnswer !== undefined) {
      updatePatch.correctAnswer = body.correctAnswer;
    }
    if (body.testCases !== undefined && Array.isArray(body.testCases)) {
      updatePatch.testCases = body.testCases;
    }
    if (body.initialCode !== undefined) {
      updatePatch.initialCode = typeof body.initialCode === 'string' ? body.initialCode : undefined;
    }
    if (body.language !== undefined) {
      updatePatch.language = typeof body.language === 'string' ? body.language : undefined;
    }
    if (body.defaultPoints !== undefined) {
      const pts = Number(body.defaultPoints);
      if (!Number.isFinite(pts) || pts <= 0 || pts > 1000) {
        return NextResponse.json({ error: 'defaultPoints must be a positive number up to 1000' }, { status: 400 });
      }
      updatePatch.defaultPoints = pts;
    }
    if (body.negativeMarks !== undefined) {
      const neg = Number(body.negativeMarks);
      if (!Number.isFinite(neg) || neg < 0 || neg > 1000) {
        return NextResponse.json({ error: 'negativeMarks must be a non-negative number' }, { status: 400 });
      }
      updatePatch.negativeMarks = neg;
    }
    if (body.numericalTolerance !== undefined) {
      const tol = Number(body.numericalTolerance);
      if (!Number.isFinite(tol) || tol < 0) {
        return NextResponse.json({ error: 'numericalTolerance must be non-negative' }, { status: 400 });
      }
      updatePatch.numericalTolerance = tol;
    }
    if (body.tags !== undefined && Array.isArray(body.tags)) {
      updatePatch.tags = body.tags.filter((t: unknown) => typeof t === 'string');
    }
    if (typeof body.isArchived === 'boolean') {
      updatePatch.isArchived = body.isArchived;
    }

    const updated = await classroomDb.updateQuestionBankItem(id, updatePatch);

    return NextResponse.json({ success: true, question: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update question' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher authorization required' }, { status: 403 });
    }

    const existing = await classroomDb.getQuestionBankItem(id);
    if (!existing) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    if (existing.teacherId !== user.id && user.role !== 'admin') {
      return NextResponse.json({ error: 'Access denied to delete this question' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const hardDelete = searchParams.get('hard') === 'true';

    await classroomDb.deleteQuestionBankItem(id, hardDelete);

    return NextResponse.json({ success: true, archived: !hardDelete, deleted: hardDelete });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete question' }, { status: 500 });
  }
}
