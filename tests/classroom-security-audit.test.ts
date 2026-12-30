import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Y from 'yjs';
import { NextRequest } from 'next/server';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-sec-audit-'));
const tempDbPath = path.join(tempDir, 'classroom-security-audit.db');
process.env.CORTEX_DB_PATH = tempDbPath;

async function runSecurityRegressionSuite() {
  const { classroomDb } = await import('../src/lib/classroom/db');
  const { ClassroomAuth } = await import('../src/lib/classroom/auth');
  const { ClassroomRoomDO } = await import('../src/lib/classroom/durable-object');
  const { uint8ArrayToBase64 } = await import('../src/lib/classroom/protocol');
  const { validateRegistrationPayload } = await import('../src/lib/auth/email-otp');

  const joinGlobal = await import('../src/app/api/v1/classrooms/join/route');
  const joinById = await import('../src/app/api/v1/classrooms/[id]/join/route');
  const classroomsList = await import('../src/app/api/v1/classrooms/route');
  const classroomDetail = await import('../src/app/api/v1/classrooms/[id]/route');
  const liveSessionRoute = await import('../src/app/api/v1/classrooms/[id]/live/session/route');
  const iceServersRoute = await import('../src/app/api/v1/classrooms/[id]/live/ice-servers/route');
  const examsRoute = await import('../src/app/api/v1/classrooms/[id]/exams/route');
  const examQuestionsRoute = await import('../src/app/api/v1/classrooms/[id]/exams/[examId]/questions/route');
  const branchingRulesRoute = await import('../src/app/api/v1/classrooms/[id]/exams/[examId]/branching-rules/route');
  const branchingRuleItemRoute = await import('../src/app/api/v1/classrooms/[id]/exams/[examId]/branching-rules/[ruleId]/route');
  const examSebConfigRoute = await import('../src/app/api/v1/classrooms/[id]/exams/[examId]/seb-config/route');
  const annUploadRoute = await import('../src/app/api/v1/classrooms/[id]/announcements/upload/route');
  const annAttachmentRoute = await import('../src/app/api/v1/classrooms/[id]/announcements/attachment/route');
  const resUploadRoute = await import('../src/app/api/v1/classrooms/[id]/resources/upload/route');

  let passed = 0;
  const pass = (label: string) => {
    passed++;
    console.log(`  [PASS] SEC-${passed}: ${label}`);
  };

  class MockDOStorage {
    private store = new Map<string, any>();
    async get(key: string) { return this.store.get(key); }
    async put(key: string, val: any) { this.store.set(key, val); }
    async delete(key: string) { return this.store.delete(key); }
    async setAlarm() {}
  }

  class MockDOWebSocket {
    readyState = 1;
    attachment: any = null;
    sent: string[] = [];
    closed: { code?: number; reason?: string } | null = null;
    send(msg: string) { this.sent.push(String(msg)); }
    close(code?: number, reason?: string) { this.closed = { code, reason }; this.readyState = 3; }
    serializeAttachment(att: any) { this.attachment = att; }
    deserializeAttachment() { return this.attachment; }
  }

  class MockDOState {
    storage = new MockDOStorage();
    sockets: MockDOWebSocket[] = [];
    acceptWebSocket(ws: MockDOWebSocket) { this.sockets.push(ws); }
    getWebSockets() { return this.sockets.filter((s) => s.readyState === 1); }
    waitUntil() {}
  }

  const prevPair = (globalThis as any).WebSocketPair;
  (globalThis as any).WebSocketPair = class {
    0: MockDOWebSocket;
    1: MockDOWebSocket;
    constructor() {
      this[0] = new MockDOWebSocket();
      this[1] = new MockDOWebSocket();
    }
  };

  try {
    console.log('Running Comprehensive Classroom Security Regression Suite...');
    const now = Date.now();
    const db = await (classroomDb as any).getDb();

    const teacherAId = 'sec_teacher_a';
    const teacherBId = 'sec_teacher_b';
    const studentAId = 'sec_student_a';
    const studentBId = 'sec_student_b';

    const insertUser = db.prepare(
      'INSERT OR REPLACE INTO users (id, name, email, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    insertUser.run(teacherAId, 'Prof Alice', 'alice.sec@cortex.edu', 'teacher', 'active', now, now);
    insertUser.run(teacherBId, 'Prof Bob', 'bob.sec@cortex.edu', 'teacher', 'active', now, now);
    insertUser.run(studentAId, 'Student A', 'studa.sec@cortex.edu', 'student', 'active', now, now);
    insertUser.run(studentBId, 'Student B', 'studb.sec@cortex.edu', 'student', 'active', now, now);

    const roomAId = 'CLS_SEC_ROOM_A';
    const roomBId = 'CLS_SEC_ROOM_B';

    await classroomDb.createClassroom({
      id: roomAId,
      name: 'Systems Security Studio',
      subject: 'Security',
      description: 'Private Course A',
      coursecode: 'SEC-401',
      academicYear: '2026-2027',
      section: '01',
      teacherId: teacherAId,
      teacherName: 'Prof Alice',
      joincode: 'ALICE777',
      joinEnabled: true,
      status: 'active',
      settings: {
        allowStudentPosting: true,
        allowStudentMessaging: true,
        allowCodeSharing: false,
        leaderboardEnabled: false,
        defaultAIPolicy: 'disabled',
        allowPublicGuest: false,
      },
      createdAt: now,
      updatedAt: now,
    });

    await classroomDb.createClassroom({
      id: roomBId,
      name: 'Distributed Kernels',
      subject: 'Systems',
      description: 'Private Course B',
      coursecode: 'SYS-402',
      academicYear: '2026-2027',
      section: '01',
      teacherId: teacherBId,
      teacherName: 'Prof Bob',
      joincode: 'BOB888',
      joinEnabled: true,
      status: 'active',
      settings: {
        allowStudentPosting: true,
        allowStudentMessaging: true,
        allowCodeSharing: false,
        leaderboardEnabled: false,
        defaultAIPolicy: 'disabled',
        allowPublicGuest: false,
      },
      createdAt: now,
      updatedAt: now,
    });

    await classroomDb.addMember({
      id: `mem_${roomAId}_${teacherAId}`,
      classroomId: roomAId,
      userId: teacherAId,
      userName: 'Prof Alice',
      userEmail: 'alice.sec@cortex.edu',
      role: 'teacher',
      status: 'active',
      joinedAt: now,
      lastActiveAt: now,
    });
    await classroomDb.addMember({
      id: `mem_${roomAId}_${studentAId}`,
      classroomId: roomAId,
      userId: studentAId,
      userName: 'Student A',
      userEmail: 'studa.sec@cortex.edu',
      role: 'student',
      status: 'active',
      joinedAt: now,
      lastActiveAt: now,
    });
    await classroomDb.addMember({
      id: `mem_${roomBId}_${teacherBId}`,
      classroomId: roomBId,
      userId: teacherBId,
      userName: 'Prof Bob',
      userEmail: 'bob.sec@cortex.edu',
      role: 'teacher',
      status: 'active',
      joinedAt: now,
      lastActiveAt: now,
    });
    await classroomDb.addMember({
      id: `mem_${roomBId}_${studentBId}`,
      classroomId: roomBId,
      userId: studentBId,
      userName: 'Student B',
      userEmail: 'studb.sec@cortex.edu',
      role: 'student',
      status: 'active',
      joinedAt: now,
      lastActiveAt: now,
    });

    const insertSession = db.prepare(
      'INSERT OR REPLACE INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
    );
    const sessTeacherA = 'sec_sess_ta';
    const sessTeacherB = 'sec_sess_tb';
    const sessStudentA = 'sec_sess_sa';
    const sessStudentB = 'sec_sess_sb';
    insertSession.run(sessTeacherA, teacherAId, now + 3600_000, now);
    insertSession.run(sessTeacherB, teacherBId, now + 3600_000, now);
    insertSession.run(sessStudentA, studentAId, now + 3600_000, now);
    insertSession.run(sessStudentB, studentBId, now + 3600_000, now);

    const makeReq = (urlPath: string, opts: { method?: string; session?: string; headers?: Record<string, string>; body?: any } = {}) => {
      const headers = new Headers(opts.headers || {});
      if (opts.session) {
        headers.set('cookie', `cortex_session=${opts.session}`);
      }
      if (!headers.has('host')) {
        headers.set('host', 'cortex.local');
      }
      const init: any = {
        method: opts.method || 'GET',
        headers,
      };
      if (opts.body !== undefined) {
        if (typeof opts.body === 'string') {
          init.body = opts.body;
        } else {
          if (!headers.has('content-type')) headers.set('content-type', 'application/json');
          init.body = JSON.stringify(opts.body);
        }
      }
      return new NextRequest(`https://cortex.local${urlPath}`, init);
    };

    // 1. Unsigned forged internal auth tokens rejected
    const forgedUnsigned = Buffer.from(
      JSON.stringify({ id: 'attacker', userId: 'attacker', role: 'teacher', classroomId: roomAId })
    ).toString('base64');
    assert.strictEqual(ClassroomAuth.verifyInternalAuthToken(forgedUnsigned), null);
    const validInternal = ClassroomAuth.createInternalAuthToken({
      userId: teacherAId,
      name: 'Prof Alice',
      email: 'alice.sec@cortex.edu',
      role: 'teacher',
      classroomId: roomAId,
    });
    const decodedInternal = ClassroomAuth.verifyInternalAuthToken(validInternal);
    assert.strictEqual(decodedInternal?.userId, teacherAId);
    assert.strictEqual(decodedInternal?.role, 'teacher');
    const liveTokAsInternal = ClassroomAuth.createLiveSessionToken({
      userId: teacherAId,
      userName: 'Prof Alice',
      userEmail: 'alice.sec@cortex.edu',
      classroomId: roomAId,
      role: 'teacher',
    });
    assert.strictEqual(ClassroomAuth.verifyInternalAuthToken(liveTokAsInternal), null);
    pass('HMAC-signed internal auth tokens reject unsigned base64 & cross-purpose live_session tokens');

    // 2. Non-existent CS/C1/CLS/DEFAULT rooms fail closed + cross-teacher blocked
    const teacherBUser = await classroomDb.getUser(teacherBId);
    const studentBUser = await classroomDb.getUser(studentBId);
    assert.strictEqual((await ClassroomAuth.verifyClassroomMembership(teacherBUser!, 'CS-999')).authorized, false);
    assert.strictEqual((await ClassroomAuth.verifyClassroomMembership(teacherBUser!, 'CLS_FAKE')).authorized, false);
    assert.strictEqual((await ClassroomAuth.verifyClassroomMembership(teacherBUser!, 'DEFAULT')).authorized, false);
    assert.strictEqual((await ClassroomAuth.verifyClassroomMembership(teacherBUser!, roomAId)).authorized, false);
    assert.strictEqual((await ClassroomAuth.verifyClassroomMembership(studentBUser!, roomAId)).authorized, false);
    pass('Non-existent CS/CLS/DEFAULT rooms fail closed & Teacher B cannot enter Room A');

    // 3. Cross-classroom liveSessionToken replay + suspended member liveSessionToken revocation
    const liveTokRoomB = ClassroomAuth.createLiveSessionToken({
      userId: studentBId,
      userName: 'Student B',
      userEmail: 'studb.sec@cortex.edu',
      classroomId: roomBId,
      role: 'student',
    });
    const replayAuth = await ClassroomAuth.verifyAccess(
      makeReq(`/api/v1/classrooms/${roomAId}/exams`, { headers: { authorization: `Bearer ${liveTokRoomB}` } }),
      roomAId
    );
    assert.strictEqual(replayAuth.authorized, false);

    const liveTokStudentA = ClassroomAuth.createLiveSessionToken({
      userId: studentAId,
      userName: 'Student A',
      userEmail: 'studa.sec@cortex.edu',
      classroomId: roomAId,
      role: 'student',
    });
    await db.prepare('UPDATE users SET status = ? WHERE id = ?').run('suspended', studentAId);
    const suspendedAuth = await ClassroomAuth.authenticateRequest(
      makeReq(`/api/v1/classrooms/${roomAId}/ws`, { headers: { authorization: `Bearer ${liveTokStudentA}` } })
    );
    assert.strictEqual(suspendedAuth, null);
    await db.prepare('UPDATE users SET status = ? WHERE id = ?').run('active', studentAId);
    pass('Live session token enforces classroom binding and live user suspension checks');

    // 4. Guest access fails closed for private classrooms and REST APIs
    const guestA = ClassroomAuth.generateGuestUser(roomAId);
    const guestWsAttempt = await ClassroomAuth.verifyClassroomMembership(guestA.user, roomAId);
    assert.strictEqual(guestWsAttempt.authorized, false);
    const guestRestAttempt = await ClassroomAuth.verifyAccess(
      makeReq(`/api/v1/classrooms/${roomAId}/exams`, { headers: { authorization: `Bearer ${guestA.token}` } }),
      roomAId
    );
    assert.strictEqual(guestRestAttempt.authorized, false);
    pass('Guest tokens cannot enter private classrooms or REST resource endpoints');

    // 5. Teacher invite code rejection must never leak hardcoded invite code
    const badReg = validateRegistrationPayload({
      name: 'Rogue Prof',
      email: 'rogue@test.edu',
      cortexId: 'rogue_prof_1',
      password: 'VeryLongPassword#2026',
      confirmPassword: 'VeryLongPassword#2026',
      role: 'teacher',
      inviteCode: 'guess',
    });
    assert.strictEqual(badReg.ok, false);
    if (!badReg.ok) {
      assert.strictEqual(badReg.error.includes('cortex-prof-2026'), false);
    }
    pass('Teacher registration error never leaks invite codes');

    // 6. Join code bypasses & role escalation blocked
    const emptyCodeRes = await joinById.POST(
      makeReq(`/api/v1/classrooms/${roomAId}/join`, { method: 'POST', session: sessStudentB, body: {} }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(emptyCodeRes.status, 400);

    const wrongCodeRes = await joinById.POST(
      makeReq(`/api/v1/classrooms/${roomAId}/join`, { method: 'POST', session: sessStudentB, body: { joinCode: 'WRONG' } }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(wrongCodeRes.status, 403);

    const namePrefixJoin = await joinGlobal.POST(
      makeReq('/api/v1/classrooms/join', { method: 'POST', session: sessStudentB, body: { joinCode: 'Systems' } })
    );
    assert.strictEqual(namePrefixJoin.status, 404);

    const courseCodeJoin = await joinGlobal.POST(
      makeReq('/api/v1/classrooms/join', { method: 'POST', session: sessStudentB, body: { joinCode: 'SEC-401' } })
    );
    assert.strictEqual(courseCodeJoin.status, 404);

    // Teacher B joining Room A via Room A join code must enroll strictly as student & redact joincode
    const teacherBJoinRes = await joinGlobal.POST(
      makeReq('/api/v1/classrooms/join', { method: 'POST', session: sessTeacherB, body: { joinCode: 'ALICE777' } })
    );
    assert.strictEqual(teacherBJoinRes.status, 200);
    const teacherBJoinData = (await teacherBJoinRes.json()) as any;
    assert.strictEqual(teacherBJoinData.member.role, 'student');
    assert.strictEqual(teacherBJoinData.classroom.joincode, undefined);
    pass('Join routes block empty/substring/course-code bypasses & teacher-to-teacher escalation');

    // 7. Students cannot read classroom joincode in list or detail GET
    const detailStudentRes = await classroomDetail.GET(
      makeReq(`/api/v1/classrooms/${roomAId}`, { session: sessStudentA }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(detailStudentRes.status, 200);
    const detailStudentData = (await detailStudentRes.json()) as any;
    assert.strictEqual(detailStudentData.classroom.joincode, undefined);

    const listStudentRes = await classroomsList.GET(makeReq('/api/v1/classrooms', { session: sessStudentA }));
    const listStudentData = (await listStudentRes.json()) as any;
    assert.strictEqual(listStudentData.classrooms[0]?.joincode, undefined);
    pass('Classroom GET routes redact joincode from students');

    // 8. Exam branching rules restricted to teachers + cross-exam reference rejection + SEB Host poisoning defense
    const examA = await classroomDb.createExam({
      classroomId: roomAId,
      title: 'Sec Audit Exam',
      durationMinutes: 60,
      startTime: now - 1000,
      endTime: now + 3600_000,
      totalMarks: 20,
      passingMarks: 10,
      attemptsAllowed: 1,
      securityLevel: 'seb',
      status: 'published',
      createdBy: teacherAId,
    });
    const examB = await classroomDb.createExam({
      classroomId: roomBId,
      title: 'Other Exam',
      durationMinutes: 60,
      startTime: now - 1000,
      endTime: now + 3600_000,
      totalMarks: 20,
      passingMarks: 10,
      attemptsAllowed: 1,
      securityLevel: 'standard',
      status: 'published',
      createdBy: teacherBId,
    });
    const qA = await classroomDb.createExamQuestion({
      examId: examA.id,
      questionType: 'mcq_single',
      promptText: 'Q1',
      options: [{ id: 'a', text: '1' }],
      correctAnswer: ['a'],
      points: 10,
    });
    const qB = await classroomDb.createExamQuestion({
      examId: examB.id,
      questionType: 'mcq_single',
      promptText: 'QB',
      options: [{ id: 'b', text: '2' }],
      correctAnswer: ['b'],
      points: 10,
    });
    const ruleA = await classroomDb.createExamBranchingRule({
      examId: examA.id,
      sourceQuestionId: qA.id,
      conditionOperator: 'equals',
      conditionValue: 'a',
      destinationType: 'end',
      priority: 1,
    });

    const studBranchRes = await branchingRulesRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/exams/${examA.id}/branching-rules`, { session: sessStudentA }),
      { params: Promise.resolve({ id: roomAId, examId: examA.id }) }
    );
    assert.strictEqual(studBranchRes.status, 403);

    const crossExamRulePut = await branchingRuleItemRoute.PUT(
      makeReq(`/api/v1/classrooms/${roomAId}/exams/${examA.id}/branching-rules/${ruleA.id}`, {
        method: 'PUT',
        session: sessTeacherA,
        body: { sourceQuestionId: qB.id },
      }),
      { params: Promise.resolve({ id: roomAId, examId: examA.id, ruleId: ruleA.id }) }
    );
    assert.strictEqual(crossExamRulePut.status, 400);

    const poisonedSebRes = await examSebConfigRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/exams/${examA.id}/seb-config?format=json`, {
        session: sessStudentA,
        headers: { 'x-forwarded-host': 'evil.attacker.example' },
      }),
      { params: Promise.resolve({ id: roomAId, examId: examA.id }) }
    );
    assert.strictEqual(poisonedSebRes.status, 200);
    const sebData = (await poisonedSebRes.json()) as any;
    assert.strictEqual(String(sebData.startUrl).includes('evil.attacker.example'), false);
    assert.strictEqual(String(sebData.protocolUri).includes('evil.attacker.example'), false);

    // Cross-student blocked from Exam A questions
    const outsQRes = await examQuestionsRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/exams/${examA.id}/questions`, { session: sessStudentB }),
      { params: Promise.resolve({ id: roomAId, examId: examA.id }) }
    );
    assert.strictEqual(outsQRes.status, 403);
    pass('Branching leak, cross-exam rule injection, SEB X-Forwarded-Host poisoning, and cross-room exam reads blocked');

    // 9. Live session & ICE servers lock down unauthenticated/non-member callers + CSRF Origin check
    const anonLiveRes = await liveSessionRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/live/session`),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(anonLiveRes.status, 401);

    const nonMemberLiveRes = await liveSessionRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/live/session`, { session: sessStudentB }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(nonMemberLiveRes.status, 403);

    const nonMemberIceRes = await iceServersRoute.GET(
      makeReq(`/api/v1/classrooms/${roomAId}/live/ice-servers`, { session: sessStudentB }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(nonMemberIceRes.status, 403);

    const csrfExamRes = await examsRoute.POST(
      makeReq(`/api/v1/classrooms/${roomAId}/exams`, {
        method: 'POST',
        session: sessTeacherA,
        headers: { origin: 'https://evil-csrf.example' },
        body: { title: 'Evil Exam', durationMinutes: 30 },
      }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(csrfExamRes.status, 403);
    pass('Live session, ICE servers, and CSRF Origin checks block unauthorized callers');

    // 10. File upload magic-byte verification & attachment CSP sandbox
    const spoofedForm = new FormData();
    spoofedForm.append('file', new File(['<script>alert(1)</script>'], 'evil.png', { type: 'image/png' }));
    const spoofedReq = new NextRequest(`https://cortex.local/api/v1/classrooms/${roomAId}/announcements/upload`, {
      method: 'POST',
      headers: { host: 'cortex.local', cookie: `cortex_session=${sessTeacherA}` },
      body: spoofedForm,
    });
    const spoofedRes = await annUploadRoute.POST(spoofedReq, { params: Promise.resolve({ id: roomAId }) });
    assert.strictEqual(spoofedRes.status, 415);

    const htmlTextForm = new FormData();
    htmlTextForm.append('file', new File(['<!doctype html><script>x()</script>'], 'notes.txt', { type: 'text/plain' }));
    const htmlTextReq = new NextRequest(`https://cortex.local/api/v1/classrooms/${roomAId}/resources/upload`, {
      method: 'POST',
      headers: { host: 'cortex.local', cookie: `cortex_session=${sessTeacherA}` },
      body: htmlTextForm,
    });
    const htmlTextRes = await resUploadRoute.POST(htmlTextReq, { params: Promise.resolve({ id: roomAId }) });
    assert.strictEqual(htmlTextRes.status, 415);

    const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const validForm = new FormData();
    validForm.append('file', new File([validPngBytes], 'diagram.png', { type: 'image/png' }));
    const validReq = new NextRequest(`https://cortex.local/api/v1/classrooms/${roomAId}/announcements/upload`, {
      method: 'POST',
      headers: { host: 'cortex.local', cookie: `cortex_session=${sessTeacherA}` },
      body: validForm,
    });
    const validUploadRes = await annUploadRoute.POST(validReq, { params: Promise.resolve({ id: roomAId }) });
    assert.strictEqual(validUploadRes.status, 201);
    const uploadJson = (await validUploadRes.json()) as any;
    const attGetRes = await annAttachmentRoute.GET(
      makeReq(uploadJson.attachment.url, { session: sessStudentA }),
      { params: Promise.resolve({ id: roomAId }) }
    );
    assert.strictEqual(attGetRes.status, 200);
    assert.ok((attGetRes.headers.get('content-security-policy') || '').includes('sandbox'));
    assert.strictEqual(attGetRes.headers.get('x-content-type-options'), 'nosniff');
    pass('Magic-byte validation blocks spoofed PNG/HTML uploads & attachment responses enforce sandbox CSP');

    // 11. Durable Object DoS & spoofing defenses
    const doState = new MockDOState();
    const doRoom = new ClassroomRoomDO(doState as any, {} as any);

    const badPost = await doRoom.fetch(
      new Request('https://do.local/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-cortex-internal-auth': 'forged.invalid' },
        body: JSON.stringify({ type: 'broadcast', eventType: 'grade.updated' }),
      })
    );
    assert.strictEqual(badPost.status, 401);

    const connectDo = async (uid: string, name: string, role: 'teacher' | 'student') => {
      const tok = ClassroomAuth.createInternalAuthToken({
        userId: uid,
        displayName: name,
        email: `${uid}@cortex.edu`,
        classroomId: roomAId,
        role,
      });
      await doRoom.fetch(
        new Request(`https://do.local/ws/${roomAId}`, {
          headers: { Upgrade: 'websocket', 'x-cortex-internal-auth': tok },
        })
      );
      return doState.sockets[doState.sockets.length - 1];
    };

    const tWs = await connectDo(teacherAId, 'Prof Alice', 'teacher');
    const sWs = await connectDo(studentAId, 'Student A', 'student');
    tWs.sent = [];
    sWs.sent = [];

    // Spoof unknown Live Class & Platform message types must NOT broadcast to teacher
    await doRoom.webSocketMessage(
      sWs,
      JSON.stringify({ version: '1.0', type: 'PARTICIPANT_LEFT', sessionId: roomAId, payload: { participantId: teacherAId } })
    );
    await doRoom.webSocketMessage(
      sWs,
      JSON.stringify({ type: 'grade.updated', classroomId: roomAId, payload: { score: 100 } })
    );
    assert.strictEqual(tWs.sent.length, 0);
    assert.strictEqual(sWs.sent.length, 2);

    // Student cannot mutate teacher shared Y.Doc via CRDT
    const evilDoc = new Y.Doc();
    evilDoc.getText('monaco').insert(0, 'HACKED');
    const evilUpdate = uint8ArrayToBase64(Y.encodeStateAsUpdate(evilDoc));
    await doRoom.webSocketMessage(
      sWs,
      JSON.stringify({ type: 'doc_update', roomId: roomAId, documentId: 'main.ts', payload: { update: evilUpdate } })
    );
    assert.strictEqual(doRoom.getYDoc('main.ts').getText('monaco').toString(), '');

    // Bounding > 64 Y.Docs and > 50 whiteboard pages and > 1000 processedEventIds
    for (let i = 0; i < 80; i++) {
      doRoom.getYDoc(`student:${studentAId}:file_${i}.ts`);
    }
    assert.ok((doRoom as any).yDocs.size <= 64);

    const manyPages = Array.from({ length: 75 }, (_, i) => ({
      id: `p_${i}`,
      title: `Page ${i}`,
      elements: Array.from({ length: 10 }, (__el, j) => ({ id: `e_${i}_${j}` })),
    }));
    await doRoom.webSocketMessage(
      tWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: roomAId,
        payload: { eventName: 'WHITEBOARD_PAGE_SYNC', data: { pages: manyPages } },
      })
    );
    assert.ok((doRoom as any).whiteboardPages.length <= 50);

    for (let i = 0; i < 1200; i++) {
      (doRoom as any).recordAndStoreEvent({
        id: `evt_spam_${i}`,
        classroomId: roomAId,
        sequence: i + 1,
        type: 'chat.message',
        actorId: studentAId,
        actorName: 'Student A',
        timestamp: Date.now(),
        payload: {},
      });
    }
    assert.ok((doRoom as any).eventLog.length <= 500);
    assert.ok((doRoom as any).processedEventIds.size <= 1000);
    pass('Durable Object blocks spoof relays, student Y.Doc overwrites, forged internal POST, and memory OOM growth');

    // 12. Node WebSocket fallback server auth, cross-room isolation, and doc ACL enforcement
    const { ensureNodeWsServer, getNodeWsPort } = await import('../src/lib/classroom/node-ws-server');
    const { WebSocket: WsClient } = await import('ws');
    await ensureNodeWsServer(0);
    const httpSrv = (globalThis as any).__cortex_node_http_server;
    const addr = httpSrv?.address?.();
    const wsPort = (typeof addr === 'object' && addr?.port ? addr.port : getNodeWsPort()) || 3002;

    const connectRawWs = (urlPath: string) =>
      new Promise<{ ws: any; messages: any[]; waitForMsg: (pred: (m: any) => boolean, ms?: number) => Promise<any> }>((resolve, reject) => {
        const ws = new WsClient(`ws://127.0.0.1:${wsPort}${urlPath}`);
        const messages: any[] = [];
        ws.on('message', (buf: any) => {
          try { messages.push(JSON.parse(buf.toString('utf8'))); } catch {}
        });
        ws.on('open', () => {
          const waitForMsg = (pred: (m: any) => boolean, ms = 3000) =>
            new Promise<any>((res, rej) => {
              const existing = messages.find(pred);
              if (existing) return res(existing);
              const timer = setTimeout(() => {
                ws.off('message', onMsg);
                rej(new Error(`Timed out waiting for WS frame. Seen: ${JSON.stringify(messages)}`));
              }, ms);
              const onMsg = () => {
                const found = messages.find(pred);
                if (found) {
                  clearTimeout(timer);
                  ws.off('message', onMsg);
                  res(found);
                }
              };
              ws.on('message', onMsg);
            });
          resolve({ ws, messages, waitForMsg });
        });
        ws.on('error', reject);
      });

    const unauthedConn = await connectRawWs(`/api/v1/classrooms/${roomAId}/ws`);
    try {
      await unauthedConn.waitForMsg((m) => m.type === 'SERVER_HELLO');
      unauthedConn.ws.send(JSON.stringify({ type: 'resync_request', classroomId: roomAId, sequence: 0 }));
      const err1 = await unauthedConn.waitForMsg((m) => m.type === 'PROTOCOL_ERROR' && m.payload?.code === 'NOT_JOINED');
      assert.ok(err1);
    } finally {
      unauthedConn.ws.close();
    }

    const studConn = await connectRawWs(`/api/v1/classrooms/${roomAId}/ws`);
    try {
      await studConn.waitForMsg((m) => m.type === 'SERVER_HELLO');
      studConn.ws.send(JSON.stringify({
        version: '1.0',
        type: 'JOIN_CLASSROOM',
        sessionId: roomAId,
        timestamp: Date.now(),
        payload: { participantName: 'Student A', joinToken: liveTokStudentA },
      }));
      await studConn.waitForMsg((m) => m.type === 'JOIN_ACCEPTED');

      // Cross-classroom resync attempt
      studConn.ws.send(JSON.stringify({ type: 'resync_request', classroomId: roomBId, sequence: 0 }));
      const crossErr = await studConn.waitForMsg((m) => m.type === 'PROTOCOL_ERROR' && m.payload?.code === 'CROSS_CLASSROOM_FORBIDDEN');
      assert.ok(crossErr);

      // Student modifying shared class doc via Node WS
      studConn.ws.send(JSON.stringify({ type: 'doc_update', roomId: roomAId, documentId: 'main.ts', payload: { update: evilUpdate } }));
      const docErr = await studConn.waitForMsg((m) => m.type === 'PROTOCOL_ERROR' && m.payload?.code === 'FORBIDDEN_DOC_WRITE');
      assert.ok(docErr);

      // Unsupported spoofed message type
      studConn.ws.send(JSON.stringify({ type: 'grade.updated', roomId: roomAId, payload: { score: 100 } }));
      const typeErr = await studConn.waitForMsg((m) => m.type === 'PROTOCOL_ERROR' && m.payload?.code === 'UNSUPPORTED_MESSAGE_TYPE');
      assert.ok(typeErr);
    } finally {
      studConn.ws.close();
    }

    // Suspended student attempting JOIN_CLASSROOM with old valid liveSessionToken must be rejected
    await db.prepare('UPDATE classroom_members SET status = ? WHERE classroom_id = ? AND user_id = ?').run('suspended', roomAId, studentAId);
    const suspConn = await connectRawWs(`/api/v1/classrooms/${roomAId}/ws`);
    try {
      await suspConn.waitForMsg((m) => m.type === 'SERVER_HELLO');
      suspConn.ws.send(JSON.stringify({
        version: '1.0',
        type: 'JOIN_CLASSROOM',
        sessionId: roomAId,
        timestamp: Date.now(),
        payload: { participantName: 'Student A', joinToken: liveTokStudentA },
      }));
      const rej = await suspConn.waitForMsg((m) => m.type === 'JOIN_REJECTED' && m.payload?.code === 'FORBIDDEN_NOT_MEMBER');
      assert.ok(rej);
    } finally {
      suspConn.ws.close();
      await db.prepare('UPDATE classroom_members SET status = ? WHERE classroom_id = ? AND user_id = ?').run('active', roomAId, studentAId);
    }
    pass('Node WS server rejects unauthenticated resync, cross-room probes, suspended tokens, shared doc writes & spoof types');

    console.log(`\nALL ${passed} CLASSROOM SECURITY REGRESSION CHECKS PASSED.`);
  } finally {
    (globalThis as any).WebSocketPair = prevPair;
    try {
      (globalThis as any).__cortex_node_ws_server?.close?.();
      (globalThis as any).__cortex_node_http_server?.close?.();
      (globalThis as any).__cortex_node_ws_server = undefined;
      (globalThis as any).__cortex_node_http_server = undefined;
      (globalThis as any).__cortex_node_ws_port = undefined;
    } catch {}
    try {
      (await (classroomDb as any).getDb())?.close?.();
    } catch {}
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  }
}

runSecurityRegressionSuite().catch((err) => {
  console.error('SECURITY REGRESSION SUITE FAILED:', err);
  process.exit(1);
});
