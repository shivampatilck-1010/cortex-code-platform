import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { Grade, Feedback } from '@/lib/classroom/models';
import { verifySameOriginRequest } from '@/lib/classroom/security';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subId: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
    const { id, subId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id, 'teacher');

    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Teacher authorization required to grade.' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const submission = await classroomDb.getSubmission(subId);
    if (!submission || (submission.classroomId || '').toUpperCase().trim() !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const { finalScore, manualAdjustment, feedbackText, privateNotes, rubricScores, isDraft } = body;

    const adjustment = manualAdjustment !== undefined ? Number(manualAdjustment) : 0;
    const baseScore = typeof submission.score === 'number' && Number.isFinite(submission.score) ? submission.score : 0;
    const computedFinal = finalScore !== undefined
      ? Number(finalScore)
      : baseScore + adjustment;

    if (!Number.isFinite(adjustment) || !Number.isFinite(computedFinal)) {
      return NextResponse.json({ error: 'Grade score and adjustment must be finite numbers' }, { status: 400 });
    }

    const safeMaxScore =
      typeof submission.maxScore === 'number' && Number.isFinite(submission.maxScore)
        ? Math.max(0, submission.maxScore)
        : 100;

    const grade: Grade = {
      id: `grd_${subId}`,
      submissionId: subId,
      studentId: submission.studentId,
      assignmentId: submission.assignmentId,
      automaticScore: submission.grade?.automaticScore ?? baseScore,
      manualAdjustment: adjustment,
      finalScore: Math.min(safeMaxScore, Math.max(0, computedFinal)),
      gradedBy: user.id,
      gradedByName: user.name,
      gradedAt: Date.now(),
      releasedAt: isDraft ? undefined : Date.now(),
      rubricScores:
        rubricScores && typeof rubricScores === 'object' && !Array.isArray(rubricScores)
          ? rubricScores
          : submission.grade?.rubricScores,
    };

    await classroomDb.saveGrade(grade);

    const priorFinal = submission.grade?.finalScore ?? baseScore;
    await classroomDb
      .appendLockdownAuditEntry({
        actorId: user.id,
        actorRole: auth.context?.isAdmin ? 'department_dean' : 'faculty_lead',
        action: 'ASSIGNMENT_GRADE_OVERRIDE',
        resourceType: 'submission',
        resourceId: subId,
        targetStudentId: submission.studentId,
        outcome: 'GRANTED',
        reason: `Grade updated ${priorFinal} -> ${grade.finalScore}/${safeMaxScore} (${isDraft ? 'draft' : 'released'})`,
      })
      .catch(() => {});

    const safeFeedbackText = typeof feedbackText === 'string' ? feedbackText.trim() : '';
    const safePrivateNotes = typeof privateNotes === 'string' ? privateNotes.trim() : '';

    let feedbackRecord: Feedback | undefined;
    if (safeFeedbackText || safePrivateNotes) {
      feedbackRecord = {
        id: `fbk_${subId}`,
        submissionId: subId,
        authorId: user.id,
        authorName: user.name,
        content: safeFeedbackText,
        privateNotes: safePrivateNotes,
        createdAt: submission.feedback?.createdAt || Date.now(),
        updatedAt: Date.now(),
      };
      await classroomDb.saveFeedback(feedbackRecord);
    }

    if (!isDraft) {
      // Broadcast Grade Update Live to Student & Teacher Dashboard
      realtimeCoordinator.broadcast(
        id,
        'grade.updated',
        {
          submissionId: subId,
          studentId: submission.studentId,
          assignmentId: submission.assignmentId,
          finalScore: grade.finalScore,
          gradedByName: user.name,
          feedback: feedbackRecord?.content,
        },
        { id: user.id, name: user.name }
      );

      // Notify student
      await classroomDb.createNotification({
        id: `notif_${Date.now()}_${submission.studentId}`,
        userId: submission.studentId,
        classroomId: id,
        type: 'grade_released',
        title: 'Grade & Feedback Released',
        message: `Your score for ${submission.assignmentTitle} is ${grade.finalScore}/${submission.maxScore}`,
        data: { submissionId: subId, assignmentId: submission.assignmentId },
        createdAt: Date.now(),
      });
    }

    return NextResponse.json({
      success: true,
      grade,
      feedback: feedbackRecord,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update grade' }, { status: 500 });
  }
}
