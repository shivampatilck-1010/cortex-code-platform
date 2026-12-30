import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { VALID_EXAM_TRANSITIONS, ExamStatus, ExamSecurityLevel } from '@/lib/classroom/models';
import { sanitizeExamForStudent } from '@/lib/classroom/exam-sanitizer';
import { hashQuitPassword } from '@/lib/classroom/seb-security';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; examId: string }> }
) {
  try {
    const { id, examId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }

    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const isTeacher =
      auth.context?.isAdmin ||
      auth.context?.isTeacher ||
      user.role === 'admin' ||
      auth.context?.membership?.role === 'teacher' ||
      (await classroomDb.getClassroom(id))?.teacherId === user.id;

    const exam = await classroomDb.getExam(examId);
    if (!exam || exam.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    if (isTeacher) {
      const { sebQuitPasswordHash, sebQuitPassword, ...safeExam } = exam as any;
      return NextResponse.json({
        exam: {
          ...safeExam,
          hasQuitPassword: !!exam.hasQuitPassword || !!sebQuitPasswordHash,
        },
      });
    }

    // Student access validation
    if (exam.status === 'draft') {
      return NextResponse.json({ error: 'This examination is currently a draft and unavailable to students' }, { status: 403 });
    }

    if (exam.assignedStudentIds && exam.assignedStudentIds.length > 0) {
      if (!exam.assignedStudentIds.includes(user.id)) {
        return NextResponse.json({ error: 'You are not assigned to this examination' }, { status: 403 });
      }
    }

    // Student history & attempts
    const sessions = await classroomDb.getUserExamSessions(exam.id, user.id);
    const activeSession = sessions.find((s) => s.status === 'in_progress');
    const latestSession = sessions[0] || null;

    const sanitized = sanitizeExamForStudent(exam, user.id, activeSession);

    return NextResponse.json({
      exam: {
        ...sanitized,
        studentState: {
          attemptsCount: sessions.length,
          attemptsRemaining: Math.max(0, exam.attemptsAllowed - sessions.length),
          activeSessionId: activeSession ? activeSession.id : null,
          hasActiveSession: !!activeSession,
          latestSessionStatus: latestSession ? latestSession.status : null,
          latestScore: exam.showResultsImmediately || exam.status === 'results_published' || (latestSession && latestSession.isPublished)
            ? (latestSession ? latestSession.finalScore : null)
            : null,
          teacherFeedback: exam.showResultsImmediately || exam.status === 'results_published' || (latestSession && latestSession.isPublished)
            ? (latestSession ? latestSession.teacherFeedback : '')
            : '',
          isSubmitted: latestSession ? latestSession.status === 'submitted' : false,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get examination' }, { status: 500 });
  }
}

export async function PUT(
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

    const existing = await classroomDb.getExam(examId);
    if (!existing || existing.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    // Validate state transition if status is changing
    if (body.status && body.status !== existing.status) {
      const targetStatus: ExamStatus = body.status;
      const allowedTransitions = VALID_EXAM_TRANSITIONS[existing.status] || [];

      if (!allowedTransitions.includes(targetStatus)) {
        return NextResponse.json({
          error: `Invalid examination state transition from '${existing.status}' to '${targetStatus}'. Allowed transitions: ${allowedTransitions.join(', ') || 'none'}`,
        }, { status: 400 });
      }
    }

    // Validate timing if updated
    const startTime = body.startTime !== undefined ? Number(body.startTime) : existing.startTime;
    const endTime = body.endTime !== undefined ? Number(body.endTime) : existing.endTime;

    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
      return NextResponse.json({ error: 'End time must be a valid timestamp after start time' }, { status: 400 });
    }

    const totalMarks = body.totalMarks !== undefined ? Number(body.totalMarks) : existing.totalMarks;
    const passingMarks = body.passingMarks !== undefined ? Number(body.passingMarks) : existing.passingMarks;

    if (!Number.isFinite(totalMarks) || totalMarks <= 0) {
      return NextResponse.json({ error: 'Total marks must be a positive finite number' }, { status: 400 });
    }
    if (!Number.isFinite(passingMarks) || passingMarks < 0 || passingMarks > totalMarks) {
      return NextResponse.json({ error: 'Passing marks cannot exceed total marks' }, { status: 400 });
    }

    let durationMinutes: number | undefined = undefined;
    if (body.durationMinutes !== undefined) {
      durationMinutes = Number(body.durationMinutes);
      if (!Number.isFinite(durationMinutes) || durationMinutes < 5 || durationMinutes > 600) {
        return NextResponse.json({ error: 'Duration must be between 5 and 600 minutes' }, { status: 400 });
      }
      durationMinutes = Math.round(durationMinutes);
    }

    let attemptsAllowed: number | undefined = undefined;
    if (body.attemptsAllowed !== undefined) {
      attemptsAllowed = Number(body.attemptsAllowed);
      if (!Number.isFinite(attemptsAllowed) || attemptsAllowed < 1 || attemptsAllowed > 10) {
        return NextResponse.json({ error: 'Attempts allowed must be between 1 and 10' }, { status: 400 });
      }
      attemptsAllowed = Math.floor(attemptsAllowed);
    }

    if (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length < 3)) {
      return NextResponse.json({ error: 'Title must be at least 3 characters' }, { status: 400 });
    }

    const rawQuitPw = typeof body.sebQuitPassword === 'string' && body.sebQuitPassword.trim() ? body.sebQuitPassword.trim() : undefined;
    const nextQuitPwHash = rawQuitPw ? hashQuitPassword(rawQuitPw) : body.sebQuitPasswordHash;

    const updated = await classroomDb.updateExam(examId, {
      title: body.title !== undefined ? body.title.trim() : undefined,
      description: body.description !== undefined ? String(body.description).trim() : undefined,
      durationMinutes,
      startTime,
      endTime,
      totalMarks,
      passingMarks,
      attemptsAllowed,
      securityLevel: body.securityLevel !== undefined ? body.securityLevel : undefined,
      status: body.status !== undefined ? body.status : undefined,
      shuffleQuestions: body.shuffleQuestions !== undefined ? !!body.shuffleQuestions : undefined,
      shuffleOptions: body.shuffleOptions !== undefined ? !!body.shuffleOptions : undefined,
      showResultsImmediately: body.showResultsImmediately !== undefined ? !!body.showResultsImmediately : undefined,
      assignedStudentIds: body.assignedStudentIds !== undefined ? body.assignedStudentIds : undefined,
      sebConfigKey: body.sebConfigKey !== undefined ? body.sebConfigKey : undefined,
      sebBrowserExamKey: body.sebBrowserExamKey !== undefined ? body.sebBrowserExamKey : undefined,
      sebQuitPassword: rawQuitPw ? null : undefined,
      sebQuitPasswordHash: nextQuitPwHash !== undefined ? nextQuitPwHash : undefined,
      sebAllowReload: body.sebAllowReload !== undefined ? !!body.sebAllowReload : undefined,
      sebShowReloadWarning: body.sebShowReloadWarning !== undefined ? !!body.sebShowReloadWarning : undefined,
      brandingTheme: body.brandingTheme !== undefined ? body.brandingTheme : undefined,
    });

    const { sebQuitPasswordHash, sebQuitPassword, ...safeExam } = (updated || {}) as any;
    return NextResponse.json({
      exam: {
        ...safeExam,
        hasQuitPassword: !!updated?.hasQuitPassword || !!sebQuitPasswordHash,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update examination' }, { status: 500 });
  }
}

export async function DELETE(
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

    const existing = await classroomDb.getExam(examId);
    if (!existing || existing.classroomId !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Examination not found' }, { status: 404 });
    }

    await classroomDb.deleteExam(examId);
    return NextResponse.json({ success: true, message: 'Examination deleted' });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete examination' }, { status: 500 });
  }
}
