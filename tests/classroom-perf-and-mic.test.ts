import assert from 'node:assert';
import * as Y from 'yjs';
import {
  stopAndReleaseMediaStream,
  buildTrackSignature,
  classifyPeerTracks,
  computeAdaptiveVideoParams,
  applyVideoSenderEncodingParams,
} from '../src/components/live-class/context/media-utils';
import {
  createLeadingTrailingThrottle,
  applyTeacherCodeUpdateFiles,
} from '../src/lib/classroom/sync-throttle';
import { ClassroomRoomDO } from '../src/lib/classroom/durable-object';
import { CollaborationClient } from '../src/lib/classroom/collab-sync';
import { uint8ArrayToBase64 } from '../src/lib/classroom/protocol';
import { createStrokePointBatcher } from '../src/lib/classroom/whiteboard-sync';
import { buildLectureBundleZip } from '../src/lib/classroom/lectureExport';
import { evaluateAssignmentCodeWithSandbox } from '../src/components/live-class/modules/assignments/assignmentEvaluator';
import { getAuthoritativeIceServers } from '../src/lib/classroom/ice-servers';
import { copyTextSafely } from '../src/lib/classroom/clipboard';
import { escapeCsvCell, buildCsvContent } from '../src/lib/classroom/csv';
import { sanitizeAnnouncementAttachments } from '../src/lib/classroom/announcements';
import { ClassroomAuth } from '../src/lib/classroom/auth';
import { sanitizeExamForStudent } from '../src/lib/classroom/exam-sanitizer';
import { computeActiveExamRoute } from '../src/lib/classroom/exam-branching';
import {
  hashQuitPassword,
  buildSebConfigDictionary,
  serializeSebConfigPlist,
  parseSebPlistXml,
  createSebLaunchToken,
  verifyAndConsumeSebLaunchToken,
} from '../src/lib/classroom/seb-security';
import { realtimeCoordinator } from '../src/lib/classroom/realtime';

function createMockTrack(id: string, kind: 'audio' | 'video', readyState: 'live' | 'ended' = 'live') {
  let stopCalls = 0;
  const track: any = {
    id,
    kind,
    readyState,
    enabled: true,
    onended: () => {},
    stop() {
      stopCalls++;
      track.readyState = 'ended';
    },
    getStopCalls() {
      return stopCalls;
    },
  };
  return track;
}

class MockStorage {
  private map = new Map<string, any>();
  async get(key: string) {
    return this.map.get(key);
  }
  async put(key: string, val: any) {
    this.map.set(key, val);
  }
  async delete(key: string) {
    this.map.delete(key);
  }
}

function createMockWs(auth: { userId: string; displayName: string; role: 'teacher' | 'student'; classroomId: string }) {
  let attachment: any = {
    auth,
    participantId: auth.userId,
    name: auth.displayName,
    role: auth.role,
    authenticated: true,
    lastActive: Date.now(),
    eventRateCount: 0,
    eventRateWindowStart: Date.now(),
  };
  const sentMessages: string[] = [];
  const ws: any = {
    readyState: 1,
    sentMessages,
    send(msg: string) {
      sentMessages.push(msg);
    },
    close() {
      ws.readyState = 3;
    },
    serializeAttachment(meta: any) {
      attachment = meta;
    },
    deserializeAttachment() {
      return attachment;
    },
  };
  return ws;
}

function parseEvents(ws: any): any[] {
  return ws.sentMessages.map((raw: string) => JSON.parse(raw));
}

async function runTests() {
  console.log('Running Classroom Perf, Broadcast, Observation & Mic Hardware Tests...');

  // 1. Mic / Media Stream Hardware Release
  {
    const micTrack = createMockTrack('mic_1', 'audio', 'live');
    const camTrack = createMockTrack('cam_1', 'video', 'live');
    const mockStream: any = {
      id: 'stream_1',
      getTracks: () => [micTrack, camTrack],
    };
    stopAndReleaseMediaStream(mockStream);
    assert.strictEqual(micTrack.enabled, false, 'Mic track must be disabled on release');
    assert.strictEqual(micTrack.readyState, 'ended', 'Mic track must transition to ended on release');
    assert.strictEqual(micTrack.getStopCalls(), 1, 'Mic track stop() must be called once');
    assert.strictEqual(micTrack.onended, null, 'Mic track onended listener must be cleared');
    assert.strictEqual(camTrack.readyState, 'ended', 'Cam track must transition to ended on release');
    stopAndReleaseMediaStream(null);
    stopAndReleaseMediaStream(undefined);
    console.log('  [PASS] 1. Hardware media stream release clears listeners & stops all tracks');
  }

  // 2. Peer Track Classification & Zero Stream Thrash Across Mute/Unmute + Screen Share Stop
  {
    const audioTrack = createMockTrack('aud_p1', 'audio', 'live');
    const camTrack = createMockTrack('cam_p1', 'video', 'live');
    const screenTrack = createMockTrack('scr_p1', 'video', 'live');

    const knownTracks = new Set<string>();
    const knownStreams = new Set<string>();
    const entries = [
      { track: audioTrack, streamId: 'cam_stream' },
      { track: camTrack, streamId: 'cam_stream' },
      { track: screenTrack, streamId: 'scr_stream' },
    ];

    const resOn = classifyPeerTracks(
      entries,
      { isScreenSharing: true, streamId: 'scr_stream', trackId: 'scr_p1' },
      knownTracks,
      knownStreams
    );
    assert.strictEqual(resOn.regularTracks.length, 2, 'Camera and audio stay in regularTracks while screen sharing');
    assert.strictEqual(resOn.screenTracks.length, 1, 'Screen video stays isolated in screenTracks');
    assert.strictEqual(resOn.screenTracks[0].id, 'scr_p1');

    // Identical track signature check (for mute/unmute stability)
    const sigBefore = buildTrackSignature(resOn.regularTracks);
    const sigPermuted = buildTrackSignature([camTrack, audioTrack]);
    assert.strictEqual(sigBefore, sigPermuted, 'Track signature is deterministic so mute/unmute will not recreate MediaStream');

    // Screen share stopped before remote track.onended fires (still live/muted via replaceTrack(null))
    const resOff = classifyPeerTracks(
      entries,
      { isScreenSharing: false, streamId: 'scr_stream', trackId: 'scr_p1' },
      knownTracks,
      knownStreams
    );
    assert.strictEqual(resOff.screenTracks.length, 0, 'Screen tracks empty after stop');
    assert.strictEqual(resOff.regularTracks.length, 2, 'Muted/stopped screen track MUST NOT leak into regular camera tracks');
    assert.ok(!resOff.regularTracks.some((t: any) => t.id === 'scr_p1'));
    assert.strictEqual(buildTrackSignature(resOff.regularTracks), sigBefore, 'Stopping screen share preserves camera+audio signature untouched');
    console.log('  [PASS] 2. Screen-share classification & mute signature stability prevent video freezes & track leaks');
  }

  // 3. Adaptive Bitrate Rules Protect Screen Share & Small Rooms
  {
    const scrParams = computeAdaptiveVideoParams({
      isScreenShare: true,
      peerCount: 10,
      isInstructor: false,
      isActiveSpeakerOrSelf: false,
      hasActiveSpeaker: false,
    });
    assert.strictEqual(scrParams.scaleResolutionDownBy, 1.0, 'Screen share never downscaled');
    assert.ok(scrParams.maxBitrate >= 4_500_000, 'Screen share keeps crisp 4.5+ Mbps bitrate');
    assert.strictEqual(scrParams.maxFramerate, 60, 'Screen share targets 60fps smoothness');
    assert.strictEqual(scrParams.degradationPreference, 'maintain-resolution');

    const smallRoomIdle = computeAdaptiveVideoParams({
      isScreenShare: false,
      peerCount: 2,
      isInstructor: false,
      isActiveSpeakerOrSelf: false,
      hasActiveSpeaker: false,
    });
    assert.strictEqual(smallRoomIdle.scaleResolutionDownBy, 1.0, 'Small 1-on-1 room never downscaled when idle');
    assert.ok(smallRoomIdle.maxBitrate >= 2_500_000, 'Small room camera upgrades to 2.5 Mbps');

    const midRoomNonSpeaker = computeAdaptiveVideoParams({
      isScreenShare: false,
      peerCount: 6,
      isInstructor: false,
      isActiveSpeakerOrSelf: false,
      hasActiveSpeaker: true,
    });
    assert.strictEqual(midRoomNonSpeaker.scaleResolutionDownBy, 1.0, 'Medium 6-peer call preserves native camera resolution');

    const largeIdle = computeAdaptiveVideoParams({
      isScreenShare: false,
      peerCount: 8,
      isInstructor: false,
      isActiveSpeakerOrSelf: false,
      hasActiveSpeaker: false,
    });
    assert.strictEqual(largeIdle.scaleResolutionDownBy, 1.0, 'Null-speaker silence does not crush camera quality');

    let setParamCount = 0;
    const mockParams: any = { encodings: [{}] };
    const mockSender: any = {
      getParameters: () => mockParams,
      setParameters: async (p: any) => {
        setParamCount++;
        Object.assign(mockParams, p);
      },
    };
    applyVideoSenderEncodingParams(mockSender, scrParams);
    applyVideoSenderEncodingParams(mockSender, scrParams);
    assert.strictEqual(setParamCount, 1, 'Redundant setParameters skipped when params already match');
    console.log('  [PASS] 3. Adaptive video bitrates protect screen share, small calls & skip redundant setParameters');
  }

  // 4. Leading+Trailing Sync Throttle & Teacher File Upsert
  {
    const emissions: number[] = [];
    const ctrl = createLeadingTrailingThrottle<number>((v) => emissions.push(v), 40);
    ctrl.schedule(1); // leading edge fires immediately
    assert.deepStrictEqual(emissions, [1], 'First keystroke must sync immediately on leading edge (0ms)');
    ctrl.schedule(2);
    ctrl.schedule(3);
    ctrl.schedule(4);
    assert.deepStrictEqual(emissions, [1], 'Burst within window is coalesced');
    await new Promise((r) => setTimeout(r, 65));
    assert.deepStrictEqual(emissions, [1, 4], 'Final state in burst must arrive on trailing edge without starvation');
    ctrl.schedule(5);
    ctrl.flush();
    assert.deepStrictEqual(emissions, [1, 4, 5], 'flush() must emit pending state synchronously');
    ctrl.cancel();

    const initial = [{ id: 'f1', name: 'main.ts', language: 'typescript', content: 'old' }];
    const updated = applyTeacherCodeUpdateFiles(initial, {
      fileId: 'f2',
      fileName: 'utils.py',
      language: 'python',
      content: 'print(1)',
    });
    assert.strictEqual(updated.length, 2, 'New teacher files must be upserted on student side');
    assert.strictEqual(updated[1].name, 'utils.py');
    console.log('  [PASS] 4. Leading+trailing sync throttle (0ms leading + trailing) & file upsert verified');
  }

  // 5. Durable Object ClassroomRoomDO Code Broadcast & Student Observation
  {
    const storage = new MockStorage();
    const doRoom = new ClassroomRoomDO(storage as any, {} as any);
    const classroomId = 'SYNC-TEST-101';

    const teacherWs = createMockWs({ userId: 'usr_t1', displayName: 'Prof Ada', role: 'teacher', classroomId });
    const studentWs = createMockWs({ userId: 'usr_s1', displayName: 'Student Bob', role: 'student', classroomId });
    const bystanderWs = createMockWs({ userId: 'usr_s2', displayName: 'Student Eve', role: 'student', classroomId });

    doRoom.sessions.set(teacherWs, teacherWs.deserializeAttachment());
    doRoom.sessions.set(studentWs, studentWs.deserializeAttachment());
    doRoom.sessions.set(bystanderWs, bystanderWs.deserializeAttachment());

    // Start broadcast -> BROADCAST_STATE_CHANGED
    const starterFiles = [{ id: 'main.ts', name: 'main.ts', language: 'typescript', content: 'let x = 1;' }];
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'TEACHER_START_BROADCAST',
          data: { files: starterFiles, activeFileId: 'main.ts' },
        },
      })
    );

    const sEvents1 = parseEvents(studentWs).filter((e) => e.payload?.eventName === 'BROADCAST_STATE_CHANGED');
    assert.strictEqual(sEvents1.length, 1, 'Student receives normalized BROADCAST_STATE_CHANGED on start');
    assert.strictEqual(sEvents1[0].payload.data.state, 'broadcasting');
    assert.strictEqual(sEvents1[0].payload.data.files.length, 1);

    // Code update -> TEACHER_CODE_UPDATE
    studentWs.sentMessages.length = 0;
    teacherWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'TEACHER_CODE_BROADCAST',
          data: {
            fileId: 'main.ts',
            language: 'typescript',
            content: 'let x = 42;',
            files: [{ id: 'main.ts', name: 'main.ts', language: 'typescript', content: 'let x = 42;' }],
            activeFileId: 'main.ts',
          },
        },
      })
    );
    const codeUpdates = parseEvents(studentWs).filter((e) => e.payload?.eventName === 'TEACHER_CODE_UPDATE');
    assert.strictEqual(codeUpdates.length, 1, 'Student receives normalized TEACHER_CODE_UPDATE from DO');
    assert.strictEqual(codeUpdates[0].payload.data.content, 'let x = 42;');
    assert.strictEqual(teacherWs.sentMessages.length, 0, 'Sender does not echo own code update');

    // Delta single-file TEACHER_CODE_BROADCAST (without resending files[]) still updates DO state for late joiners
    studentWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'TEACHER_CODE_BROADCAST',
          data: {
            fileId: 'main.ts',
            fileName: 'main.ts',
            language: 'typescript',
            content: 'let x = 99;',
            activeFileId: 'main.ts',
          },
        },
      })
    );
    const deltaUpdate = parseEvents(studentWs).find((e) => e.payload?.eventName === 'TEACHER_CODE_UPDATE');
    assert.strictEqual(deltaUpdate?.payload?.data?.content, 'let x = 99;');

    // GET_BROADCAST_STATE for late polling client
    bystanderWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      bystanderWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: { eventName: 'GET_BROADCAST_STATE', data: {} },
      })
    );
    const bcastStateReply = parseEvents(bystanderWs).find((e) => e.payload?.eventName === 'BROADCAST_STATE_CHANGED');
    assert.ok(bcastStateReply, 'GET_BROADCAST_STATE must reply with BROADCAST_STATE_CHANGED');
    assert.strictEqual(bcastStateReply.payload.data.state, 'broadcasting');
    assert.strictEqual(bcastStateReply.payload.data.files[0].content, 'let x = 99;', 'Delta broadcast must patch stored files for late joiners');

    // Observe student subscribe -> REQUEST_STUDENT_WORKSPACE + OBSERVE_STATUS_CHANGED(true), then unsubscribe -> OBSERVE_STATUS_CHANGED(false)
    studentWs.sentMessages.length = 0;
    bystanderWs.sentMessages.length = 0;
    teacherWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: { eventName: 'OBSERVE_STUDENT_SUBSCRIBE', data: { studentId: 'usr_s1' } },
      })
    );
    const pullReq = parseEvents(studentWs).find((e) => e.payload?.eventName === 'REQUEST_STUDENT_WORKSPACE');
    assert.ok(pullReq, 'Subscribing to observe student must trigger REQUEST_STUDENT_WORKSPACE pull to student');
    const obsOn = parseEvents(studentWs).find((e) => e.payload?.eventName === 'OBSERVE_STATUS_CHANGED');
    assert.strictEqual(obsOn?.payload?.data?.isObserved, true, 'Student notified that instructor began observing');

    await doRoom.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'STUDENT_WORKSPACE_UPDATE',
          data: {
            files: [{ id: 's1.py', name: 's1.py', language: 'python', content: 'print("hi")' }],
            activeFileId: 's1.py',
          },
        },
      })
    );
    const obsStream = parseEvents(teacherWs).find((e) => e.payload?.eventName === 'STUDENT_WORKSPACE_STREAM');
    assert.ok(obsStream, 'Teacher must receive STUDENT_WORKSPACE_STREAM in DO production mode');
    assert.strictEqual(obsStream.payload.data.studentId, 'usr_s1');
    assert.strictEqual(obsStream.payload.data.files[0].content, 'print("hi")');
    assert.strictEqual(bystanderWs.sentMessages.length, 0, 'Unobserved peers must never receive private student workspace');

    studentWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: { eventName: 'OBSERVE_STUDENT_UNSUBSCRIBE', data: {} },
      })
    );
    const obsOff = parseEvents(studentWs).find((e) => e.payload?.eventName === 'OBSERVE_STATUS_CHANGED');
    assert.strictEqual(obsOff?.payload?.data?.isObserved, false, 'Student notified when instructor stops observing');

    // Screen share metadata hydration + whiteboard history strip
    studentWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'SCREEN_SHARE_CHANGED',
          data: { participantId: 'usr_t1', isScreenSharing: true, streamId: 'scr_s', trackId: 'scr_t' },
        },
      })
    );
    const avList = doRoom.getParticipantAVPresenceList();
    const tMeta = avList.find((p) => p.userId === 'usr_t1');
    assert.strictEqual(tMeta?.screenStreamId, 'scr_s');
    assert.strictEqual(tMeta?.screenTrackId, 'scr_t');

    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'WHITEBOARD_PAGE_SYNC',
          data: {
            activePageIndex: 0,
            pages: [{ id: 'p1', title: 'Page 1', elements: [{ id: 'el1' }], history: [[{ id: 'old' }]], redoStack: [[]] }],
          },
        },
      })
    );
    const wbMsg = parseEvents(studentWs).find((e) => e.payload?.eventName === 'WHITEBOARD_PAGE_SYNC');
    assert.ok(wbMsg, 'Student receives WHITEBOARD_PAGE_SYNC');
    assert.strictEqual(wbMsg.payload.data.pages[0].history, undefined, 'History stack stripped from WS payload');
    assert.strictEqual(wbMsg.payload.data.pages[0].redoStack, undefined, 'Redo stack stripped from WS payload');

    console.log('  [PASS] 5. ClassroomRoomDO broadcast, observation streaming, screen metadata & whiteboard strip verified');
  }

  // 6. CollaborationClient crdt_sync Interop
  {
    const savedWindow = (globalThis as any).window;
    delete (globalThis as any).window; // avoid triggering browser WS/BroadcastChannel timers in unit test
    try {
      const client = new CollaborationClient('CRDT-ROOM', 'peer_b', 'Peer B', 'student');
      const { doc: localDoc } = client.getOrCreateDoc('doc_1');

      const remoteDoc = new Y.Doc();
      remoteDoc.getText('monaco').insert(0, 'fast crdt update');
      const encoded = uint8ArrayToBase64(Y.encodeStateAsUpdate(remoteDoc));

      (client as any).handleIncoming({
        type: 'crdt_sync',
        roomId: 'CRDT-ROOM',
        senderId: 'peer_a',
        payload: { documentId: 'doc_1', update: encoded },
        timestamp: Date.now(),
      });

      assert.strictEqual(localDoc.getText('monaco').toString(), 'fast crdt update', 'CollaborationClient must apply crdt_sync messages using payload.documentId');
      client.cleanup();
      console.log('  [PASS] 6. CollaborationClient crdt_sync convergence verified');
    } finally {
      if (savedWindow !== undefined) {
        (globalThis as any).window = savedWindow;
      }
    }
  }

  // 7. Whiteboard 60fps Stroke Point Batching
  {
    const batches: Array<Array<{ x: number; y: number }>> = [];
    const batcher = createStrokePointBatcher((pts) => batches.push(pts), 16);
    batcher.push({ x: 1, y: 2 });
    batcher.push({ x: 3, y: 4 });
    batcher.push({ x: 5, y: 6 });
    assert.strictEqual(batches.length, 0, 'Rapid stroke points should coalesce before interval');
    batcher.flush();
    assert.strictEqual(batches.length, 1, 'Flush emits all coalesced stroke points in one packet');
    assert.deepStrictEqual(batches[0], [{ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 6 }]);
    console.log('  [PASS] 7. Whiteboard 60fps stroke point batching verified');
  }

  // 8. Live Polls, Q&A Upvotes, Resource & Assignment Broadcast Forwarding in DO
  {
    const classroomId = 'CLS-POLL-QA';
    const doRoom = new ClassroomRoomDO({ storage: new MockStorage() } as any, {} as any);
    const tWs = createMockWs({ userId: 't_1', displayName: 'Prof', role: 'teacher', classroomId });
    const sWs = createMockWs({ userId: 's_1', displayName: 'Student', role: 'student', classroomId });
    (doRoom as any).sessions.set(tWs, tWs.deserializeAttachment());
    (doRoom as any).sessions.set(sWs, sWs.deserializeAttachment());
    (doRoom as any).initialized = true;

    sWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      tWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: {
          eventName: 'LIVE_POLL_STARTED',
          data: { id: 'poll_1', question: 'Ready for lab?', options: [{ id: 'o1', label: 'Yes', voterIds: [] }], isOpen: true },
        },
      })
    );
    const pollEvt = parseEvents(sWs).find((e) => e.payload?.eventName === 'LIVE_POLL_STARTED');
    assert.strictEqual(pollEvt?.payload?.data?.question, 'Ready for lab?');

    tWs.sentMessages.length = 0;
    await doRoom.webSocketMessage(
      sWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: classroomId,
        payload: { eventName: 'CHAT_UPVOTE', data: { messageId: 'chat_1', voterId: 's_1' } },
      })
    );
    const upvoteEvt = parseEvents(tWs).find((e) => e.payload?.eventName === 'CHAT_UPVOTE');
    assert.strictEqual(upvoteEvt?.payload?.data?.messageId, 'chat_1');
    console.log('  [PASS] 8. Live Polls & Q&A Upvotes signaling verified');
  }

  // 9. Lecture Bundle ZIP Export (ATTENDANCE.csv formula escaping, Polls, Code, Whiteboard)
  {
    const now = Date.now();
    const { zip } = await buildLectureBundleZip({
      session: {
        id: 'cs101',
        courseCode: 'CS101',
        title: 'Systems Lab',
        instructorName: 'Prof',
        activeModule: 'code',
        startedAt: now - 600_000,
        isRecording: false,
        permissions: {
          allowStudentMicrophone: true,
          allowStudentCamera: true,
          allowStudentScreenShare: false,
          allowStudentChat: true,
          allowStudentCodeEdit: false,
          allowStudentWhiteboard: false,
        },
      } as any,
      participants: [{ id: 't1', name: 'Prof', role: 'teacher', isMuted: false, isVideoOff: false } as any],
      codeFiles: [{ id: 'f1', name: 'main.py', path: '/main.py', content: 'print(42)', language: 'python' } as any],
      whiteboardPages: [{ id: 'page_1', objects: [{ type: 'rect', x: 10, y: 20 }] }],
      attendanceRecords: [
        { id: 's1', name: '=CMD()', email: 's1@test.edu', role: 'student', joinedAt: now - 300_000, lastSeenAt: now },
      ],
      activePoll: {
        question: 'Ready for quiz?',
        options: [
          { label: 'Yes', voterIds: ['s1', 's2'] },
          { label: 'No', voterIds: [] },
        ],
      },
    });

    const csv = await zip.file('ATTENDANCE.csv')?.async('string');
    assert.ok(csv, 'ATTENDANCE.csv must be generated');
    assert.ok(csv!.includes(`"'=CMD()"`), 'Formula injection must be neutralized with leading apostrophe');
    const notes = await zip.file('LECTURE_NOTES.md')?.async('string');
    assert.ok(notes?.includes('Ready for quiz?'), 'LECTURE_NOTES.md must include poll summary');
    assert.ok(zip.file('code/main.py'), 'code/main.py must be included');
    assert.ok(zip.file('whiteboard/whiteboard_data.json'), 'whiteboard_data.json must be included');
    console.log('  [PASS] 9. Lecture Bundle ZIP export (ATTENDANCE.csv, Polls, Code, Whiteboard) verified');
  }

  // 10. Assignment Sandbox Evaluator routing & fallback
  {
    const savedFetch = globalThis.fetch;
    try {
      (globalThis as any).fetch = async () => ({
        ok: true,
        json: async () => ({ stdout: '7\n', stderr: '', exitCode: 0, executionTimeMs: 18 }),
      });
      const res = await evaluateAssignmentCodeWithSandbox(
        {
          id: 'asg_1',
          title: 'Add Two',
          description: 'Read int and add 2',
          language: 'python',
          difficulty: 'Easy',
          points: 10,
          dueDate: 'Today',
          status: 'active',
          starterCode: '',
          testCases: [{ id: 'tc1', input: '5', expectedOutput: '7', isHidden: false }],
        } as any,
        'x = int(input())\nprint(x + 2)'
      );
      assert.strictEqual(res.passedAll, true);
      assert.strictEqual(res.results[0].passed, true);
      assert.strictEqual(res.results[0].actualOutput, '7');
      console.log('  [PASS] 10. Assignment sandbox evaluator verified');
    } finally {
      (globalThis as any).fetch = savedFetch;
    }
  }

  // 11. ICE Servers & Safe Clipboard Helper
  {
    const savedEnv = { ...process.env };
    try {
      delete process.env.CORTEX_TURN_URLS;
      delete process.env.CORTEX_TURN_SECRET;
      delete process.env.CORTEX_ICE_SERVERS_JSON;
      const stunOnly = getAuthoritativeIceServers('user_1');
      assert.strictEqual(stunOnly.mode, 'stun-only');
      assert.ok(stunOnly.iceServers.length >= 1);

      process.env.CORTEX_TURN_URLS = 'turn:turn.example.com:3478';
      process.env.CORTEX_TURN_SECRET = 'super-secret-key';
      const withTurn = getAuthoritativeIceServers('user_1');
      assert.strictEqual(withTurn.isTurnConfigured, true);
      assert.strictEqual(withTurn.mode, 'stun-and-turn');
      assert.ok(withTurn.iceServers.some((s) => Boolean(s.username && s.credential)));

      const copyResult = await copyTextSafely('test');
      assert.strictEqual(copyResult, false, 'copyTextSafely must return false safely outside browser DOM');
      console.log('  [PASS] 11. Authoritative ICE servers & copyTextSafely verified');
    } finally {
      process.env = savedEnv;
    }
  }

  // 12. Shared CSV Formula Neutralization & RFC 4180 Serialization
  {
    assert.strictEqual(escapeCsvCell('=1+1'), `"'=1+1"`);
    assert.strictEqual(escapeCsvCell('+cmd'), `"'${'+cmd'}"`);
    assert.strictEqual(escapeCsvCell('Alice "A"'), `"Alice ""A"""`);
    const csv = buildCsvContent(['Name', 'Formula'], [['Bob', '@SUM(A1)']]);
    assert.strictEqual(csv, `"Name","Formula"\n"Bob","'@SUM(A1)"`);
    console.log('  [PASS] 12. Shared CSV serialization & formula injection defense verified');
  }

  // 13. Announcement Attachment Sanitization & Internal Token Roundtrip
  {
    const sanitized = sanitizeAnnouncementAttachments([
      { type: 'link', name: 'Bad JS', url: 'javascript:alert(1)' },
      { type: 'image', name: 'Bad Data', url: 'data:text/html,<script>1</script>' },
      { type: 'pdf', name: 'Syllabus', url: '/api/v1/classrooms/c1/announcements/attachment?file=syllabus.pdf' },
      { type: 'link', name: 'Docs', url: 'https://example.com/guide' },
    ]);
    assert.strictEqual(sanitized.length, 2, 'Unsafe javascript:/data: attachment URLs must be stripped');
    assert.strictEqual(sanitized[0].name, 'Syllabus');
    assert.strictEqual(sanitized[1].url, 'https://example.com/guide');

    const tok = ClassroomAuth.createInternalAuthToken({
      id: 't_99',
      name: 'Prof Ada',
      email: 'ada@example.edu',
      role: 'teacher',
      classroomId: 'CS202',
    });
    const decoded = ClassroomAuth.verifyInternalAuthToken(tok);
    assert.strictEqual(decoded?.userId, 't_99');
    assert.strictEqual(decoded?.role, 'teacher');
    assert.strictEqual(decoded?.classroomId, 'CS202');
    console.log('  [PASS] 13. Announcement attachment sanitization & internal auth token verified');
  }

  // 14. Exam Sanitizer Secret Redaction & Deterministic Shuffling
  {
    const rawExam: any = {
      id: 'ex_sec_1',
      classroomId: 'CS101',
      title: 'Midterm',
      shuffleQuestions: true,
      shuffleOptions: true,
      sebQuitPassword: 'plaintext-password',
      sebQuitPasswordHash: 'hash-val',
      sebBrowserExamKey: 'bek-secret',
      sebConfigKey: 'cfg-secret',
      hasQuitPassword: true,
      questions: [
        {
          id: 'q1',
          questionType: 'mcq_single',
          prompt: '2+2?',
          points: 5,
          correctAnswer: 'opt_b',
          options: [
            { id: 'opt_a', text: '3', isCorrect: false },
            { id: 'opt_b', text: '4', isCorrect: true },
          ],
        },
        {
          id: 'q2',
          questionType: 'coding',
          prompt: 'Echo',
          points: 10,
          testCases: [
            { id: 'tc1', input: 'hi', expectedOutput: 'hi', isHidden: false, points: 5 },
            { id: 'tc2', input: 'secret-in', expectedOutput: 'secret-out', isHidden: true, points: 5 },
          ],
        },
      ],
    };

    const view1 = sanitizeExamForStudent(rawExam, 'student_42');
    const view2 = sanitizeExamForStudent(rawExam, 'student_42');
    assert.strictEqual((view1 as any).sebQuitPassword, undefined);
    assert.strictEqual((view1 as any).sebQuitPasswordHash, undefined);
    assert.strictEqual((view1 as any).sebBrowserExamKey, undefined);
    assert.strictEqual((view1 as any).sebConfigKey, undefined);
    assert.deepStrictEqual(
      view1.questions?.map((q) => q.id),
      view2.questions?.map((q) => q.id),
      'Deterministic shuffle must stay consistent across page reloads for the same student'
    );
    const q1View = view1.questions?.find((q) => q.id === 'q1');
    assert.strictEqual(q1View?.correctAnswer, undefined, 'correctAnswer must be redacted');
    assert.strictEqual((q1View?.options?.[0] as any).isCorrect, undefined, 'Option isCorrect must be stripped');
    const q2View = view1.questions?.find((q) => q.id === 'q2');
    const hiddenTc = q2View?.testCases?.find((tc) => tc.id === 'tc2');
    assert.strictEqual(hiddenTc?.input, '[HIDDEN TEST CASE]');
    assert.strictEqual(hiddenTc?.expectedOutput, '[HIDDEN TEST CASE]');
    console.log('  [PASS] 14. Exam sanitizer SEB secret redaction, hidden test cases & deterministic shuffle verified');
  }

  // 15. Exam Conditional Branching Route & Effective Total Marks
  {
    const exam: any = {
      id: 'ex_branch_1',
      sections: [
        { id: 'sec_a', title: 'Core', sortOrder: 0, isMandatory: true },
        { id: 'sec_b', title: 'Advanced Track', sortOrder: 1, isMandatory: false },
      ],
      questions: [
        { id: 'q_a', sectionId: 'sec_a', questionType: 'mcq_single', sortOrder: 0, points: 5 },
        { id: 'q_b', sectionId: 'sec_b', questionType: 'mcq_single', sortOrder: 1, points: 10 },
      ],
    };
    const rules: any[] = [
      {
        id: 'rule_1',
        sourceQuestionId: 'q_a',
        conditionOperator: 'selected_option',
        conditionValue: 'opt_adv',
        destinationType: 'section',
        destinationId: 'sec_b',
        defaultDestinationType: 'end',
        priority: 1,
      },
    ];

    const advRoute = computeActiveExamRoute({
      exam,
      rules,
      responses: { q_a: { selectedOptionId: 'opt_adv' } },
    });
    assert.deepStrictEqual(advRoute.activeSectionIds, ['sec_a', 'sec_b']);
    assert.deepStrictEqual(advRoute.activeQuestionIds, ['q_a', 'q_b']);
    assert.strictEqual(advRoute.effectiveTotalMarks, 15);

    const endRoute = computeActiveExamRoute({
      exam,
      rules,
      responses: { q_a: { selectedOptionId: 'opt_basic' } },
    });
    assert.deepStrictEqual(endRoute.activeSectionIds, ['sec_a']);
    assert.deepStrictEqual(endRoute.activeQuestionIds, ['q_a']);
    assert.strictEqual(endRoute.effectiveTotalMarks, 5, 'Skipped elective branch must not inflate effectiveTotalMarks');
    console.log('  [PASS] 15. Conditional exam branching route & weighted marks verified');
  }

  // 16. SEB Quit Hash, XML Plist Roundtrip & Single-Use Launch Token Replay Defense
  {
    assert.strictEqual(hashQuitPassword('  quitPass! '), hashQuitPassword('quitPass!'));
    const dict = buildSebConfigDictionary({
      startUrl: 'https://cortex.test/classroom/CS101?foo=1&bar=2',
      quitUrl: 'https://cortex.test/classroom/CS101',
      sebQuitPassword: 'quit<Pass>&1',
      browserExamKey: 'bek_hex_123',
      allowReload: false,
    });
    const xml = serializeSebConfigPlist(dict);
    const parsed = parseSebPlistXml(xml);
    assert.strictEqual(parsed.startURL, 'https://cortex.test/classroom/CS101?foo=1&bar=2');
    assert.strictEqual(parsed.allowQuit, true);
    assert.strictEqual(parsed.allowReload, false);

    const tok = createSebLaunchToken({
      userId: 'stu_1',
      assessmentId: 'ex_1',
      assessmentType: 'exam',
      classroomId: 'CS101',
      durationMinutes: 60,
    });
    const firstUse = await verifyAndConsumeSebLaunchToken(tok, {
      userId: 'stu_1',
      assessmentId: 'ex_1',
      assessmentType: 'exam',
      classroomId: 'cs101',
    });
    assert.strictEqual(firstUse.valid, true, 'First token consumption with normalized classroomId must succeed');

    const replayUse = await verifyAndConsumeSebLaunchToken(tok, {
      userId: 'stu_1',
      assessmentId: 'ex_1',
      assessmentType: 'exam',
      classroomId: 'CS101',
    });
    assert.strictEqual(replayUse.valid, false, 'Single-use SEB launch token replay must be rejected');

    const tampered = `${tok.slice(0, -4)}XXXX`;
    const tamperedUse = await verifyAndConsumeSebLaunchToken(tampered, { userId: 'stu_1' });
    assert.strictEqual(tamperedUse.valid, false, 'Tampered SEB launch token signature must be rejected');
    console.log('  [PASS] 16. SEB quit password hash, plist XML roundtrip & replay defense verified');
  }

  // 17. RealtimeCoordinator Deduplication, RBAC Enforcement & DM Privacy Filtering
  {
    const room = `TEST_RT_${Date.now()}`;
    const teacherMsgs: string[] = [];
    const stuAMsgs: string[] = [];
    const stuBMsgs: string[] = [];

    const unsubTeacher = await realtimeCoordinator.registerWsClient(room, {
      id: 'ws_t',
      userId: 'teacher_1',
      userName: 'Prof',
      role: 'teacher',
      classroomId: room,
      isAlive: true,
      lastActive: Date.now(),
      send: (raw) => teacherMsgs.push(raw),
    });
    const unsubStuA = await realtimeCoordinator.registerWsClient(room, {
      id: 'ws_a',
      userId: 'student_a',
      userName: 'Alice',
      role: 'student',
      classroomId: room,
      isAlive: true,
      lastActive: Date.now(),
      send: (raw) => stuAMsgs.push(raw),
    });
    const unsubStuB = await realtimeCoordinator.registerWsClient(room, {
      id: 'ws_b',
      userId: 'student_b',
      userName: 'Bob',
      role: 'student',
      classroomId: room,
      isAlive: true,
      lastActive: Date.now(),
      send: (raw) => stuBMsgs.push(raw),
    });

    try {
      const blocked = await realtimeCoordinator.handleIncomingClientEvent(
        room,
        { id: `evt_blk_${Date.now()}`, type: 'announcement.created', payload: { text: 'Spoof' } },
        { id: 'student_a', name: 'Alice', role: 'student' }
      );
      assert.strictEqual(blocked, null, 'Student must not emit teacher-only announcement.created event');

      const evtId = `evt_dm_${Date.now()}`;
      const sent = await realtimeCoordinator.handleIncomingClientEvent(
        room,
        {
          id: evtId,
          type: 'message.created',
          payload: {
            message: {
              id: 'msg_1',
              senderId: 'spoofed_teacher',
              senderName: 'FakeProf',
              senderRole: 'teacher',
              recipientType: 'direct',
              recipientId: 'student_a',
              text: 'Private help question',
            },
          },
        },
        { id: 'student_b', name: 'Bob', role: 'student' }
      );
      assert.ok(sent, 'Valid student message must broadcast');
      assert.strictEqual(sent!.payload.message.senderId, 'student_b', 'Actor identity must overwrite spoofed senderId');
      assert.strictEqual(sent!.payload.message.senderRole, 'student');

      const dup = await realtimeCoordinator.handleIncomingClientEvent(
        room,
        { id: evtId, type: 'message.created', payload: { message: { text: 'Replay' } } },
        { id: 'student_b', name: 'Bob', role: 'student' }
      );
      assert.strictEqual(dup, null, 'Duplicate event ID must be deduplicated');

      assert.strictEqual(teacherMsgs.length, 1, 'Instructor must receive direct message');
      assert.strictEqual(stuAMsgs.length, 1, 'Recipient student must receive direct message');
      assert.strictEqual(stuBMsgs.length, 1, 'Sender student must receive direct message');

      // Now send a DM from teacher to student_a only -> student_b must NOT receive it
      await realtimeCoordinator.broadcast(
        room,
        'message.created',
        {
          message: {
            id: 'msg_2',
            senderId: 'teacher_1',
            senderName: 'Prof',
            senderRole: 'teacher',
            recipientType: 'direct',
            recipientId: 'student_a',
            text: 'Feedback for Alice',
          },
        },
        { id: 'teacher_1', name: 'Prof' }
      );
      assert.strictEqual(stuAMsgs.length, 2, 'Target student A must receive teacher DM');
      assert.strictEqual(stuBMsgs.length, 1, 'Unrelated student B must NOT receive private DM');
      console.log('  [PASS] 17. RealtimeCoordinator RBAC, identity stamping, deduplication & DM privacy verified');
    } finally {
      await unsubTeacher();
      await unsubStuA();
      await unsubStuB();
    }
  }

  // 18. Live session & internal auth token context-binding and tamper resistance
  {
    const { ClassroomAuth } = await import('../src/lib/classroom/auth');

    const token = ClassroomAuth.createLiveSessionToken({
      userId: 'usr_alpha',
      userName: 'Alpha User',
      userEmail: 'alpha@cortex.edu',
      classroomId: 'cls_room_42',
      role: 'student',
      durationMs: 60_000,
    });

    const verifiedSame = ClassroomAuth.verifyLiveSessionToken(token, {
      expectedClassroomId: 'CLS_ROOM_42',
      expectedUserId: 'usr_alpha',
    });
    assert.ok(verifiedSame, 'Live session token should verify cleanly with matching normalized classroomId & userId');
    assert.strictEqual(verifiedSame!.classroomId, 'CLS_ROOM_42');
    assert.strictEqual(verifiedSame!.role, 'student');

    assert.strictEqual(
      ClassroomAuth.verifyLiveSessionToken(token, { expectedClassroomId: 'CLS_OTHER' }),
      null,
      'Live session token must fail when bound classroomId does not match'
    );
    assert.strictEqual(
      ClassroomAuth.verifyLiveSessionToken(token, { expectedUserId: 'usr_beta' }),
      null,
      'Live session token must fail when bound userId does not match'
    );
    assert.strictEqual(
      ClassroomAuth.verifyLiveSessionToken(`${token}tamper`),
      null,
      'Tampered live session token signature must be rejected'
    );
    assert.strictEqual(
      ClassroomAuth.verifyLiveSessionToken('malformed-token'),
      null,
      'Malformed token without separator must return null'
    );

    const internalB64 = ClassroomAuth.createInternalAuthToken({
      id: 'teacher_99',
      name: 'Prof. Ada',
      email: 'ada@cortex.edu',
      role: 'teacher',
      classroomId: 'CLS_ROOM_42',
    });
    const decodedInternal = ClassroomAuth.verifyInternalAuthToken(internalB64);
    assert.ok(decodedInternal);
    assert.strictEqual(decodedInternal!.userId, 'teacher_99');
    assert.strictEqual(decodedInternal!.role, 'teacher');
    assert.strictEqual(ClassroomAuth.verifyInternalAuthToken('not-valid-json!'), null);

    console.log('  [PASS] 18. ClassroomAuth live session token binding & tamper defense verified');
  }

  // 19. Exam grader edge cases: empty response objects, T/F {} trap, duplicate keys, tolerance & server programming score
  {
    const { gradeQuestionResponse } = await import('../src/lib/classroom/exam-grader');

    // Empty object {} must NOT award full marks when True/False expected answer is false
    const tfBlank = gradeQuestionResponse(
      {
        id: 'q_tf',
        examId: 'ex1',
        questionType: 'true_false',
        promptText: 'Is 1 > 2?',
        options: [],
        points: 4,
        negativeMarks: 1,
        numericalTolerance: 0,
        correctAnswer: { value: false },
        sortOrder: 0,
        createdAt: 1,
        updatedAt: 1,
      },
      {}
    );
    assert.strictEqual(tfBlank.earnedPoints, 0, 'Empty object {} on T/F=false must be treated as Unanswered (0 pts), never correct or negative');
    assert.strictEqual(tfBlank.isCorrect, false);

    // Blank short answer { text: '  ' } must not apply negative marks
    const shortBlank = gradeQuestionResponse(
      {
        id: 'q_sa',
        examId: 'ex1',
        questionType: 'short_answer',
        promptText: 'Capital of France',
        options: [],
        points: 5,
        negativeMarks: 2,
        numericalTolerance: 0,
        correctAnswer: { acceptedAnswers: ['Paris'] },
        sortOrder: 1,
        createdAt: 1,
        updatedAt: 1,
      },
      { text: '   ' }
    );
    assert.strictEqual(shortBlank.earnedPoints, 0);

    // Empty mcq_multiple with partialCredit:false must not penalize unanswered []
    const multiBlank = gradeQuestionResponse(
      {
        id: 'q_mm',
        examId: 'ex1',
        questionType: 'mcq_multiple',
        promptText: 'Select primes',
        options: [],
        points: 4,
        negativeMarks: 1,
        numericalTolerance: 0,
        correctAnswer: { optionIds: ['a', 'b', 'a'], partialCredit: false },
        sortOrder: 2,
        createdAt: 1,
        updatedAt: 1,
      },
      { optionIds: [] }
    );
    assert.strictEqual(multiBlank.earnedPoints, 0);

    // Duplicate keys in expected optionIds must still yield 100% credit for ['a', 'b']
    const multiFull = gradeQuestionResponse(
      {
        id: 'q_mm2',
        examId: 'ex1',
        questionType: 'mcq_multiple',
        promptText: 'Select primes',
        options: [],
        points: 4,
        negativeMarks: 1,
        numericalTolerance: 0,
        correctAnswer: { optionIds: ['a', 'b', 'a'], partialCredit: true },
        sortOrder: 3,
        createdAt: 1,
        updatedAt: 1,
      },
      { optionIds: ['a', 'b'] }
    );
    assert.strictEqual(multiFull.earnedPoints, 4);
    assert.strictEqual(multiFull.isCorrect, true);

    // Numerical tolerance & programming anti-forgery check
    const numOk = gradeQuestionResponse(
      {
        id: 'q_num',
        examId: 'ex1',
        questionType: 'numerical',
        promptText: 'Pi approx',
        options: [],
        points: 3,
        negativeMarks: 1,
        numericalTolerance: 0.02,
        correctAnswer: { value: 3.14 },
        sortOrder: 4,
        createdAt: 1,
        updatedAt: 1,
      },
      { value: '3.15' }
    );
    assert.strictEqual(numOk.earnedPoints, 3);

    const progSpoof = gradeQuestionResponse(
      {
        id: 'q_prog',
        examId: 'ex1',
        questionType: 'programming',
        promptText: 'Sort array',
        options: [],
        points: 10,
        negativeMarks: 0,
        numericalTolerance: 0,
        sortOrder: 5,
        createdAt: 1,
        updatedAt: 1,
      },
      { earnedPoints: 999, code: 'print(1)' }
    );
    assert.strictEqual(progSpoof.status, 'pending');
    assert.strictEqual(progSpoof.earnedPoints, 0);

    console.log('  [PASS] 19. Exam grader edge cases, empty-object safety & anti-forgery verified');
  }

  console.log('\nAll Classroom Performance, Sync, Broadcast & Feature tests PASSED (19/19).');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
