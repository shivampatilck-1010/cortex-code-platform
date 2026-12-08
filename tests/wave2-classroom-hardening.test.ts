import assert from 'node:assert';
import JSZip from 'jszip';
import { ClassroomRoomDO } from '../src/lib/classroom/durable-object';
import { ClassroomAuth } from '../src/lib/classroom/auth';
import {
  evaluateAssignmentCode,
  evaluateAssignmentCodeWithSandbox,
} from '../src/components/live-class/modules/assignments/assignmentEvaluator';
import { executeCode } from '../src/components/live-class/modules/codestudio/codeExecutionEngine';
import { importPresentationFromPptx } from '../src/components/live-class/modules/presentation/presentationPersistence';
import { WebSocketClient } from '../src/components/live-class/services/realtime/WebSocketClient';

class MockDOWebSocket {
  public readyState = 1;
  public sentMessages: string[] = [];
  public attachment: any = null;
  public eventListeners: Map<string, Function[]> = new Map();

  serializeAttachment(attachment: any) {
    this.attachment = JSON.parse(JSON.stringify(attachment));
  }

  deserializeAttachment() {
    return this.attachment ? JSON.parse(JSON.stringify(this.attachment)) : null;
  }

  send(data: string) {
    this.sentMessages.push(data);
  }

  close() {
    this.readyState = 3;
  }

  addEventListener(event: string, handler: Function) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(handler);
  }
}

class MockDOState {
  public acceptedSockets: Array<{ ws: MockDOWebSocket; tags: string[] }> = [];
  public storageData: Map<string, any> = new Map();

  public storage = {
    get: async (key: string) => this.storageData.get(key),
    put: async (key: string, val: any) => {
      this.storageData.set(key, val);
    },
    delete: async (key: string) => {
      this.storageData.delete(key);
    },
  };

  acceptWebSocket(ws: MockDOWebSocket, tags: string[] = []) {
    this.acceptedSockets.push({ ws, tags });
  }

  getWebSockets(tag?: string): MockDOWebSocket[] {
    if (!tag) {
      return this.acceptedSockets.map((s) => s.ws).filter((ws) => ws.readyState === 1);
    }
    return this.acceptedSockets
      .filter((s) => s.tags.includes(tag) && s.ws.readyState === 1)
      .map((s) => s.ws);
  }
}

class MockD1Database {
  public savedState: string | null = null;
  prepare(query: string) {
    const db = this;
    return {
      bind(...params: any[]) {
        return {
          async run() {
            const trimmed = query.trim();
            if (trimmed.startsWith('UPDATE') && typeof params[0] === 'string') {
              db.savedState = params[0];
              return { meta: { changes: 1 } };
            }
            if (trimmed.startsWith('INSERT') && typeof params[12] === 'string') {
              db.savedState = params[12];
              return { meta: { changes: 1, last_row_id: 1 } };
            }
            return { meta: { changes: 1 } };
          },
          async first() {
            if (query.includes('FROM live_sessions')) {
              return db.savedState ? { state_json: db.savedState } : null;
            }
            return null;
          },
          async all() {
            return { results: [] };
          },
        };
      },
    };
  }
}

async function runWave2HardeningSuite() {
  console.log('================================================================================');
  console.log('CORTEX LIVE CLASSROOM - WAVE 2 HARDENING & REGRESSION TEST SUITE');
  console.log('================================================================================\n');

  const prevPair = (globalThis as any).WebSocketPair;
  (globalThis as any).WebSocketPair = class {
    0: MockDOWebSocket;
    1: MockDOWebSocket;
    constructor() {
      this[0] = new MockDOWebSocket();
      this[1] = new MockDOWebSocket();
    }
  };

  let passedCount = 0;
  const pass = (label: string) => {
    passedCount++;
    console.log(`  [PASS] W2-${passedCount}: ${label}`);
  };

  try {
    // -----------------------------------------------------------------------
    // 1. DO Q&A Upvotes, Poll State & Hydration + Teacher-Only Event Guard
    // -----------------------------------------------------------------------
    const room = 'WAVE2-ROOM-01';
    const state = new MockDOState();
    const env = { DB: new MockD1Database() };
    (globalThis as any).env = env;
    const roomDo = new ClassroomRoomDO(state, env);

    const connectUser = async (userId: string, name: string, role: 'teacher' | 'student') => {
      const token = ClassroomAuth.createInternalAuthToken({
        userId,
        displayName: name,
        email: `${userId}@cortex.edu`,
        classroomId: room,
        role,
        authenticatedAt: Date.now(),
      });
      const req = new Request(`https://cortex.internal/ws/${room}`, {
        headers: { Upgrade: 'websocket', 'x-cortex-internal-auth': token },
      });
      await roomDo.fetch(req);
      return state.acceptedSockets[state.acceptedSockets.length - 1].ws;
    };

    const teacherWs = await connectUser('t_wave2', 'Prof. Turing', 'teacher');
    const studentWs = await connectUser('s1_wave2', 'Ada', 'student');

    teacherWs.sentMessages = [];
    studentWs.sentMessages = [];

    // Student sends question message
    const questionId = 'q_msg_1';
    await roomDo.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: {
          eventName: 'CHAT_MESSAGE',
          data: { id: questionId, text: '[QUESTION] What is amortized cost?', timestamp: Date.now() },
        },
      })
    );

    const chatFrames = teacherWs.sentMessages.map((m) => JSON.parse(m));
    const chatEvt = chatFrames.find((f) => f.payload?.eventName === 'CHAT_MESSAGE');
    const serverMsgId = chatEvt?.payload?.data?.id || chatEvt?.payload?.data?.message?.id || questionId;

    // Student upvotes question -> server stamps voterId & updates upvoterIds
    teacherWs.sentMessages = [];
    studentWs.sentMessages = [];
    await roomDo.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: {
          eventName: 'CHAT_UPVOTE',
          data: { messageId: serverMsgId, voterId: 'forged_id' },
        },
      })
    );

    const upvoteFrames = teacherWs.sentMessages.map((m) => JSON.parse(m));
    const upvoteEvt = upvoteFrames.find((f) => f.payload?.eventName === 'CHAT_UPVOTE');
    assert(upvoteEvt, 'Teacher should receive CHAT_UPVOTE broadcast');
    assert.strictEqual(upvoteEvt.payload.data.voterId, 's1_wave2', 'Server must stamp authenticated voterId');
    assert.strictEqual(upvoteEvt.payload.data.messageId, serverMsgId);

    // Teacher locks chat -> student upvote must be rejected while teacher upvote works
    await roomDo.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: {
          eventName: 'PERMISSIONS_UPDATED',
          data: { allowStudentChat: false },
          requiresTeacher: true,
        },
      })
    );

    teacherWs.sentMessages = [];
    studentWs.sentMessages = [];
    await roomDo.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: { eventName: 'CHAT_UPVOTE', data: { messageId: serverMsgId } },
      })
    );
    const studentErr = studentWs.sentMessages
      .map((m) => JSON.parse(m))
      .find((f) => f.type === 'PROTOCOL_ERROR');
    assert.strictEqual(studentErr?.payload?.code, 'FORBIDDEN_EVENT', 'Locked student CHAT_UPVOTE must return PROTOCOL_ERROR');
    assert.strictEqual(
      teacherWs.sentMessages.length,
      0,
      'Locked student CHAT_UPVOTE must not broadcast to peers'
    );

    studentWs.sentMessages = [];
    await roomDo.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: { eventName: 'CHAT_UPVOTE', data: { messageId: serverMsgId } },
      })
    );
    const teacherUpvoteEvt = studentWs.sentMessages
      .map((m) => JSON.parse(m))
      .find((f) => f.payload?.eventName === 'CHAT_UPVOTE');
    assert(teacherUpvoteEvt, 'Teacher CHAT_UPVOTE must still succeed when student chat locked');
    assert.strictEqual(teacherUpvoteEvt.payload.data.voterId, 't_wave2');
    pass('DO CHAT_UPVOTE enforces allowStudentChat governance, stamps voterId & persists upvoterIds');

    // Student cannot emit teacher-only presentation/assignment/resource/poll events
    for (const forbiddenEvt of [
      'LIVE_POLL_STARTED',
      'LIVE_POLL_CLOSED',
      'SLIDE_CHANGED',
      'LASER_MOVED',
      'PRESENTATION_STATE_SYNC',
      'ASSIGNMENT_CREATED',
      'RESOURCE_ADDED',
      'TEACHER_OUTPUT_STREAM',
    ]) {
      studentWs.sentMessages = [];
      teacherWs.sentMessages = [];
      await roomDo.webSocketMessage(
        studentWs,
        JSON.stringify({
          version: '1.0',
          type: 'CLASSROOM_EVENT',
          sessionId: room,
          payload: { eventName: forbiddenEvt, data: { slideIndex: 2 } },
        })
      );
      const errFrame = studentWs.sentMessages
        .map((m) => JSON.parse(m))
        .find((f) => f.type === 'PROTOCOL_ERROR');
      assert.strictEqual(errFrame?.payload?.code, 'FORBIDDEN_EVENT', `${forbiddenEvt} must reject students`);
      assert.strictEqual(teacherWs.sentMessages.length, 0, `${forbiddenEvt} must not reach teacher`);
    }
    pass('DO rejects student emission of Poll/Presentation/Assignment/Resource/Output teacher events');

    // Teacher starts live poll, student votes, late joiner receives activePoll + upvoterIds in hydration
    await roomDo.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: {
          eventName: 'LIVE_POLL_STARTED',
          requiresTeacher: true,
          data: {
            id: 'poll_w2',
            question: 'Time complexity of AVL lookup?',
            isOpen: true,
            createdAt: Date.now(),
            createdBy: 'Prof. Turing',
            options: [
              { id: 'opt_1', label: 'O(log n)', voterIds: [] },
              { id: 'opt_2', label: 'O(n)', voterIds: [] },
            ],
          },
        },
      })
    );

    teacherWs.sentMessages = [];
    await roomDo.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: {
          eventName: 'LIVE_POLL_VOTE',
          data: { pollId: 'poll_w2', optionId: 'opt_1', voterId: 'spoofed_student' },
        },
      })
    );
    const voteBroadcast = teacherWs.sentMessages
      .map((m) => JSON.parse(m))
      .find((f) => f.payload?.eventName === 'LIVE_POLL_VOTE');
    assert.strictEqual(voteBroadcast?.payload?.data?.voterId, 's1_wave2', 'DO must override spoofed poll voterId');

    const lateStudentWs = await connectUser('s2_wave2', 'Grace', 'student');
    await roomDo.webSocketMessage(
      lateStudentWs,
      JSON.stringify({
        version: '1.0',
        type: 'JOIN_CLASSROOM',
        sessionId: room,
        payload: { sessionId: room, participantName: 'Grace', requestedRole: 'student' },
      })
    );
    const hydrationFrame = lateStudentWs.sentMessages
      .map((m) => JSON.parse(m))
      .find((f) => f.type === 'SESSION_HYDRATION_SNAPSHOT');
    assert(hydrationFrame?.payload?.activePoll, 'Late joiner must receive activePoll in hydration snapshot');
    assert.deepStrictEqual(
      hydrationFrame.payload.activePoll.options[0].voterIds,
      ['s1_wave2'],
      'Hydration activePoll must preserve server-stamped votes'
    );
    const hydratedQuestion = (hydrationFrame.payload.chatMessages || []).find((m: any) => m.id === serverMsgId);
    assert.deepStrictEqual(hydratedQuestion?.upvoterIds, ['s1_wave2', 't_wave2']);

    await roomDo.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: room,
        payload: { eventName: 'LIVE_POLL_CLOSED', data: { pollId: 'poll_w2' }, requiresTeacher: true },
      })
    );
    const closedStudentWs = await connectUser('s3_wave2', 'Alan', 'student');
    await roomDo.webSocketMessage(
      closedStudentWs,
      JSON.stringify({
        version: '1.0',
        type: 'JOIN_CLASSROOM',
        sessionId: room,
        payload: { sessionId: room, participantName: 'Alan', requestedRole: 'student' },
      })
    );
    const closedHydration = closedStudentWs.sentMessages
      .map((m) => JSON.parse(m))
      .find((f) => f.type === 'SESSION_HYDRATION_SNAPSHOT');
    assert.strictEqual(closedHydration?.payload?.activePoll?.isOpen, false, 'Closed poll state must persist across hydration');
    pass('DO LIVE_POLL_STARTED/VOTE hydration & spoof-resistant voter stamping verified');

    // -----------------------------------------------------------------------
    // 2. Assignment TS Sanitizer & Evaluator Fixes
    // -----------------------------------------------------------------------
    const hadSelf = typeof (globalThis as any).self !== 'undefined';
    if (!hadSelf) {
      (globalThis as any).self = { postMessage() {}, onmessage: null, onerror: null };
    }
    const { sanitizeTypeScript } = await import(
      '../src/components/live-class/modules/assignments/assignmentExecution.worker'
    );
    if (!hadSelf) {
      delete (globalThis as any).self;
    }

    const rbSource = `
      interface RBNode {
        key: number;
        color: 'RED' | 'BLACK';
        left: RBNode | null;
        right: RBNode | null;
      }
      export function validateRedBlack(root: RBNode | null, flag?: boolean): { valid: boolean; blackHeight: number } {
        const msg: string = "status: active";
        if (!root) return { valid: true, blackHeight: 0 };
        const check = flag ? { valid: true, blackHeight: 2 } : { valid: false, blackHeight: -1 };
        return root.color !== 'BLACK' ? { valid: false, blackHeight: -1 } : check;
      }
    `;
    const stripped = sanitizeTypeScript(rbSource);
    const fn = new Function(`${stripped}; return validateRedBlack(null, true);`);
    assert.deepStrictEqual(fn(), { valid: true, blackHeight: 0 });
    const fnRed = new Function(`${stripped}; return validateRedBlack({ key: 5, color: 'RED', left: null, right: null }, false);`);
    assert.deepStrictEqual(fnRed(), { valid: false, blackHeight: -1 });
    pass('assignmentExecution.worker sanitizeTypeScript preserves object literals, strings & ternaries');

    // Custom non-AVL C++ and non-Hash Python teacher assignments must not trigger hardcoded lab-04 / lab-03 gates
    const customCppOutcome = await evaluateAssignmentCode(
      {
        id: 'asg_custom_cpp',
        title: 'Linear Search',
        dueTime: 'Today',
        points: 100,
        difficulty: 'Easy',
        category: 'Search',
        description: 'Custom search',
        instructions: '',
        starterLanguage: 'C++17',
        starterCode: 'int linearSearch(int arr[], int n, int target) { return -1; }',
        status: 'published',
        testCases: [{ id: 1, input: 'linearSearch', expectedOutput: '2' }],
        rubricCriteria: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      'int linearSearch(int arr[], int n, int target) { for (int i = 0; i < n; i++) if (arr[i] == target) return i; return -1; }'
    );
    assert.strictEqual(customCppOutcome.passedAll, true, 'Custom C++ assignment must not fail AVL rotateLeft check');

    // Sandbox evaluator reads execution_time & avoids stdout.includes("5") false positive on "15"
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({ status: 'success', exitCode: 0, stdout: '15\n', stderr: '', execution_time: 29 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as any;

    try {
      const strictSandboxFail = await evaluateAssignmentCodeWithSandbox(
        {
          id: 'asg_sandbox_1',
          title: 'Sum',
          dueTime: 'Today',
          points: 100,
          difficulty: 'Easy',
          category: 'Math',
          description: 'Sum',
          instructions: '',
          starterLanguage: 'C++17',
          starterCode: 'int main() { return 0; }',
          status: 'published',
          testCases: [{ id: 1, input: '5', expectedOutput: '5' }],
          rubricCriteria: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
        '#include <iostream>\nint main() { std::cout << 15; return 0; }'
      );
      assert.strictEqual(strictSandboxFail.passedAll, false, 'Stdout "15" must NOT pass expected "5"');
      assert.strictEqual(strictSandboxFail.results[0].runtimeMs, 29, 'Must read execution_time from /api/v1/execute');

      const codeStudioExec = await executeCode(
        { id: 'c1', name: 'main.cpp', language: 'cpp', content: '#include <iostream>\nint main(){ std::cout << 15; }' },
        '',
        5000
      );
      assert.strictEqual(codeStudioExec.executionTimeMs, 29, 'codeExecutionEngine must read execution_time field');
    } finally {
      globalThis.fetch = origFetch;
    }
    pass('Custom C++ evaluation, strict sandbox output matching & execution_time parsing verified');

    // -----------------------------------------------------------------------
    // 3. PPTX Paragraph Grouping (<a:p> vs <a:t>)
    // -----------------------------------------------------------------------
    const zip = new JSZip();
    zip.file(
      'ppt/slides/slide1.xml',
      `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <p:cSld><p:spTree><p:sp><p:txBody>
          <a:p><a:r><a:t>AVL </a:t></a:r><a:r><a:t>Rotations</a:t></a:r></a:p>
          <a:p><a:r><a:t>Balanced Trees Module</a:t></a:r></a:p>
          <a:p><a:r><a:t>Keep </a:t></a:r><a:r><a:t>O(log n)</a:t></a:r><a:r><a:t> height</a:t></a:r></a:p>
        </p:txBody></p:sp></p:spTree></p:cSld>
      </p:sld>`
    );
    const pptxBlob = await zip.generateAsync({ type: 'blob' });
    const pptxFile = new File([pptxBlob], 'Lecture.PPTM');
    const pptxResult = await importPresentationFromPptx(pptxFile);
    assert.strictEqual(pptxResult.success, true);
    assert.strictEqual(pptxResult.deck?.slides[0].title, 'AVL Rotations');
    assert.strictEqual(pptxResult.deck?.slides[0].subtitle, 'Balanced Trees Module');
    assert.strictEqual(pptxResult.deck?.slides[0].bullets[0], 'Keep O(log n) height');
    pass('PPTX parser joins split inline <a:t> runs by <a:p> paragraphs & strips .PPTM case-insensitively');

    // -----------------------------------------------------------------------
    // 4. WebSocketClient Queueing, 2-arg Event Wrapper & Fatal 4003 Close
    // -----------------------------------------------------------------------
    const prevBrowserWs = (globalThis as any).WebSocket;
    let lastMockBrowserWs: any = null;
    class MockBrowserWS {
      static CONNECTING = 0;
      static OPEN = 1;
      static CLOSING = 2;
      static CLOSED = 3;
      readyState = 0;
      sent: string[] = [];
      onopen: (() => void) | null = null;
      onmessage: ((e: { data: string }) => void) | null = null;
      onerror: ((e: any) => void) | null = null;
      onclose: ((e: { code: number; reason: string }) => void) | null = null;
      constructor(public url: string) {
        lastMockBrowserWs = this;
      }
      send(d: string) {
        this.sent.push(d);
      }
      close() {
        this.readyState = 3;
      }
    }
    (globalThis as any).WebSocket = MockBrowserWS;

    try {
      const client = new WebSocketClient({
        autoReconnect: true,
        maxReconnectAttempts: 3,
        connectionTimeoutMs: 5000,
      });
      const errors: any[] = [];
      client.onError((e) => errors.push(e));
      client.setUrl('wss://example.com/ws');
      client.connect();

      // Queue events while connecting
      client.emitClassroomEvent('TYPING_INDICATOR', 'active');
      client.emitClassroomEvent('SLIDE_CHANGED', { slideIndex: 3 }, true);
      assert.strictEqual(lastMockBrowserWs.sent.length, 0, 'Events queued while socket is CONNECTING');

      // Simulate OPEN + JOIN_ACCEPTED
      lastMockBrowserWs.readyState = 1;
      lastMockBrowserWs.onopen?.();
      lastMockBrowserWs.onmessage?.({
        data: JSON.stringify({
          version: '1.0',
          type: 'JOIN_ACCEPTED',
          sessionId: 'TEST',
          payload: { userId: 'u1', role: 'teacher' },
        }),
      });

      assert.strictEqual(lastMockBrowserWs.sent.length, 2, 'Queued events must flush upon JOIN_ACCEPTED');
      const e1 = JSON.parse(lastMockBrowserWs.sent[0]);
      const e2 = JSON.parse(lastMockBrowserWs.sent[1]);
      assert.strictEqual(e1.payload.data, 'active');
      assert.strictEqual(e1.payload.targetUserId, undefined);
      assert.strictEqual(Boolean(e1.payload.requiresTeacher), false);
      assert.deepStrictEqual(e2.payload.data, { slideIndex: 3 });
      assert.strictEqual(e2.payload.requiresTeacher, true);

      // Fatal 4003 close stops retries immediately without transitioning to reconnecting
      const wsBefore = lastMockBrowserWs;
      lastMockBrowserWs.onclose?.({ code: 4003, reason: 'Forbidden' });
      assert.strictEqual(client.getState(), 'disconnected', 'Close 4003 must not schedule reconnect');
      assert.strictEqual(lastMockBrowserWs, wsBefore, 'Close 4003 must not create a new WebSocket');

      // Normal unexpected close 1006 transitions to reconnecting
      const clientRetry = new WebSocketClient({
        autoReconnect: true,
        maxReconnectAttempts: 2,
        connectionTimeoutMs: 5000,
      });
      clientRetry.setUrl('wss://example.com/ws');
      clientRetry.connect();
      lastMockBrowserWs.readyState = 1;
      lastMockBrowserWs.onopen?.();
      lastMockBrowserWs.onclose?.({ code: 1006, reason: 'Network drop' });
      assert.strictEqual(clientRetry.getState(), 'reconnecting', 'Close 1006 should transition to reconnecting');
      clientRetry.disconnect();

      // WebSocket constructor throw notifies error listeners with SOCKET_CREATE_FAILED
      (globalThis as any).WebSocket = class {
        constructor() {
          throw new Error('Blocked socket');
        }
      };
      const clientFail = new WebSocketClient({ autoReconnect: false });
      const failErrors: any[] = [];
      clientFail.onError((e) => failErrors.push(e));
      clientFail.setUrl('wss://example.com/ws');
      clientFail.connect();
      assert(failErrors.some((e) => e.code === 'SOCKET_CREATE_FAILED'), 'Constructor throw must emit SOCKET_CREATE_FAILED');
      clientFail.disconnect();
      client.disconnect();
    } finally {
      (globalThis as any).WebSocket = prevBrowserWs;
    }
    pass('WebSocketClient offline queue flush, 2/3-arg emitClassroomEvent & 4003 no-retry verified');

    console.log(`\nAll Wave 2 Hardening Tests PASSED (${passedCount}/${passedCount}).`);
  } finally {
    if (prevPair === undefined) {
      delete (globalThis as any).WebSocketPair;
    } else {
      (globalThis as any).WebSocketPair = prevPair;
    }
  }
}

runWave2HardeningSuite().catch((err) => {
  console.error('[WAVE2 TEST FAILURE]', err);
  process.exit(1);
});
