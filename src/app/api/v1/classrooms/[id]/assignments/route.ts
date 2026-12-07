import { NextRequest, NextResponse } from 'next/server';
import { classroomDb } from '@/lib/classroom/db';
import { ClassroomAuth } from '@/lib/classroom/auth';
import { realtimeCoordinator } from '@/lib/classroom/realtime';
import { Assignment, sanitizeBrandingTheme } from '@/lib/classroom/models';
import { hashQuitPassword } from '@/lib/classroom/seb-security';
import {
  CLASSROOM_LIMITS,
  validateBoundedArray,
  verifySameOriginRequest,
} from '@/lib/classroom/security';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const originCheck = verifySameOriginRequest(req);
    if (!originCheck.ok) {
      return NextResponse.json({ error: originCheck.error || 'Origin rejected' }, { status: 403 });
    }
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
      auth.context?.isAdmin ||
      auth.context?.isTeacher ||
      user.role === 'admin' ||
      auth.context?.membership?.role === 'teacher' ||
      classroom?.teacherId === user.id;

    let assignments = await classroomDb.listAssignments(id);
    
    // Strip hidden test cases for students
    if (!isTeacher) {
      assignments = assignments.map(a => {
        const assignment = JSON.parse(JSON.stringify(a)) as Assignment;
        const sanitizedTestCases = (assignment.testCases || []).map((tc: any) => {
          const isHidden = tc.visibility === 'hidden' || tc.isHidden === true || tc.hidden === true;
          if (isHidden) {
            return {
              ...tc,
              visibility: 'hidden',
              isHidden: true,
              hidden: true,
              input: '[HIDDEN TEST CASE]',
              expectedOutput: '[HIDDEN TEST CASE]'
            };
          }
          return tc;
        });
        return {
          ...assignment,
          sebQuitPassword: null,
          sebQuitPasswordHash: null,
          sebConfigKey: null,
          sebBrowserExamKey: null,
          hasQuitPassword: false,
          testCases: sanitizedTestCases
        };
      });
    }

    return NextResponse.json({ assignments });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to get assignments' }, { status: 500 });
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
      return NextResponse.json({ error: auth.error || 'Teacher authorization required to create assignments.' }, { status });
    }
    const user = auth.context?.user || (await ClassroomAuth.authenticateRequest(req));
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const classroom = await classroomDb.getClassroom(id);
    if (!classroom) {
      return NextResponse.json({ error: 'Classroom not found' }, { status: 404 });
    }
    if (classroom.status === 'archived') {
      return NextResponse.json({ error: 'Archived classrooms are read-only.' }, { status: 409 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const {
      title,
      description,
      instructions,
      type,
      difficulty,
      language,
      starterCode,
      dueAt,
      maxMarks,
      attemptsAllowed,
      allowLateSubmission,
      latePenaltyPercent,
      autoGrade,
      manualGrade,
      aiPolicy,
      plagiarismPolicy,
      testCases,
      rubric,
      securityLevel,
      sebConfigKey,
      sebBrowserExamKey,
      sebQuitPassword,
      sebQuitPasswordHash,
      sebAllowReload,
      sebShowReloadWarning,
      durationMinutes,
      brandingTheme,
    } = body;

    if (typeof title !== 'string' || !title.trim()) {
      return NextResponse.json({ error: 'Assignment title is required' }, { status: 400 });
    }
    const tcCheck = validateBoundedArray(testCases, CLASSROOM_LIMITS.MAX_TEST_CASES, 'testCases');
    if (!tcCheck.valid) {
      return NextResponse.json({ error: tcCheck.error }, { status: 400 });
    }
    const rubricCheck = validateBoundedArray(rubric, CLASSROOM_LIMITS.MAX_RUBRIC_ITEMS, 'rubric');
    if (!rubricCheck.valid) {
      return NextResponse.json({ error: rubricCheck.error }, { status: 400 });
    }

    const numericMaxMarks = maxMarks !== undefined ? Number(maxMarks) : 100;
    const numericAttempts = attemptsAllowed !== undefined ? Number(attemptsAllowed) : 3;
    const numericPenalty = latePenaltyPercent !== undefined ? Number(latePenaltyPercent) : 10;
    if (!Number.isFinite(numericMaxMarks) || numericMaxMarks <= 0) {
      return NextResponse.json({ error: 'maxMarks must be a positive number' }, { status: 400 });
    }
    if (!Number.isFinite(numericAttempts) || numericAttempts < 0) {
      return NextResponse.json({ error: 'attemptsAllowed must be a non-negative number' }, { status: 400 });
    }
    if (!Number.isFinite(numericPenalty) || numericPenalty < 0 || numericPenalty > 100) {
      return NextResponse.json({ error: 'latePenaltyPercent must be between 0 and 100' }, { status: 400 });
    }

    const assignmentId = `asg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const quitPw = typeof sebQuitPassword === 'string' && sebQuitPassword.trim() ? sebQuitPassword.trim() : null;
    const quitPwHash = sebQuitPasswordHash || (quitPw ? hashQuitPassword(quitPw) : null);

    const assignment: Assignment = {
      id: assignmentId,
      classroomId: id,
      title: title.trim(),
      description: typeof description === 'string' ? description : '',
      instructions: typeof instructions === 'string' && instructions.trim() ? instructions : 'Complete the task according to the specifications provided.',
      type: (type as any) || 'code',
      language: typeof language === 'string' && language.trim() ? language.trim() : 'cpp',
      startercode: typeof starterCode === 'string' ? starterCode : '// Write your solution here\n',
      starterCode: typeof starterCode === 'string' ? starterCode : '// Write your solution here\n',
      difficulty: (difficulty === 'Beginner' || difficulty === 'Intermediate' || difficulty === 'Advanced'
        ? difficulty
        : 'Intermediate') as Assignment['difficulty'],
      maxMarks: Math.round(numericMaxMarks),
      dueAt: typeof dueAt === 'number' && Number.isFinite(dueAt) ? dueAt : Date.now() + 7 * 24 * 3600 * 1000,
      publishedAt: Date.now(),
      attemptsAllowed: Math.floor(numericAttempts),
      allowLateSubmission: allowLateSubmission !== undefined ? Boolean(allowLateSubmission) : true,
      latePenaltyPercent: Math.round(numericPenalty),
      autoGrade: autoGrade !== undefined ? Boolean(autoGrade) : true,
      manualGrade: manualGrade !== undefined ? Boolean(manualGrade) : false,
      aiPolicy: (aiPolicy as any) || 'hints_only',
      plagiarismPolicy: (plagiarismPolicy as any) || 'review_only',
      status: 'published',
      createdBy: user.id,
      testCases: testCases || [
        {
          id: `tc_1`,
          input: '5',
          expectedOutput: '120',
          isHidden: false,
          visibility: 'public',
          weight: 50,
          timeoutMs: 2000,
          memoryLimitMb: 128,
        },
      ],
      rubric: rubric || [],
      securityLevel: securityLevel || 'standard',
      sebConfigKey: sebConfigKey || null,
      sebBrowserExamKey: sebBrowserExamKey || null,
      sebQuitPassword: null,
      sebQuitPasswordHash: quitPwHash,
      hasQuitPassword: Boolean(quitPwHash),
      sebAllowReload: sebAllowReload !== undefined ? Boolean(sebAllowReload) : false,
      sebShowReloadWarning: sebShowReloadWarning !== undefined ? Boolean(sebShowReloadWarning) : true,
      durationMinutes: typeof durationMinutes === 'number' && Number.isFinite(durationMinutes) && durationMinutes >= 0
        ? Math.floor(durationMinutes)
        : 0,
      brandingTheme: sanitizeBrandingTheme(brandingTheme),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await classroomDb.createAssignment(assignment);

    // Broadcast assignment.created event
    realtimeCoordinator.broadcast(
      id,
      'assignment.created',
      { assignment },
      { id: user.id, name: user.name }
    );

    return NextResponse.json({ success: true, assignment });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create assignment' }, { status: 500 });
  }
}
