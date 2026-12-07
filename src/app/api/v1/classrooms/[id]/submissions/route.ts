import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { Submission } from '@/lib/classroom/models';
import { applyPagination, parsePaginationQuery } from '@/lib/classroom/pagination';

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

    const classroom = await classroomDb.getClassroom(id);
    const isTeacher =
      classroom?.teacherId === user.id ||
      auth.context?.membership?.role === 'teacher' ||
      Boolean(auth.context?.isTeacher) ||
      user.role === 'admin';

    const assignmentId = req.nextUrl.searchParams.get('assignmentId');
    // Security: verify assignmentId belongs to this classroom (prevents cross-classroom IDOR)
    if (assignmentId) {
      const assignment = await classroomDb.getAssignment(assignmentId);
      const targetClassroomId = classroom?.id || id;
      if (
        !assignment ||
        (assignment.classroomId !== id &&
          assignment.classroomId !== targetClassroomId &&
          assignment.classroomId.toUpperCase() !== targetClassroomId.toUpperCase())
      ) {
        return NextResponse.json({ error: 'Assignment not found in this classroom.' }, { status: 404 });
      }
    }
    let submissions: Submission[] = assignmentId
      ? await classroomDb.listSubmissions(assignmentId)
      : await classroomDb.listSubmissionsForClassroom(id);

    // If student, filter to only their submissions
    if (!isTeacher) {
      submissions = submissions.filter((s: Submission) => s.studentId === user.id);
      
      // Remove draft grades and private notes
      submissions = submissions.map(s => {
        s = JSON.parse(JSON.stringify(s)) as Submission;
        if (s.grade && !s.grade.releasedAt) {
          s.grade = undefined;
          s.feedback = undefined;
        }
        if (s.feedback && s.feedback.privateNotes) {
          delete s.feedback.privateNotes;
        }
        return s;
      });
    }

    const { limit, offset } = parsePaginationQuery(req.nextUrl.searchParams, {
      defaultLimit: 200,
      maxLimit: 1000,
    });
    const paged = applyPagination(submissions, limit, offset);

    return NextResponse.json({ submissions: paged.items, pagination: paged.pagination });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to list submissions' }, { status: 500 });
  }
}
