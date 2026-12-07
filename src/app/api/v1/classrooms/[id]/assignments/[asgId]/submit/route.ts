import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { runAssignmentTestCases, calculateCodeSimilarity } from '@/lib/classroom/tester';
import { Submission } from '@/lib/classroom/models';
import { verifySafeExamBrowserRequest } from '@/lib/classroom/seb-security';
import { rateLimiter } from '@/lib/classroom/rate-limiter';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; asgId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, asgId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);

    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (auth.context?.membership?.role !== 'student' && user.role !== 'student') {
      return NextResponse.json({ error: 'Only students can submit assignment work.' }, { status: 403 });
    }

    const classroom = await classroomDb.getClassroom(id);
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (classroom.status === 'archived') {
      return NextResponse.json({ error: 'Archived classrooms are read-only and do not accept submissions.' }, { status: 409 });
    }

    const assignment = await classroomDb.getAssignment(asgId);
    if (!assignment || (assignment.classroomId !== id && assignment.classroomId !== id.toUpperCase().trim() && assignment.classroomId.toLowerCase() !== id.toLowerCase().trim())) {
      return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
    }

    // Strict Safe Exam Browser (SEB) verification for assignment submission
    const isSebRequired =
      assignment.securityLevel === 'seb' ||
      (assignment.securityLevel as string) === 'seb_required' ||
      (assignment as any).security_level === 'seb';

    if (isSebRequired) {
      const clientConfigKey = req.headers.get('x-seb-client-config-key') || undefined;
      const clientBrowserExamKey = req.headers.get('x-seb-client-browser-exam-key') || undefined;
      let sebVerify = verifySafeExamBrowserRequest(req, assignment, {
        clientConfigKey,
        clientBrowserExamKey,
        authoritative: true,
      });

      // If header verification did not match, attempt reading JS API keys from JSON body
      if (!sebVerify.verified) {
        try {
          const clonedReq = req.clone();
          const bodyPeek = await clonedReq.json();
          if (bodyPeek && (bodyPeek.clientBrowserExamKey || bodyPeek.clientConfigKey)) {
            sebVerify = verifySafeExamBrowserRequest(req, assignment, {
              clientBrowserExamKey: bodyPeek.clientBrowserExamKey,
              clientConfigKey: bodyPeek.clientConfigKey,
              authoritative: true,
            });
          }
        } catch (_) {
          // Body peek is non-JSON or empty; header verification remains authoritative
        }
      }

      if (!sebVerify.verified) {
        return NextResponse.json({
          error: 'Assignment submission rejected outside Safe Exam Browser.',
          sebRequired: true,
          verificationReason: sebVerify.reason,
        }, { status: 403 });
      }
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { code, language } = body;

    if (typeof code !== 'string' || code.trim().length === 0) {
      return NextResponse.json({ error: 'Submission code is required' }, { status: 400 });
    }
    if (code.length > 512_000) {
      return NextResponse.json({ error: 'Submission code exceeds the 512 KB limit' }, { status: 413 });
    }
    const resolvedLanguage = typeof language === 'string' && language.trim() ? language.trim() : assignment.language;

    // Verify student is not suspended from this classroom
    const memberRecord = await classroomDb.getMember(id, user.id);
    if (memberRecord?.status === 'suspended') {
      const expiresAt = (memberRecord as any).suspensionExpiresAt;
      const isExpired = expiresAt && Date.now() >= expiresAt;
      if (!isExpired) {
        return NextResponse.json({ error: 'Your access to this classroom is suspended. You cannot submit assignments.' }, { status: 403 });
      }
    }

    const now = Date.now();

    // Distributed rate limiting across isolates/D1 (max 1 submission per 5 seconds per student+assignment)
    const rateKey = `asg_submit:${id.toUpperCase().trim()}_${asgId}_${user.id}`;
    const limitResult = await rateLimiter.checkDistributed(rateKey, 1, 5000);
    if (!limitResult.allowed) {
      return NextResponse.json({
        error: 'SUBMISSION_RATE_LIMITED',
        retryAfterSec: limitResult.retryAfterSec,
        message: 'Please wait a few seconds before submitting again.',
      }, { status: 429 });
    }

    const isLate = now > assignment.dueAt;

    if (isLate && !assignment.allowLateSubmission) {
      return NextResponse.json({ error: 'The deadline has passed and late submissions are not permitted.' }, { status: 400 });
    }

    const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const snapshotJson = JSON.stringify([{ name: 'main', content: code, language: resolvedLanguage }]);

    // Atomically reserve attempt slot before execution to block concurrent duplicate clicks
    const reservation = await classroomDb.reserveAssignmentAttempt({
      assignmentId: asgId,
      studentId: user.id,
      attemptsAllowed: assignment.attemptsAllowed || 0,
      submissionSeed: {
        id: submissionId,
        assignmentId: asgId,
        assignmentTitle: assignment.title,
        classroomId: id,
        studentId: user.id || '',
        studentName: user.name,
        code,
        language: resolvedLanguage,
        status: 'running',
        submittedAt: now,
        executionStartedAt: now,
        score: 0,
        maxScore: assignment.maxMarks,
        isLate,
        testResults: [],
        similarityScore: 0,
        ...(body.projectId ? { projectId: body.projectId } : {}),
        snapshotJson,
      },
    });

    if (!reservation.allowed || !reservation.submission) {
      return NextResponse.json({ error: 'Maximum attempts reached.' }, { status: 400 });
    }

    const version = reservation.version;

    // 1. Broadcast submission started
    realtimeCoordinator.broadcast(
      id,
      'submission.started',
      {
        submissionId,
        assignmentId: asgId,
        studentId: user.id || '',
        studentName: user.name,
        timestamp: now,
      },
      { id: user.id, name: user.name }
    );

    const finalizeSubmission = async () => {
      const executionStart = Date.now();
      let testOutcome;
      try {
        testOutcome = await runAssignmentTestCases(code, resolvedLanguage, assignment.testCases || []);
      } catch (execErr) {
        const failedSub: Submission = {
          ...reservation.submission!,
          status: 'failed',
          executionStartedAt: executionStart,
          executionCompletedAt: Date.now(),
        };
        await classroomDb.saveSubmission(failedSub).catch(() => {});
        throw execErr;
      }
      const executionComplete = Date.now();

      let finalCalculatedScore = testOutcome.score;
      if (isLate && assignment.latePenaltyPercent > 0) {
        finalCalculatedScore = Math.max(0, finalCalculatedScore * (1 - assignment.latePenaltyPercent / 100));
      }

      // Cap similarity comparisons to recent 150 submissions to bound CPU time on large classes
      const existingSubs = (await classroomDb.listSubmissions(asgId)).slice(0, 150);
      let maxSim = 0;
      let mostSimilarStudent = '';
      for (const priorSub of existingSubs) {
        if (priorSub.studentId !== user.id) {
          const sim = calculateCodeSimilarity(code, priorSub.code || '');
          if (sim > maxSim) {
            maxSim = sim;
            mostSimilarStudent = priorSub.studentName;
          }
        }
      }

      const submission: Submission = {
        id: submissionId,
        assignmentId: asgId,
        assignmentTitle: assignment.title,
        classroomId: id,
        studentId: user.id || '',
        studentName: user.name,
        code,
        language: resolvedLanguage,
        version,
        status: 'completed',
        submittedAt: now,
        executionStartedAt: executionStart,
        executionCompletedAt: executionComplete,
        score: Math.round(finalCalculatedScore),
        maxScore: assignment.maxMarks,
        isLate,
        testResults: testOutcome.results,
        similarityScore: maxSim,
        similarStudentName: maxSim >= 50 ? mostSimilarStudent : undefined,
        ...(body.projectId ? { projectId: body.projectId } : {}),
        snapshotJson,

        grade: {
          id: `grd_${submissionId}`,
          submissionId,
          studentId: user.id || '',
          assignmentId: asgId,
          automaticScore: Math.round(finalCalculatedScore),
          manualAdjustment: 0,
          finalScore: Math.round(finalCalculatedScore),
          gradedBy: 'system',
          gradedByName: 'Cortex AutoGrader',
          gradedAt: executionComplete,
          releasedAt: executionComplete,
        },
      };

      await classroomDb.saveSubmission(submission);

      realtimeCoordinator.broadcast(
        id,
        'submission.completed',
        {
          submission: {
            id: submission.id,
            assignmentId: submission.assignmentId,
            studentId: submission.studentId,
            studentName: submission.studentName,
            score: submission.score,
            maxScore: submission.maxScore,
            status: submission.status,
            submittedAt: submission.submittedAt,
            isLate: submission.isLate,
          },
        },
        { id: user.id, name: user.name }
      );

      return { submission, testOutcome };
    };

    const runAsync = req.nextUrl.searchParams.get('async') === 'true' || body.async === true;
    if (runAsync) {
      void finalizeSubmission().catch((err) => {
        console.error('[SubmissionAsyncWorker] Background evaluation failed:', err);
      });
      return NextResponse.json(
        {
          success: true,
          async: true,
          submission: reservation.submission,
        },
        { status: 202 }
      );
    }

    const { submission, testOutcome } = await finalizeSubmission();

    return NextResponse.json({
      success: true,
      submission,
      testOutcome,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Submission failed' }, { status: 500 });
  }
}
