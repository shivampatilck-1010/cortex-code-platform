import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  try {
    const { id, examId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const sections = await classroomDb.listExamSections(examId);
    return NextResponse.json({ sections });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list exam sections' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  try {
    const { id, examId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      return NextResponse.json({ error: 'Section title is required' }, { status: 400 });
    }

    const existingSections = await classroomDb.listExamSections(examId);
    const sortOrder = typeof body.sortOrder === 'number' && Number.isFinite(body.sortOrder)
      ? Math.floor(body.sortOrder)
      : existingSections.length;
    const timeLimitMinutes = typeof body.timeLimitMinutes === 'number' && Number.isFinite(body.timeLimitMinutes) && body.timeLimitMinutes >= 0
      ? Math.floor(body.timeLimitMinutes)
      : 0;
    const sectionMarks = typeof body.sectionMarks === 'number' && Number.isFinite(body.sectionMarks) && body.sectionMarks >= 0
      ? body.sectionMarks
      : 0;

    const section = await classroomDb.createExamSection({
      examId,
      title,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      instructions: typeof body.instructions === 'string' ? body.instructions.trim() : '',
      isMandatory: body.isMandatory !== false,
      timeLimitMinutes,
      sectionMarks,
      sortOrder,
    });

    return NextResponse.json({ section }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create section' }, { status: 500 });
  }
}
