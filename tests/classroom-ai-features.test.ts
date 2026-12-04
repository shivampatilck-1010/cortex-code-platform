import assert from 'node:assert';
import { NextRequest } from 'next/server';
import {
  normalizeCodeTokens,
  computeSubmissionSimilarity,
  findSimilarSubmissions,
} from '../src/lib/classroom/similarity';
import {
  buildStudentPolicyInstruction,
  generateOfflineStudentHint,
  buildOfflineQuestionDraft,
  buildOfflineAssignmentDraft,
  buildOfflineFeedbackDraft,
  buildOfflineClassSummary,
} from '../src/lib/classroom/ai-helpers';
import { classroomDb } from '../src/lib/classroom/db';
import { Assignment, Submission } from '../src/lib/classroom/models';
import { POST as aiChatPost } from '../src/app/api/v1/ai/chat/route';
import { POST as aiGeneratePost } from '../src/app/api/v1/classrooms/ai/generate/route';
import { PATCH as assignmentPatch } from '../src/app/api/v1/classrooms/[id]/assignments/[asgId]/route';
import { POST as draftGradePost } from '../src/app/api/v1/classrooms/[id]/ai/draft-grade/route';
import { POST as insightsPost } from '../src/app/api/v1/classrooms/[id]/ai/insights/route';

async function run() {
  // 1. Similarity normalization & copy detection
  const pyA = `
def sum_even(nums):
    total = 0
    for x in nums:
        if x % 2 == 0:
            total += x
    return total
`;
  const pyCopiedRenamed = `
# completely different comment
def addEvens(arr):
    res = 0
    for item in arr:
        if item % 2 == 0:
            res += item
    return res
`;
  const pyDifferent = `
def binary_search(items, target):
    lo, hi = 0, len(items) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if items[mid] == target:
            return mid
        elif items[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`;

  assert(normalizeCodeTokens(pyA).length > 10, 'Tokenizer extracts normalized tokens');
  const simCopy = computeSubmissionSimilarity(pyA, pyCopiedRenamed);
  const simDiff = computeSubmissionSimilarity(pyA, pyDifferent);
  assert(
    simCopy.similarityPercent >= 85,
    `Expected renamed copy similarity >= 85%, got ${simCopy.similarityPercent}%`
  );
  assert(
    simDiff.similarityPercent < 50,
    `Expected unrelated solution similarity < 50%, got ${simDiff.similarityPercent}%`
  );

  // 2. Policy prompt & offline helper behavior
  const explainRule = buildStudentPolicyInstruction('explain_only');
  assert(explainRule.includes('NEVER write code'), 'explain_only forbids code snippets');
  const hintsRule = buildStudentPolicyInstruction('hints_only');
  assert(hintsRule.includes('HINTS ONLY'), 'hints_only sets hint constraints');

  const offlineHint = generateOfflineStudentHint({
    policy: 'hints_only',
    code: 'def solve():\n  return 0',
    language: 'python',
    failedTestSummary: 'Case 1: failed',
  });
  assert(offlineHint.toLowerCase().includes('hint'), 'Offline student hint responds constructively');

  const qDraft = buildOfflineQuestionDraft({
    topic: 'Trees',
    subject: 'Algorithms',
    difficulty: 'medium',
    questionType: 'programming',
    language: 'python',
  });
  assert(qDraft.promptText.includes('Trees') && (qDraft.testCases?.length ?? 0) >= 2, 'Offline question bank draft generates test cases');

  const asgDraft = buildOfflineAssignmentDraft({ prompt: 'Two Sum', language: 'python', difficulty: 'Beginner' });
  assert(asgDraft.title.includes('Two Sum') && asgDraft.testCases.length >= 4, 'Offline assignment draft creates public and hidden tests');

  const fbDraft = buildOfflineFeedbackDraft({
    maxScore: 100,
    autoScore: 50,
    testResults: [
      { testCaseId: 'tc_1', status: 'passed', visibility: 'public', executionTimeMs: 10, memoryUsageMb: 8, score: 50, maxScore: 50 },
      { testCaseId: 'tc_2', status: 'failed', visibility: 'hidden', executionTimeMs: 12, memoryUsageMb: 8, score: 0, maxScore: 50 },
    ],
  });
  assert.strictEqual(fbDraft.suggestedScore, 50);
  assert(fbDraft.feedbackDraft.includes('Passed 1 of 2 tests'));

  // 3. findSimilarSubmissions respects plagiarismPolicy === 'disabled' & latest per student
  const baseAsg = (id: string, policy: 'review_only' | 'disabled'): Assignment => ({
    id,
    classroomId: 'CLS_TEST',
    title: id,
    description: '',
    instructions: '',
    type: 'coding',
    language: 'python',
    difficulty: 'Beginner',
    maxMarks: 100,
    dueAt: Date.now(),
    publishedAt: Date.now(),
    attemptsAllowed: 3,
    allowLateSubmission: true,
    latePenaltyPercent: 0,
    autoGrade: true,
    manualGrade: false,
    aiPolicy: 'hints_only',
    plagiarismPolicy: policy,
    status: 'published',
    createdBy: 't1',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    testCases: [],
  });

  const asgMap = new Map<string, Assignment>([
    ['asg_on', baseAsg('asg_on', 'review_only')],
    ['asg_off', baseAsg('asg_off', 'disabled')],
  ]);
  const subs: Submission[] = [
    {
      id: 's1', assignmentId: 'asg_on', assignmentTitle: 'On', classroomId: 'CLS_TEST',
      studentId: 'u1', studentName: 'Alice', code: pyA, language: 'python',
      version: 1, status: 'completed', submittedAt: 100, score: 100, maxScore: 100, isLate: false, testResults: [],
    },
    {
      id: 's2', assignmentId: 'asg_on', assignmentTitle: 'On', classroomId: 'CLS_TEST',
      studentId: 'u2', studentName: 'Bob', code: pyCopiedRenamed, language: 'python',
      version: 1, status: 'completed', submittedAt: 200, score: 100, maxScore: 100, isLate: false, testResults: [],
    },
    {
      id: 's3', assignmentId: 'asg_off', assignmentTitle: 'Off', classroomId: 'CLS_TEST',
      studentId: 'u1', studentName: 'Alice', code: pyA, language: 'python',
      version: 1, status: 'completed', submittedAt: 100, score: 100, maxScore: 100, isLate: false, testResults: [],
    },
    {
      id: 's4', assignmentId: 'asg_off', assignmentTitle: 'Off', classroomId: 'CLS_TEST',
      studentId: 'u2', studentName: 'Bob', code: pyCopiedRenamed, language: 'python',
      version: 1, status: 'completed', submittedAt: 200, score: 100, maxScore: 100, isLate: false, testResults: [],
    },
  ];
  const flagged = findSimilarSubmissions(subs, asgMap);
  assert.strictEqual(flagged.length, 1, 'Only assignments with plagiarism review enabled should be flagged');
  assert.strictEqual(flagged[0].assignmentId, 'asg_on');

  const summary = buildOfflineClassSummary({
    analytics: {
      classroomId: 'CLS_TEST',
      totalStudents: 2,
      activeToday: 2,
      averageScore: 70,
      completionRate: 100,
      assignmentsCount: 1,
      recentTrend: [100],
      pendingGrading: 1,
      commonFailureStates: { 'Wrong Answer': 3 },
      atRiskCount: 1,
      atRiskStudents: [],
    },
    submissions: subs.slice(0, 2),
    assignments: [baseAsg('asg_on', 'review_only')],
  });
  assert(summary.bullets.length >= 2, 'Class summary synthesizes structured insights');

  // 4. End-to-end DB + API route verification (AI policy persistence, hint 403/200, teacher RBAC)
  const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const teacherId = `usr_ai_t_${suffix}`;
  const studentId = `usr_ai_s_${suffix}`;
  const teacherSessId = `sess_ai_t_${suffix}`;
  const studentSessId = `sess_ai_s_${suffix}`;
  const classroomId = `CLS_AI_${suffix.toUpperCase()}`;
  const asgId = `asg_ai_${suffix}`;

  try {
    await classroomDb.createUser({
      id: teacherId, name: 'AI Teacher', email: `t.${suffix}@example.edu`, role: 'teacher',
      status: 'active', createdAt: Date.now(), updatedAt: Date.now(),
    });
    await classroomDb.createUser({
      id: studentId, name: 'AI Student', email: `s.${suffix}@example.edu`, role: 'student',
      status: 'active', createdAt: Date.now(), updatedAt: Date.now(),
    });
    await classroomDb.createSession(teacherSessId, teacherId, Date.now() + 3600_000);
    await classroomDb.createSession(studentSessId, studentId, Date.now() + 3600_000);
    await classroomDb.createClassroom({
      id: classroomId, name: 'AI Feature Test Room', subject: 'CS', description: '', coursecode: 'CS-101',
      academicYear: '2026', section: 'A', teacherId, teacherName: 'AI Teacher',
      joincode: `AI${suffix.slice(-5).toUpperCase()}`, joinEnabled: true, status: 'active',
      settings: {}, createdAt: Date.now(), updatedAt: Date.now(),
    });
    await classroomDb.addMember({
      id: `mem_${classroomId}_${teacherId}`, classroomId, userId: teacherId,
      userName: 'AI Teacher', userEmail: `t.${suffix}@example.edu`, role: 'teacher',
      status: 'active', joinedAt: Date.now(), lastActiveAt: Date.now(), isOnline: true,
    });
    await classroomDb.addMember({
      id: `mem_${classroomId}_${studentId}`, classroomId, userId: studentId,
      userName: 'AI Student', userEmail: `s.${suffix}@example.edu`, role: 'student',
      status: 'active', joinedAt: Date.now(), lastActiveAt: Date.now(), isOnline: true,
    });
    await classroomDb.createAssignment({
      ...baseAsg(asgId, 'review_only'),
      classroomId,
      createdBy: teacherId,
      aiPolicy: 'hints_only',
    });

    const teacherHeaders = {
      'Content-Type': 'application/json',
      cookie: `cortex_session=${teacherSessId}`,
    };
    const studentHeaders = {
      'Content-Type': 'application/json',
      cookie: `cortex_session=${studentSessId}`,
    };

    // PATCH aiPolicy -> disabled and confirm persistence
    const patchRes = await assignmentPatch(
      new NextRequest(`http://localhost/api/v1/classrooms/${classroomId}/assignments/${asgId}`, {
        method: 'PATCH',
        headers: teacherHeaders,
        body: JSON.stringify({ aiPolicy: 'disabled', plagiarismPolicy: 'strict' }),
      }),
      { params: Promise.resolve({ id: classroomId, asgId }) }
    );
    assert.strictEqual(patchRes.status, 200, 'PATCH assignment policy must succeed');
    const fetchedAsg = await classroomDb.getAssignment(asgId);
    assert.strictEqual(fetchedAsg?.aiPolicy, 'disabled', 'aiPolicy must persist via PATCH');
    assert.strictEqual(fetchedAsg?.plagiarismPolicy, 'strict', 'plagiarismPolicy must persist via PATCH');

    // Student blocked when aiPolicy === 'disabled'
    const blockedChatRes = await aiChatPost(
      new NextRequest('http://localhost/api/v1/ai/chat', {
        method: 'POST',
        headers: studentHeaders,
        body: JSON.stringify({ classroomId, assignmentId: asgId, userMessage: 'Help', code: pyA, language: 'python' }),
      })
    );
    assert.strictEqual(blockedChatRes.status, 403, 'Student hint request must return 403 when disabled');

    // Re-enable hints_only -> student gets 200 policy-tagged reply
    await assignmentPatch(
      new NextRequest(`http://localhost/api/v1/classrooms/${classroomId}/assignments/${asgId}`, {
        method: 'PATCH',
        headers: teacherHeaders,
        body: JSON.stringify({ aiPolicy: 'hints_only' }),
      }),
      { params: Promise.resolve({ id: classroomId, asgId }) }
    );
    const allowedChatRes = await aiChatPost(
      new NextRequest('http://localhost/api/v1/ai/chat', {
        method: 'POST',
        headers: studentHeaders,
        body: JSON.stringify({
          classroomId,
          assignmentId: asgId,
          userMessage: 'Why did case 1 fail?',
          code: pyA,
          language: 'python',
          failedTestSummary: 'Case 1: failed',
        }),
      })
    );
    assert.strictEqual(allowedChatRes.status, 200, 'Student hint request should return 200 when hints_only');
    const chatData = (await allowedChatRes.json()) as any;
    assert.strictEqual(chatData.policy, 'hints_only');
    assert(typeof chatData.reply === 'string' && chatData.reply.length > 10);

    // Teacher generate endpoint blocks student (403) and works for teacher (200)
    const studentGenRes = await aiGeneratePost(
      new NextRequest('http://localhost/api/v1/classrooms/ai/generate', {
        method: 'POST',
        headers: studentHeaders,
        body: JSON.stringify({ mode: 'question_bank', topic: 'Sorting', questionType: 'mcq_single' }),
      })
    );
    assert.strictEqual(studentGenRes.status, 403, 'Students cannot call teacher question generator');

    const teacherGenRes = await aiGeneratePost(
      new NextRequest('http://localhost/api/v1/classrooms/ai/generate', {
        method: 'POST',
        headers: teacherHeaders,
        body: JSON.stringify({ mode: 'assignment_draft', classroomId, prompt: 'Merge Intervals', language: 'python', difficulty: 'Intermediate' }),
      })
    );
    assert.strictEqual(teacherGenRes.status, 200);
    const genData = (await teacherGenRes.json()) as any;
    assert(genData.draft?.title && Array.isArray(genData.draft.testCases));

    // Teacher draft-grade & insights routes
    const gradeDraftRes = await draftGradePost(
      new NextRequest(`http://localhost/api/v1/classrooms/${classroomId}/ai/draft-grade`, {
        method: 'POST',
        headers: teacherHeaders,
        body: JSON.stringify({
          target: 'assignment_submission',
          promptText: 'Sum Evens',
          studentCode: pyA,
          maxScore: 100,
          autoScore: 80,
          testResults: [{ status: 'passed' }, { status: 'failed' }],
        }),
      }),
      { params: Promise.resolve({ id: classroomId }) }
    );
    assert.strictEqual(gradeDraftRes.status, 200);
    const gradeData = (await gradeDraftRes.json()) as any;
    assert.strictEqual(gradeData.suggestedScore, 80);

    const insightsRes = await insightsPost(
      new NextRequest(`http://localhost/api/v1/classrooms/${classroomId}/ai/insights`, {
        method: 'POST',
        headers: teacherHeaders,
        body: JSON.stringify({ scope: 'class_summary' }),
      }),
      { params: Promise.resolve({ id: classroomId }) }
    );
    assert.strictEqual(insightsRes.status, 200);
    const insightsData = (await insightsRes.json()) as any;
    assert(typeof insightsData.headline === 'string' && Array.isArray(insightsData.bullets));

    console.log('PASSED: classroom-ai-features regression & integration suite (all assertions)');
  } finally {
    await (await (classroomDb as any).getDb()).prepare('DELETE FROM sessions WHERE id IN (?, ?)').run(teacherSessId, studentSessId).catch(() => {});
    await (await (classroomDb as any).getDb()).prepare('DELETE FROM assignments WHERE id = ?').run(asgId).catch(() => {});
    await (await (classroomDb as any).getDb()).prepare('DELETE FROM classroom_members WHERE classroom_id = ?').run(classroomId).catch(() => {});
    await (await (classroomDb as any).getDb()).prepare('DELETE FROM classrooms WHERE id = ?').run(classroomId).catch(() => {});
    await (await (classroomDb as any).getDb()).prepare('DELETE FROM users WHERE id IN (?, ?)').run(teacherId, studentId).catch(() => {});
  }
}

run().catch((err) => {
  console.error('FAILED:', err);
  process.exit(1);
});
