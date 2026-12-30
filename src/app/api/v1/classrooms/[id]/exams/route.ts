import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { Exam, ExamStatus, ExamSecurityLevel } from '@/lib/classroom/models';
import { sanitizeExamForStudent } from '@/lib/classroom/exam-sanitizer';
import { hashQuitPassword } from '@/lib/classroom/seb-security';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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

    const allExams = await classroomDb.listExams(id);

    if (isTeacher) {
      // Teachers receive full list of exams with SEB password hash secrets stripped
      const safeExams = allExams.map((exam) => {
        const { sebQuitPasswordHash, sebQuitPassword, ...safeExam } = exam as any;
        return {
          ...safeExam,
          hasQuitPassword: !!exam.hasQuitPassword || !!sebQuitPasswordHash,
        };
      });
      return NextResponse.json({ exams: safeExams });
    }

    // Students only receive active/published/ended exams they are assigned to
    const visibleExams: any[] = [];

    for (const exam of allExams) {
      // Exclude draft exams
      if (exam.status === 'draft') continue;

      // Check student cohort restriction
      if (exam.assignedStudentIds && exam.assignedStudentIds.length > 0) {
        if (!exam.assignedStudentIds.includes(user.id)) {
          continue; // Not assigned to this student
        }
      }

      // Check student's session history for this exam
      const sessions = await classroomDb.getUserExamSessions(exam.id, user.id);
      const activeSession = sessions.find((s) => s.status === 'in_progress');
      const latestSession = sessions[0] || null;

      // Sanitize questions if questions are attached
      const sanitized = sanitizeExamForStudent(exam, user.id);

      visibleExams.push({
        ...sanitized,
        studentState: {
          attemptsCount: sessions.length,
          attemptsRemaining: Math.max(0, (Number.isFinite(exam.attemptsAllowed) ? exam.attemptsAllowed : 1) - sessions.length),
          activeSessionId: activeSession ? activeSession.id : null,
          hasActiveSession: !!activeSession,
          latestSessionStatus: latestSession ? latestSession.status : null,
          latestScore: exam.showResultsImmediately || exam.status === 'results_published'
            ? (latestSession ? latestSession.finalScore : null)
            : null,
          isSubmitted: latestSession ? latestSession.status === 'submitted' : false,
        },
      });
    }

    return NextResponse.json({ exams: visibleExams });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list examinations' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');
    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required to create examinations' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    // Field validation
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length < 3) {
      return NextResponse.json({ error: 'Title is required and must be at least 3 characters' }, { status: 400 });
    }

    const durationMinutes = Number(body.durationMinutes);
    if (!Number.isFinite(durationMinutes) || durationMinutes < 5 || durationMinutes > 600) {
      return NextResponse.json({ error: 'Duration must be between 5 and 600 minutes' }, { status: 400 });
    }

    const now = Date.now();
    const startTime = body.startTime !== undefined ? Number(body.startTime) : now;
    const endTime = body.endTime !== undefined ? Number(body.endTime) : now + Math.round(durationMinutes) * 60 * 1000 * 2;

    if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || endTime <= startTime) {
      return NextResponse.json({ error: 'End time must be a valid timestamp after start time' }, { status: 400 });
    }

    const totalMarks = body.totalMarks !== undefined ? Number(body.totalMarks) : 100;
    const passingMarks = body.passingMarks !== undefined ? Number(body.passingMarks) : 40;
    if (!Number.isFinite(totalMarks) || totalMarks <= 0) {
      return NextResponse.json({ error: 'Total marks must be a positive finite number' }, { status: 400 });
    }
    if (!Number.isFinite(passingMarks) || passingMarks < 0 || passingMarks > totalMarks) {
      return NextResponse.json({ error: 'Passing marks must be between 0 and total marks' }, { status: 400 });
    }

    const attemptsAllowed = body.attemptsAllowed !== undefined ? Number(body.attemptsAllowed) : 1;
    if (!Number.isFinite(attemptsAllowed) || attemptsAllowed < 1 || attemptsAllowed > 10) {
      return NextResponse.json({ error: 'Attempts allowed must be between 1 and 10' }, { status: 400 });
    }

    const validSecurityLevels: ExamSecurityLevel[] = ['standard', 'restricted', 'seb'];
    const securityLevel: ExamSecurityLevel = validSecurityLevels.includes(body.securityLevel)
      ? body.securityLevel
      : 'standard';

    const validInitialStatuses: ExamStatus[] = ['draft', 'scheduled', 'published', 'active'];
    const status: ExamStatus = validInitialStatuses.includes(body.status) ? body.status : 'draft';

    const assignedStudentIds = Array.isArray(body.assignedStudentIds)
      ? body.assignedStudentIds.map((s: any) => String(s).trim()).filter(Boolean)
      : [];

    const rawQuitPw = typeof body.sebQuitPassword === 'string' && body.sebQuitPassword.trim() ? body.sebQuitPassword.trim() : null;
    const quitPwHash = body.sebQuitPasswordHash || (rawQuitPw ? hashQuitPassword(rawQuitPw) : null);

    const exam = await classroomDb.createExam({
      classroomId: id,
      title,
      description: typeof body.description === 'string' ? body.description.trim() : '',
      durationMinutes: Math.round(durationMinutes),
      startTime,
      endTime,
      totalMarks,
      passingMarks,
      attemptsAllowed: Math.floor(attemptsAllowed),
      securityLevel,
      sebConfigKey: body.sebConfigKey || null,
      sebBrowserExamKey: body.sebBrowserExamKey || null,
      sebQuitPassword: null,
      sebQuitPasswordHash: quitPwHash,
      sebAllowReload: !!body.sebAllowReload,
      sebShowReloadWarning: body.sebShowReloadWarning !== false,
      brandingTheme: body.brandingTheme !== undefined ? body.brandingTheme : undefined,
      status,
      shuffleQuestions: !!body.shuffleQuestions,
      shuffleOptions: !!body.shuffleOptions,
      showResultsImmediately: !!body.showResultsImmediately,
      assignedStudentIds,
      createdBy: user.id,
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create examination' }, { status: 500 });
  }
}
