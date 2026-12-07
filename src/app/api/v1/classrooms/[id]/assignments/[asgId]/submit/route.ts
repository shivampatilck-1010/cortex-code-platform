import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { runAssignmentTestCases, calculateCodeSimilarity } from '@/lib/classroom/tester';
import { Submission } from '@/lib/classroom/models';
import { verifySafeExamBrowserRequest } from '@/lib/classroom/seb-security';

const rateLimits = new Map<string, number>();

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; asgId: string }> }
) {
  try {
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

    // Rate Limiting (prune stale and capped entries opportunistically to prevent unbounded growth)
    if (rateLimits.size > 500) {
      for (const [k, ts] of rateLimits.entries()) {
        if (now - ts >= 60_000) rateLimits.delete(k);
      }
      if (rateLimits.size > 2000) {
        const overflow = rateLimits.size - 2000;
        let removed = 0;
        for (const k of rateLimits.keys()) {
          rateLimits.delete(k);
          if (++removed >= overflow) break;
        }
      }
    }
    const rateKey = `${id}_${asgId}_${user.id}`;
    const lastSub = rateLimits.get(rateKey);
    if (lastSub && now - lastSub < 5000) {
      return NextResponse.json({ 
        error: 'SUBMISSION_RATE_LIMITED', 
        message: 'Please wait a few seconds before submitting again.' 
      }, { status: 429 });
    }

    const isLate = now > assignment.dueAt;

    if (isLate && !assignment.allowLateSubmission) {
      return NextResponse.json({ error: 'The deadline has passed and late submissions are not permitted.' }, { status: 400 });
    }

    const studentPrior = await classroomDb.getStudentSubmission(asgId, user.id);
    const version = (studentPrior?.version || 0) + 1;

    if (assignment.attemptsAllowed > 0 && version > assignment.attemptsAllowed) {
      return NextResponse.json({ error: 'Maximum attempts reached.' }, { status: 400 });
    }

    rateLimits.set(rateKey, now);

    // 1. Broadcast submission started
    realtimeCoordinator.broadcast(
      id,
      'submission.started',
      {
        assignmentId: asgId,
        studentId: user.id || '',
        studentName: user.name,
        timestamp: now,
      },
      { id: user.id, name: user.name }
    );

    // 2. Execute Automated Test Suite
    const executionStart = Date.now();
    const testOutcome = await runAssignmentTestCases(code, resolvedLanguage, assignment.testCases || []);
    const executionComplete = Date.now();

    // 3. Compute score with late penalties if applicable
    let finalCalculatedScore = testOutcome.score;
    if (isLate && assignment.latePenaltyPercent > 0) {
      finalCalculatedScore = Math.max(0, finalCalculatedScore * (1 - assignment.latePenaltyPercent / 100));
    }

    // 4. Calculate similarity against other student submissions
    const existingSubs = await classroomDb.listSubmissions(asgId);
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

    // 5. Persist Submission
    const submissionId = `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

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
      snapshotJson: JSON.stringify([{ name: 'main', content: code, language: resolvedLanguage }]),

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

    // 6. Broadcast Real-Time Update to Teacher and Class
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

    return NextResponse.json({
      success: true,
      submission,
      testOutcome,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Submission failed' }, { status: 500 });
  }
}
