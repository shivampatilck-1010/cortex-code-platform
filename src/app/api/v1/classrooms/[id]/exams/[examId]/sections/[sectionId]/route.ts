import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; sectionId: string }> }
) {
  try {
    const { id, examId, sectionId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const section = await classroomDb.getExamSection(sectionId);
    if (!section || section.examId !== examId) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    return NextResponse.json({ section });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get section' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; sectionId: string }> }
) {
  try {
    const { id, examId, sectionId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const section = await classroomDb.getExamSection(sectionId);
    if (!section || section.examId !== examId) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) {
      return NextResponse.json({ error: 'Section title cannot be empty' }, { status: 400 });
    }
    const timeLimitMinutes = body.timeLimitMinutes !== undefined ? Number(body.timeLimitMinutes) : undefined;
    const sectionMarks = body.sectionMarks !== undefined ? Number(body.sectionMarks) : undefined;
    const sortOrder = body.sortOrder !== undefined ? Number(body.sortOrder) : undefined;
    if (
      (timeLimitMinutes !== undefined && (!Number.isFinite(timeLimitMinutes) || timeLimitMinutes < 0)) ||
      (sectionMarks !== undefined && (!Number.isFinite(sectionMarks) || sectionMarks < 0)) ||
      (sortOrder !== undefined && !Number.isFinite(sortOrder))
    ) {
      return NextResponse.json({ error: 'Numeric section fields must be valid non-negative numbers' }, { status: 400 });
    }

    const updated = await classroomDb.updateExamSection(sectionId, {
      title: body.title !== undefined ? body.title.trim() : undefined,
      description: body.description !== undefined ? String(body.description).trim() : undefined,
      instructions: body.instructions !== undefined ? String(body.instructions).trim() : undefined,
      isMandatory: body.isMandatory !== undefined ? !!body.isMandatory : undefined,
      timeLimitMinutes: timeLimitMinutes !== undefined ? Math.floor(timeLimitMinutes) : undefined,
      sectionMarks,
      sortOrder: sortOrder !== undefined ? Math.floor(sortOrder) : undefined,
    });

    return NextResponse.json({ section: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update section' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; sectionId: string }> }
) {
  try {
    const { id, examId, sectionId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const section = await classroomDb.getExamSection(sectionId);
    if (!section || section.examId !== examId) {
      return NextResponse.json({ error: 'Section not found' }, { status: 404 });
    }

    await classroomDb.deleteExamSection(sectionId);
    return NextResponse.json({ success: true, message: 'Section removed' });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete section' }, { status: 500 });
  }
}
