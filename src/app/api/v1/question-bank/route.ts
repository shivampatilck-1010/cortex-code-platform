import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { QuestionBankDifficulty, ExamQuestionType } from '@/lib/classroom/models';

export async function GET(req: NextRequest) {
  try {
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher authorization required to access question bank' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const subject = searchParams.get('subject') || undefined;
    const topic = searchParams.get('topic') || undefined;
    const difficulty = (searchParams.get('difficulty') as QuestionBankDifficulty) || undefined;
    const questionType = (searchParams.get('questionType') as ExamQuestionType) || undefined;
    const tag = searchParams.get('tag') || undefined;
    const search = searchParams.get('search') || undefined;
    const includeArchived = searchParams.get('includeArchived') === 'true' || searchParams.get('includeArchived') === '1';

    const questions = await classroomDb.listQuestionBankItems(user.id, {
      subject,
      topic,
      difficulty,
      questionType,
      tag,
      search,
      includeArchived,
    });

    return NextResponse.json({ questions, total: questions.length });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list question bank items' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await ClassroomAuth.getCurrentUser(req);
    if (!user || (user.role !== 'teacher' && user.role !== 'admin')) {
      return NextResponse.json({ error: 'Teacher authorization required to create question bank items' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }
    if (!body.promptText || typeof body.promptText !== 'string' || !body.promptText.trim()) {
      return NextResponse.json({ error: 'Question prompt text is required' }, { status: 400 });
    }
    if (typeof body.questionType !== 'string' || !body.questionType.trim()) {
      return NextResponse.json({ error: 'questionType is required' }, { status: 400 });
    }

    const defaultPoints =
      body.defaultPoints !== undefined ? Number(body.defaultPoints) : 1.0;
    const negativeMarks =
      body.negativeMarks !== undefined ? Number(body.negativeMarks) : 0.0;
    const numericalTolerance =
      body.numericalTolerance !== undefined ? Number(body.numericalTolerance) : 0.0;

    if (!Number.isFinite(defaultPoints) || defaultPoints <= 0 || defaultPoints > 1000) {
      return NextResponse.json({ error: 'defaultPoints must be a positive number up to 1000' }, { status: 400 });
    }
    if (!Number.isFinite(negativeMarks) || negativeMarks < 0 || negativeMarks > 1000) {
      return NextResponse.json({ error: 'negativeMarks must be a non-negative number' }, { status: 400 });
    }
    if (!Number.isFinite(numericalTolerance) || numericalTolerance < 0) {
      return NextResponse.json({ error: 'numericalTolerance must be non-negative' }, { status: 400 });
    }

    let promptMediaUrl: string | null = null;
    if (typeof body.promptMediaUrl === 'string' && body.promptMediaUrl.trim()) {
      const trimmedMedia = body.promptMediaUrl.trim();
      if (!/^https?:\/\//i.test(trimmedMedia) && !(trimmedMedia.startsWith('/') && !trimmedMedia.startsWith('//'))) {
        return NextResponse.json({ error: 'Invalid promptMediaUrl scheme' }, { status: 400 });
      }
      promptMediaUrl = trimmedMedia;
    }

    const created = await classroomDb.createQuestionBankItem({
      teacherId: user.id,
      classroomId: typeof body.classroomId === 'string' && body.classroomId.trim() ? body.classroomId.trim() : undefined,
      subject: typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim() : 'General',
      topic: typeof body.topic === 'string' && body.topic.trim() ? body.topic.trim() : 'General',
      difficulty: body.difficulty || 'medium',
      questionType: body.questionType as ExamQuestionType,
      promptText: body.promptText.trim(),
      promptMediaUrl: promptMediaUrl || undefined,
      options: Array.isArray(body.options) ? body.options : [],
      correctAnswer: body.correctAnswer || {},
      testCases: Array.isArray(body.testCases) ? body.testCases : [],
      initialCode: typeof body.initialCode === 'string' ? body.initialCode : undefined,
      language: typeof body.language === 'string' && body.language.trim() ? body.language.trim() : undefined,
      defaultPoints,
      negativeMarks,
      numericalTolerance,
      tags: Array.isArray(body.tags) ? body.tags.filter((t: unknown) => typeof t === 'string') : [],
      isArchived: false,
    });

    return NextResponse.json({ success: true, question: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create question bank item' }, { status: 500 });
  }
}
