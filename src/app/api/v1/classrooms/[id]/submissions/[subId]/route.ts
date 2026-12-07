import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subId: string }> }
) {
  try {
    const { id, subId } = await params;
    const auth = await ClassroomAuth.verifyAccess(req, id);

    if (!auth.authorized) {
      const status = auth.error?.includes('Authentication required') ? 401 : 403;
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    const rawSubmission = await classroomDb.getSubmission(subId);
    if (!rawSubmission || rawSubmission.classroomId.toUpperCase() !== id.toUpperCase().trim()) {
      return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    }

    const isTeacher =
      auth.context?.membership?.role === 'teacher' ||
      Boolean(auth.context?.isTeacher) ||
      user?.role === 'admin' ||
      (await classroomDb.getClassroom(id))?.teacherId === user?.id;

    // Student can only view their own submission
    if (!isTeacher && rawSubmission.studentId !== user?.id) {
      return NextResponse.json({ error: 'Unauthorized to view this submission' }, { status: 403 });
    }

    const submission = JSON.parse(JSON.stringify(rawSubmission));

    // Filter hidden test cases for students
    if (!isTeacher && submission.testResults) {
      submission.testResults = submission.testResults.map(tr => {
        const isHidden = tr.visibility === 'hidden' || (tr as any).isHidden === true || (tr as any).hidden === true;
        if (isHidden) {
          return {
            ...tr,
            visibility: 'hidden',
            isHidden: true,
            hidden: true,
            input: 'Hidden',
            expectedOutput: 'Hidden',
            actualOutput: 'Hidden',
            error: tr.error ? 'Hidden test execution error' : undefined
          };
        }
        return tr;
      });
    }

    // Hide draft grades and private notes
    if (!isTeacher) {
      if (submission.grade && !submission.grade.releasedAt) {
        submission.grade = undefined;
        submission.feedback = undefined;
      }
      if (submission.feedback && submission.feedback.privateNotes) {
        delete submission.feedback.privateNotes;
      }
    }

    return NextResponse.json({ submission });

  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get submission' }, { status: 500 });
  }
}
