import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; ruleId: string }> }
) {
  try {
    const { id, examId, ruleId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const rule = await classroomDb.getExamBranchingRule(ruleId);
    if (!rule || rule.examId !== examId) {
      return NextResponse.json({ error: 'Branching rule not found' }, { status: 404 });
    }

    return NextResponse.json({ rule });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get branching rule' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; ruleId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, examId, ruleId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const existing = await classroomDb.getExamBranchingRule(ruleId);
    if (!existing || existing.examId !== examId) {
      return NextResponse.json({ error: 'Branching rule not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const ALLOWED_OPERATORS = ['equals', 'not_equals', 'selected_option'];
    if (body.conditionOperator !== undefined && !ALLOWED_OPERATORS.includes(body.conditionOperator)) {
      return NextResponse.json({ error: `Invalid conditionOperator. Must be one of: ${ALLOWED_OPERATORS.join(', ')}` }, { status: 400 });
    }
    const ALLOWED_DEST_TYPES = ['section', 'question', 'end'];
    if (body.destinationType !== undefined && !ALLOWED_DEST_TYPES.includes(body.destinationType)) {
      return NextResponse.json({ error: `Invalid destinationType. Must be one of: ${ALLOWED_DEST_TYPES.join(', ')}` }, { status: 400 });
    }
    if (body.defaultDestinationType !== undefined && !ALLOWED_DEST_TYPES.includes(body.defaultDestinationType)) {
      return NextResponse.json({ error: `Invalid defaultDestinationType. Must be one of: ${ALLOWED_DEST_TYPES.join(', ')}` }, { status: 400 });
    }
    if (body.priority !== undefined && (typeof body.priority !== 'number' || !Number.isFinite(body.priority))) {
      return NextResponse.json({ error: 'priority must be a finite number' }, { status: 400 });
    }

    if (body.sourceQuestionId !== undefined) {
      if (typeof body.sourceQuestionId !== 'string' || !body.sourceQuestionId.trim()) {
        return NextResponse.json({ error: 'Invalid sourceQuestionId' }, { status: 400 });
      }
      const sourceQ = await classroomDb.getExamQuestion(body.sourceQuestionId);
      if (!sourceQ || sourceQ.examId !== examId) {
        return NextResponse.json({ error: 'Source question does not belong to this examination' }, { status: 400 });
      }
    }

    const effectiveDestType = body.destinationType ?? existing.destinationType;
    if (body.destinationId !== undefined && body.destinationId !== null) {
      if (effectiveDestType === 'section') {
        const sec = await classroomDb.getExamSection(body.destinationId);
        if (!sec || sec.examId !== examId) {
          return NextResponse.json({ error: 'Destination section does not belong to this examination' }, { status: 400 });
        }
      } else if (effectiveDestType === 'question') {
        const q = await classroomDb.getExamQuestion(body.destinationId);
        if (!q || q.examId !== examId) {
          return NextResponse.json({ error: 'Destination question does not belong to this examination' }, { status: 400 });
        }
      }
    }

    const effectiveDefaultType = body.defaultDestinationType ?? existing.defaultDestinationType;
    if (body.defaultDestinationId !== undefined && body.defaultDestinationId !== null) {
      if (effectiveDefaultType === 'section') {
        const sec = await classroomDb.getExamSection(body.defaultDestinationId);
        if (!sec || sec.examId !== examId) {
          return NextResponse.json({ error: 'Default destination section does not belong to this examination' }, { status: 400 });
        }
      } else if (effectiveDefaultType === 'question') {
        const q = await classroomDb.getExamQuestion(body.defaultDestinationId);
        if (!q || q.examId !== examId) {
          return NextResponse.json({ error: 'Default destination question does not belong to this examination' }, { status: 400 });
        }
      }
    }

    const updated = await classroomDb.updateExamBranchingRule(ruleId, {
      sourceQuestionId: body.sourceQuestionId,
      conditionOperator: body.conditionOperator,
      conditionValue: body.conditionValue !== undefined ? String(body.conditionValue) : undefined,
      destinationType: body.destinationType,
      destinationId: body.destinationId,
      defaultDestinationType: body.defaultDestinationType,
      defaultDestinationId: body.defaultDestinationId,
      priority: typeof body.priority === 'number' ? body.priority : undefined,
    });

    // Check cycles
    const validation = await classroomDb.validateBranchingRules(examId);
    if (!validation.valid) {
      return NextResponse.json({
        warning: `Branching rule saved with validation errors: ${validation.errors.join('; ')}`,
        rule: updated,
        validation,
      });
    }

    return NextResponse.json({ rule: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update branching rule' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string; ruleId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, examId, ruleId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required' }, { status: 403 });
    }

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const existing = await classroomDb.getExamBranchingRule(ruleId);
    if (!existing || existing.examId !== examId) {
      return NextResponse.json({ error: 'Branching rule not found' }, { status: 404 });
    }

    await classroomDb.deleteExamBranchingRule(ruleId);
    return NextResponse.json({ success: true, message: 'Branching rule deleted' });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete branching rule' }, { status: 500 });
  }
}
