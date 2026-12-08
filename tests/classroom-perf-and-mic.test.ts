import assert from 'node:assert';
import * as Y from 'yjs';
import {
  stopAndReleaseMediaStream,
  buildTrackSignature,
  classifyPeerTracks,
  computeAdaptiveVideoParams,
  applyVideoSenderEncodingParams,
} from '../src/components/live-class/context/media-utils';
import { resolveStageFocus } from '../src/components/live-class/modules/meeting/stage-utils';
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
import {
  signPurposePayload,
  verifyPurposePayload,
  verifySameOriginRequest,
  validateBoundedArray,
  CLASSROOM_LIMITS,
} from '../src/lib/classroom/security';
import { rateLimiter } from '../src/lib/classroom/rate-limiter';
import {
  getAssetsBucket,
  extractStorageKeyFromUrl,
  deleteStorageObjectsByUrls,
} from '../src/lib/classroom/storage';
import { parsePaginationQuery, applyPagination } from '../src/lib/classroom/pagination';
import {
  resolveLiveMediaTransport,
  createSfuParticipantSession,
  inspectIceServerDiagnostics,
} from '../src/lib/classroom/sfu-adapter';
import { classroomDb } from '../src/lib/classroom/db';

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
  public alarmAt: number | null = null;
  async get(key: string) {
    return this.map.get(key);
  }
  async put(key: string, val: any) {
    this.map.set(key, val);
  }
  async delete(key: string) {
    this.map.delete(key);
  }
  async setAlarm(ts: number) {
    this.alarmAt = ts;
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

  // 20. Security hardening: domain-separated HMAC subkeys, key rotation, CSRF & bounded arrays
  {
    const savedEnv = { ...process.env };
    try {
      process.env.CORTEX_SESSION_SECRET = 'master-rotation-secret-v1';
      delete process.env.CORTEX_SESSION_SECRET_PREVIOUS;

      const liveToken = signPurposePayload('live_session', {
        sub: 'u_rot_1',
        exp: Date.now() + 60_000,
      });
      const verifiedLive = verifyPurposePayload('live_session', liveToken);
      assert.strictEqual(verifiedLive?.sub, 'u_rot_1');
      assert.strictEqual(
        verifyPurposePayload('team_preview', liveToken),
        null,
        'Domain-separated HMAC subkeys must reject cross-purpose token reuse'
      );

      // Rotate active signing secret while preserving previous key verification
      process.env.CORTEX_SESSION_SECRET_PREVIOUS = 'master-rotation-secret-v1';
      process.env.CORTEX_SESSION_SECRET = 'master-rotation-secret-v2';
      const verifiedDuringRotation = verifyPurposePayload('live_session', liveToken);
      assert.strictEqual(
        verifiedDuringRotation?.sub,
        'u_rot_1',
        'Previous signing key must remain accepted during rotation window'
      );

      const teamToken = signPurposePayload('team_preview', { batchId: 'batch_1', exp: Date.now() + 60_000 });
      assert.strictEqual(verifyPurposePayload('team_preview', teamToken)?.batchId, 'batch_1');
      assert.strictEqual(verifyPurposePayload('live_session', teamToken), null);

      const csrfBlocked = verifySameOriginRequest({
        headers: new Headers({ origin: 'https://evil.example', host: 'app.cortex.local' }),
      });
      assert.strictEqual(csrfBlocked.ok, false, 'Cross-origin request must be blocked');

      const csrfAllowed = verifySameOriginRequest({
        headers: new Headers({ origin: 'https://app.cortex.local', host: 'app.cortex.local' }),
      });
      assert.strictEqual(csrfAllowed.ok, true, 'Same-origin request must be allowed');

      assert.strictEqual(validateBoundedArray([1, 2], 2, 'items').valid, true);
      assert.strictEqual(validateBoundedArray([1, 2, 3], 2, 'items').valid, false);
      assert.strictEqual(validateBoundedArray('bad-shape', 2, 'items').valid, false);
      assert.ok(CLASSROOM_LIMITS.MAX_TEST_CASES > 0 && CLASSROOM_LIMITS.MAX_SELECTED_USER_IDS > 0);
      console.log('  [PASS] 20. Security subkey separation, key rotation, CSRF & array bounds verified');
    } finally {
      process.env = savedEnv;
    }
  }

  // 21. Distributed SQLite/D1 atomic rate limiter enforcement
  {
    const rlKey = `test_rl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const results = await Promise.all(
        [1, 2, 3, 4].map(() => rateLimiter.checkDistributed(rlKey, 3, 60_000))
      );
      const allowedCount = results.filter((r) => r.allowed).length;
      const deniedCount = results.filter((r) => !r.allowed).length;
      assert.strictEqual(allowedCount, 3, 'Distributed rate limiter must allow up to maxRequests');
      assert.strictEqual(deniedCount, 1, 'Distributed rate limiter must reject the 4th concurrent call');
      const denied = results.find((r) => !r.allowed)!;
      assert.ok(denied.retryAfterSec >= 1, 'Denied result must include positive retryAfterSec');
      console.log('  [PASS] 21. Distributed atomic SQLite rate limiter verified');
    } finally {
      const db = await (classroomDb as any).getDb().catch(() => null);
      if (db) {
        await db.prepare('DELETE FROM rate_limits WHERE key = ?').run(rlKey).catch(() => {});
      }
    }
  }

  // 22. R2/storage URL key extraction, path traversal defense & orphan blob cleanup
  {
    assert.strictEqual(
      extractStorageKeyFromUrl('/api/v1/classrooms/cls_cs101/resources/file?key=classrooms%2Fcs101%2Fnotes.pdf', 'CS101'),
      'classrooms/cs101/notes.pdf'
    );
    assert.strictEqual(
      extractStorageKeyFromUrl('/api/v1/classrooms/cls_cs101/resources/file?key=classrooms%2Fcs101%2F..%2Fsecret.txt', 'CS101'),
      null,
      'Path traversal keys must be rejected'
    );
    assert.strictEqual(
      extractStorageKeyFromUrl('/api/v1/classrooms/cls_cs101/resources/file?key=classrooms%2Fother%2Fhijack.pdf', 'CS101'),
      null,
      'Cross-classroom storage keys must be rejected'
    );

    const bucket = getAssetsBucket();
    const orphanKey = `classrooms/cleanup_test/orphan_${Date.now()}.txt`;
    const foreignKey = `classrooms/other_keep/keep_${Date.now()}.txt`;
    await bucket.put(orphanKey, new TextEncoder().encode('orphan'));
    await bucket.put(foreignKey, new TextEncoder().encode('foreign'));

    try {
      const deletedCount = await deleteStorageObjectsByUrls(
        [
          `/api/files?key=${encodeURIComponent(orphanKey)}`,
          `/api/files?key=${encodeURIComponent(foreignKey)}`,
          null,
        ],
        'CLEANUP_TEST'
      );
      assert.strictEqual(deletedCount, 1, 'Must delete only same-classroom storage object');
      assert.strictEqual(await bucket.get(orphanKey), null, 'Orphaned blob must be removed');
      assert.notStrictEqual(await bucket.get(foreignKey), null, 'Cross-classroom blob must remain untouched');
      console.log('  [PASS] 22. Storage key validation & orphaned R2 blob cleanup verified');
    } finally {
      await bucket.delete(orphanKey).catch(() => {});
      await bucket.delete(foreignKey).catch(() => {});
    }
  }

  // 23. Pagination helpers, atomic submission slots, team activity aggregation, audit hash chain & proctor risk scoring
  {
    const parsedPage = parsePaginationQuery(new URLSearchParams('limit=9999&offset=-5'), {
      defaultLimit: 50,
      maxLimit: 100,
    });
    assert.deepStrictEqual(parsedPage, { limit: 100, offset: 0 });
    const paged = applyPagination([10, 20, 30, 40, 50], 2, 2);
    assert.deepStrictEqual(paged.items, [30, 40]);
    assert.deepStrictEqual(paged.pagination, {
      total: 5,
      limit: 2,
      offset: 2,
      hasMore: true,
    });

    const prevDbPath = process.env.CORTEX_DB_PATH;
    process.env.CORTEX_DB_PATH = ':memory:';
    const isoDb = new (classroomDb.constructor as new () => typeof classroomDb)();
    try {
      const now = Date.now();
      await isoDb.createUser({
        id: 'iso_t1',
        name: 'Prof Iso',
        email: 'prof.iso@test.edu',
        role: 'teacher',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
      await isoDb.createUser({
        id: 'iso_s1',
        name: 'Stu Iso',
        email: 'stu.iso@test.edu',
        role: 'student',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
      await isoDb.createClassroom({
        id: 'CLS_ISO',
        name: 'Iso Systems',
        subject: 'CS',
        description: 'Isolated DB test',
        coursecode: 'CS-ISO',
        academicYear: '2026',
        section: 'A',
        teacherId: 'iso_t1',
        teacherName: 'Prof Iso',
        joincode: 'ISO123',
        joinEnabled: true,
        status: 'active',
        settings: {},
        createdAt: now,
        updatedAt: now,
      });
      await isoDb.createAssignment({
        id: 'asg_iso',
        classroomId: 'CLS_ISO',
        title: 'Atomic Lab',
        description: 'Atomic slot test',
        instructions: 'Return x',
        type: 'coding',
        language: 'python',
        starterCode: '',
        difficulty: 'Intermediate',
        attemptsAllowed: 2,
        maxMarks: 100,
        dueAt: now + 86_400_000,
        publishedAt: now,
        allowLateSubmission: false,
        latePenaltyPercent: 0,
        autoGrade: true,
        manualGrade: false,
        aiPolicy: 'disabled',
        plagiarismPolicy: 'disabled',
        status: 'published',
        createdBy: 'iso_t1',
        createdAt: now,
        updatedAt: now,
        testCases: [],
      });

      const slotResults = await Promise.all(
        [1, 2, 3].map((idx) =>
          isoDb.reserveAssignmentAttempt({
            assignmentId: 'asg_iso',
            studentId: 'iso_s1',
            attemptsAllowed: 2,
            submissionSeed: {
              id: `sub_iso_${idx}`,
              assignmentId: 'asg_iso',
              assignmentTitle: 'Atomic Lab',
              classroomId: 'CLS_ISO',
              studentId: 'iso_s1',
              studentName: 'Stu Iso',
              code: `print(${idx})`,
              language: 'python',
              status: 'running',
              submittedAt: now + idx,
              score: 0,
              maxScore: 100,
              isLate: false,
              testResults: [],
            },
          })
        )
      );
      const grantedSlots = slotResults.filter((r: any) => r.allowed);
      const deniedSlots = slotResults.filter((r: any) => !r.allowed);
      assert.strictEqual(grantedSlots.length, 2, 'Concurrent attempt slots must honor attemptsAllowed=2');
      assert.strictEqual(deniedSlots.length, 1, '3rd concurrent attempt must be denied atomically');
      assert.deepStrictEqual(
        grantedSlots.map((s: any) => s.version).sort((a: number, b: number) => a - b),
        [1, 2]
      );

      const t1 = await isoDb.createTeam({
        id: 'team_iso_1',
        classroomId: 'CLS_ISO',
        name: 'Team One',
        projectTitle: 'Compiler',
        createdBy: 'iso_t1',
      });
      await isoDb.recordProjectActivity({
        classroomId: 'CLS_ISO',
        teamId: t1.id,
        actorUserId: 'iso_s1',
        actorName: 'Stu Iso',
        eventType: 'commit_pushed',
        details: { sha: 'abc123' },
      });
      const latestMap = await isoDb.getLatestProjectActivityByTeam('CLS_ISO');
      assert.strictEqual(latestMap.size, 1);
      assert.strictEqual(latestMap.get(t1.id)?.eventType, 'commit_pushed');

      await isoDb.appendLockdownAuditEntry({
        actorId: 'iso_t1',
        actorRole: 'teacher',
        action: 'ASSIGNMENT_GRADE_OVERRIDE',
        resourceType: 'submission',
        resourceId: 'sub_iso_1',
        outcome: 'GRANTED',
        reason: 'Manual rubric verification',
      });
      await isoDb.appendLockdownAuditEntry({
        actorId: 'iso_t1',
        actorRole: 'teacher',
        action: 'CLASSROOM_MEMBER_SUSPENDED',
        resourceType: 'membership',
        resourceId: 'iso_s1',
        outcome: 'GRANTED',
        reason: 'Proctoring escalation',
      });
      const validAudit = await isoDb.verifyLockdownAuditLogIntegrity();
      assert.strictEqual(validAudit.valid, true);
      assert.strictEqual(validAudit.totalEntries, 2);

      // Mutating row 1 must break cryptographic audit chain detection
      const rawIsoDb = await (isoDb as any).getDb();
      await rawIsoDb.prepare("UPDATE lockdown_audit_log SET reason = 'tampered' WHERE sequence_num = 1").run();
      const tamperedAudit = await isoDb.verifyLockdownAuditLogIntegrity();
      assert.strictEqual(tamperedAudit.valid, false);
      assert.strictEqual(tamperedAudit.tamperedIndex, 0);

      // Exam live dashboard anomaly & stale heartbeat risk scoring
      const exam = await isoDb.createExam({
        id: 'exam_iso',
        classroomId: 'CLS_ISO',
        title: 'Midterm Iso',
        createdBy: 'iso_t1',
        status: 'published',
        durationMinutes: 60,
        securityLevel: 'standard',
      });
      await isoDb.addMember({
        id: 'mem_iso_s1',
        classroomId: 'CLS_ISO',
        userId: 'iso_s1',
        userName: 'Stu Iso',
        userEmail: 'stu.iso@test.edu',
        role: 'student',
        status: 'active',
        joinedAt: now,
        lastActiveAt: now,
        isOnline: true,
      });
      const sess = await isoDb.createExamSession({
        id: 'sess_iso_1',
        examId: exam.id,
        userId: 'iso_s1',
        status: 'in_progress',
        startedAt: now - 300_000,
        expiresAt: now + 3_300_000,
        lastHeartbeatAt: now - 180_000,
      });
      await isoDb.createExamIntegrityEvent({
        sessionId: sess.id,
        eventType: 'tab_hidden',
        details: { source: 'test' },
      });
      await isoDb.createExamIntegrityEvent({
        sessionId: sess.id,
        eventType: 'fullscreen_exit',
        details: { source: 'test' },
      });

      const dash = await isoDb.getExamLiveDashboardData('CLS_ISO', exam.id);
      assert.ok((dash.metrics.highRiskCount ?? 0) >= 1, 'Expected high-risk anomaly escalation on stale + flagged session');
      const cand = dash.candidates.find((c) => c.userId === 'iso_s1');
      assert.ok(cand?.heartbeatStale, 'Stale heartbeat (>120s) must be flagged');
      assert.ok((cand?.anomalyScore ?? 0) >= 60, 'Anomaly score must reflect integrity events + disconnect penalty');
      assert.strictEqual(cand?.riskLevel, 'high');
      console.log('  [PASS] 23. Pagination, atomic attempts, audit hash chain & proctor risk scoring verified');
    } finally {
      (isoDb as any).db?.sqlite?.close?.();
      if (prevDbPath === undefined) {
        delete process.env.CORTEX_DB_PATH;
      } else {
        process.env.CORTEX_DB_PATH = prevDbPath;
      }
    }
  }

  // 24. SFU transport adapter & TURN ICE server diagnostics
  {
    const savedEnv = { ...process.env };
    try {
      delete process.env.CORTEX_SFU_PROVIDER;
      delete process.env.CORTEX_SFU_ENDPOINT;
      const meshFallback = resolveLiveMediaTransport({ classroomId: 'CS101', activePeerCount: 14 });
      assert.strictEqual(meshFallback.recommendedTopology, 'mesh');
      assert.strictEqual(meshFallback.sfuConfigured, false);

      process.env.CORTEX_SFU_PROVIDER = 'cloudflare_calls';
      process.env.CORTEX_SFU_ENDPOINT = 'https://rtc.live.cloudflare.com';
      process.env.CORTEX_SFU_APP_ID = 'cf_app_test';
      process.env.CORTEX_SFU_APP_SECRET = 'cf_secret_test';
      process.env.CORTEX_SFU_MESH_THRESHOLD = '4';

      const smallRoom = resolveLiveMediaTransport({ classroomId: 'CS101', activePeerCount: 3 });
      assert.strictEqual(smallRoom.recommendedTopology, 'mesh');
      assert.strictEqual(smallRoom.sfuConfigured, true);

      const largeRoom = resolveLiveMediaTransport({ classroomId: 'CS101', activePeerCount: 9 });
      assert.strictEqual(largeRoom.recommendedTopology, 'sfu');
      assert.strictEqual(largeRoom.provider, 'cloudflare_calls');

      const sfuJoin = createSfuParticipantSession({
        classroomId: 'CS101',
        userId: 'usr_t1',
        userName: 'Prof Ada',
        role: 'teacher',
        activePeerCount: 9,
      });
      assert.strictEqual(sfuJoin.topology, 'sfu');
      assert.strictEqual(sfuJoin.roomName, 'cls_CS101');
      assert.ok(sfuJoin.token && sfuJoin.token.length > 10);

      const stunDiag = inspectIceServerDiagnostics({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        ttlSeconds: 3600,
        expiresAt: Date.now() + 3_600_000,
        isTurnConfigured: false,
        mode: 'stun-only',
      });
      assert.strictEqual(stunDiag.stunServerCount, 1);
      assert.strictEqual(stunDiag.turnServerCount, 0);
      assert.ok(stunDiag.warnings.length > 0);

      const turnDiag = inspectIceServerDiagnostics({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'turn:turn.example.com:3478', username: 'u', credential: 'c' },
        ],
        ttlSeconds: 3600,
        expiresAt: Date.now() + 3_600_000,
        isTurnConfigured: true,
        mode: 'stun-and-turn',
      });
      assert.strictEqual(turnDiag.turnServerCount, 1);
      assert.strictEqual(turnDiag.warnings.length, 0);
      console.log('  [PASS] 24. SFU transport threshold escalation & TURN diagnostics verified');
    } finally {
      process.env = savedEnv;
    }
  }

  // 25. Durable Object alarm() D1 persistence with zero active WebSockets
  {
    const alarmRoomId = `CLS_ALARM_${Date.now()}`;
    const storage = new MockStorage();
    const d1Operations: Array<{ sql: string; args: any[] }> = [];
    const mockD1 = {
      prepare(sql: string) {
        return {
          bind(...args: any[]) {
            return {
              async run() {
                d1Operations.push({ sql, args });
                if (sql.startsWith('UPDATE live_sessions')) {
                  return { meta: { changes: 0 } };
                }
                return { meta: { changes: 1 } };
              },
            };
          },
        };
      },
    };
    const doRoom = new ClassroomRoomDO({ storage } as any, { DB: mockD1 } as any);
    const postRes = await doRoom.fetch(
      new Request('https://do.local/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'broadcast',
          eventType: 'code.update',
          classroomId: alarmRoomId,
          actor: { id: 'usr_alarm_t1', name: 'Prof Alarm' },
          payload: { files: [{ id: 'a1', name: 'alarm.ts', language: 'typescript', content: 'export const a = 1;' }], activeFileId: 'a1' },
        }),
      })
    );
    assert.strictEqual(postRes.status, 200);
    assert.ok(typeof storage.alarmAt === 'number' && storage.alarmAt > Date.now(), 'DO must schedule alarm on dirty state');
    assert.strictEqual(await storage.get('meta:lastRoomId'), alarmRoomId);

    // Even with zero open WebSockets, alarm() must resolve lastRoomId and flush snapshot to D1
    await doRoom.alarm();
    const insertCall = d1Operations.find((op) => op.sql.includes('INSERT INTO live_sessions') && op.args.includes(alarmRoomId));
    assert.ok(insertCall, 'alarm() must flush live session snapshot to env.DB even with 0 connected sockets');
    const serializedState = insertCall!.args.find((a) => typeof a === 'string' && a.includes('recentEvents'));
    assert.ok(serializedState, 'Flushed D1 snapshot must include state_json payload');
    console.log('  [PASS] 25. Durable Object alarm() D1 snapshot recovery with zero connected sockets verified');
  }

  // 26. Multi-peer authenticated DO WebRTC signaling + Poll + Code Studio integration smoke
  {
    const e2eRoomId = `CLS_INT_${Date.now()}`;
    const storage = new MockStorage();
    const doRoom = new ClassroomRoomDO({ storage } as any, {} as any);
    const teacherToken = ClassroomAuth.createLiveSessionToken({
      userId: 't_e2e',
      userName: 'Prof E2E',
      userEmail: 't@e2e.test',
      classroomId: e2eRoomId,
      role: 'teacher',
      durationMs: 60_000,
    });
    const studentToken = ClassroomAuth.createLiveSessionToken({
      userId: 's_e2e',
      userName: 'Stu E2E',
      userEmail: 's@e2e.test',
      classroomId: e2eRoomId,
      role: 'student',
      durationMs: 60_000,
    });
    const tAuth = ClassroomAuth.verifyLiveSessionToken(tokenOr(teacherToken), { expectedClassroomId: e2eRoomId });
    const sAuth = ClassroomAuth.verifyLiveSessionToken(tokenOr(studentToken), { expectedClassroomId: e2eRoomId });
    function tokenOr(v: string) { return v; }
    assert.ok(tAuth && sAuth, 'Authenticated live session tokens must verify');

    const teacherWs = createMockWs({ userId: tAuth!.userId, displayName: tAuth!.userName, role: 'teacher', classroomId: e2eRoomId });
    const studentWs = createMockWs({ userId: sAuth!.userId, displayName: sAuth!.userName, role: 'student', classroomId: e2eRoomId });
    const bystanderWs = createMockWs({ userId: 'bystander_1', displayName: 'Bystander', role: 'student', classroomId: e2eRoomId });
    doRoom.sessions.set(teacherWs, teacherWs.deserializeAttachment());
    doRoom.sessions.set(studentWs, studentWs.deserializeAttachment());
    doRoom.sessions.set(bystanderWs, bystanderWs.deserializeAttachment());
    (doRoom as any).initialized = true;

    // Teacher sends WebRTC offer targeted specifically at s_e2e
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: e2eRoomId,
        payload: {
          eventName: 'WEBRTC_OFFER',
          data: { targetUserId: 's_e2e', sdp: { type: 'offer', sdp: 'v=0...' } },
        },
      })
    );
    // Student responds with WebRTC answer targeted at t_e2e
    await doRoom.webSocketMessage(
      studentWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: e2eRoomId,
        payload: {
          eventName: 'WEBRTC_ANSWER',
          data: { targetUserId: 't_e2e', sdp: { type: 'answer', sdp: 'v=0...' } },
        },
      })
    );
    // Teacher broadcasts live poll + Code Studio update
    await doRoom.webSocketMessage(
      teacherWs,
      JSON.stringify({
        version: '1.0',
        type: 'CLASSROOM_EVENT',
        sessionId: e2eRoomId,
        payload: {
          eventName: 'LIVE_POLL_STARTED',
          data: { id: 'poll_int_1', question: 'Ready?', options: [{ id: 'opt1', label: 'Yes', voterIds: [] }], isOpen: true },
        },
      })
    );

    const studentSignals = parseEvents(studentWs).filter((e) => e.payload?.eventName === 'WEBRTC_OFFER');
    const teacherSignals = parseEvents(teacherWs).filter((e) => e.payload?.eventName === 'WEBRTC_ANSWER');
    const bystanderSignals = parseEvents(bystanderWs).filter(
      (e) => e.payload?.eventName === 'WEBRTC_OFFER' || e.payload?.eventName === 'WEBRTC_ANSWER'
    );
    const studentPolls = parseEvents(studentWs).filter((e) => e.payload?.eventName === 'LIVE_POLL_STARTED');
    assert.strictEqual(studentSignals.length, 1, 'Student must receive targeted WebRTC offer');
    assert.strictEqual(studentSignals[0].payload.data.senderId, 't_e2e', 'DO must stamp authenticated senderId');
    assert.strictEqual(teacherSignals.length, 1, 'Teacher must receive targeted WebRTC answer');
    assert.strictEqual(bystanderSignals.length, 0, 'Unicast WebRTC signal must never leak to bystanders');
    assert.strictEqual(studentPolls.length, 1, 'Student must receive live poll broadcast');
    console.log('  [PASS] 26. Two-peer authenticated DO WebRTC signaling & Poll integration smoke verified');
  }

  // 27. Multi-Screencast Focus, Pinning & Stale Pin Resolution (stage-utils)
  {
    const makeParticipant = (id: string, name: string, role: 'teacher' | 'student', isScreenSharing = false) => ({
      id,
      name,
      email: `${id}@cortex.test`,
      role,
      isMuted: false,
      isVideoOff: false,
      isScreenSharing,
      isHandRaised: false,
      currentModule: 'meeting' as const,
      connectionStatus: 'connected' as const,
    });
    const makeMockStream = (id: string, live = true) =>
      ({
        id,
        getVideoTracks: () => [{ id: `${id}_v`, kind: 'video', readyState: live ? 'live' : 'ended', enabled: true }],
      } as any);

    const selfP = makeParticipant('t_1', 'Prof. Ada', 'teacher', true);
    const stuA = makeParticipant('s_a', 'Alice', 'student', true);
    const stuB = makeParticipant('s_b', 'Bob', 'student', true);
    const localScreen = makeMockStream('scr_self');
    const localCam = makeMockStream('cam_self');
    const remoteCams = new Map<string, any>([
      ['s_a', makeMockStream('cam_a')],
      ['s_b', makeMockStream('cam_b')],
    ]);
    const remoteScreens = new Map<string, any>([
      ['s_a', makeMockStream('scr_a')],
      ['s_b', makeMockStream('scr_b')],
    ]);

    // Default auto focus puts all 3 active screen shares in presentations
    const base = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      viewMode: 'auto',
    });
    assert.strictEqual(base.presentations.length, 3, 'All 3 simultaneous screens must be listed');
    assert.strictEqual(base.useStageLayout, true);
    assert.strictEqual(base.primary.participant.id, 't_1');
    assert.strictEqual(base.primary.isScreenShare, true);

    // PiP mode prefers remote presenter over local screen when nothing is pinned
    const pipFocus = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      preferRemoteScreenOverLocal: true,
    });
    assert.strictEqual(pipFocus.primary.participant.id, 's_a', 'PiP must prefer remote screen share when unpinned');
    assert.strictEqual(pipFocus.primary.isScreenShare, true);

    // Explicit pin on Bob's screen overrides both self share and Alice's share
    const pinBobScreen = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      pinnedTarget: { participantId: 's_b', media: 'screen' },
      viewMode: 'auto',
    });
    assert.strictEqual(pinBobScreen.primary.participant.id, 's_b');
    assert.strictEqual(pinBobScreen.primary.reason, 'pinned-screen');
    assert.strictEqual(pinBobScreen.presentations.length, 3, 'Other presenters remain switchable');

    // Pinning Alice's camera shows camera on stage despite active screens
    const pinAliceCam = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      pinnedTarget: { participantId: 's_a', media: 'camera' },
      viewMode: 'auto',
    });
    assert.strictEqual(pinAliceCam.primary.participant.id, 's_a');
    assert.strictEqual(pinAliceCam.primary.isScreenShare, false);
    assert.strictEqual(pinAliceCam.primary.reason, 'pinned-camera');

    // Explicit Grid view respects user choice instead of snapping back to stage
    const explicitGrid = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      viewMode: 'grid',
    });
    assert.strictEqual(explicitGrid.useStageLayout, false, 'Explicit grid view must stay in grid layout during presentations');

    // Ending Bob's screen share marks screen pin stale and gracefully falls back
    remoteScreens.delete('s_b');
    const afterBobStopped = resolveStageFocus({
      selfParticipant: selfP,
      remoteParticipants: [stuA, stuB],
      deviceState: { isScreenSharing: true },
      localCameraStream: localCam,
      localScreenStream: localScreen,
      remoteCameraStreams: remoteCams,
      remoteScreenStreams: remoteScreens,
      pinnedTarget: { participantId: 's_b', media: 'screen' },
      viewMode: 'auto',
    });
    assert.strictEqual(afterBobStopped.pinnedIsStale, true, 'Ended screen pin must be flagged stale');
    assert.strictEqual(afterBobStopped.primary.isScreenShare, true);
    console.log('  [PASS] 27. Multi-screencast resolution, media-specific pinning, grid mode & stale-pin cleanup verified');
  }

  // 28. ClassroomRoomDO Multi-Screen vs Single-Presenter & TEACHER_STOP_SCREEN_SHARE
  {
    const mockStorage = new MockStorage();
    const doRoom = new ClassroomRoomDO({ storage: mockStorage } as any, {});
    const roomId = 'CLS_SCR_CONFLICT';
    const tWs = createMockWs({ userId: 't_scr', displayName: 'Prof', role: 'teacher', classroomId: roomId });
    const s1Ws = createMockWs({ userId: 's_scr_1', displayName: 'Stu One', role: 'student', classroomId: roomId });
    const s2Ws = createMockWs({ userId: 's_scr_2', displayName: 'Stu Two', role: 'student', classroomId: roomId });
    const s3Ws = createMockWs({ userId: 's_scr_3', displayName: 'Stu Three', role: 'student', classroomId: roomId });
    doRoom.sessions.set(tWs, tWs.deserializeAttachment());
    doRoom.sessions.set(s1Ws, s1Ws.deserializeAttachment());
    doRoom.sessions.set(s2Ws, s2Ws.deserializeAttachment());
    doRoom.sessions.set(s3Ws, s3Ws.deserializeAttachment());
    (doRoom as any).initialized = true;

    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'PERMISSIONS_UPDATED', data: { allowStudentScreenShare: true, allowMultipleScreenShares: true } },
    }));

    // Two students share simultaneously when multi-screen is allowed
    await doRoom.webSocketMessage(s1Ws, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'SCREEN_SHARE_CHANGED', data: { isScreenSharing: true, streamId: 'st1', trackId: 'tr1' } },
    }));
    await doRoom.webSocketMessage(s2Ws, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'SCREEN_SHARE_CHANGED', data: { isScreenSharing: true, streamId: 'st2', trackId: 'tr2' } },
    }));
    let sharingPeers = doRoom.getActiveParticipants().filter((p) => p.isScreenSharing);
    assert.strictEqual(sharingPeers.length, 2, 'Both students may screencast concurrently by default');

    // Switching to single-presenter mode rejects a third student start
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'PERMISSIONS_UPDATED', data: { allowMultipleScreenShares: false } },
    }));
    const beforeErrs = parseEvents(s3Ws).length;
    await doRoom.webSocketMessage(s3Ws, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'SCREEN_SHARE_CHANGED', data: { isScreenSharing: true, streamId: 'st3', trackId: 'tr3' } },
    }));
    const errFrames = parseEvents(s3Ws).slice(beforeErrs).filter((f) => f.type === 'PROTOCOL_ERROR');
    assert.strictEqual(errFrames[0]?.payload?.code, 'SCREEN_SHARE_CONFLICT');

    // Teacher stops student 1 directly
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'TEACHER_STOP_SCREEN_SHARE', data: { targetStudentId: 's_scr_1' } },
    }));
    assert.strictEqual(doRoom.getActiveParticipants().find((p) => p.id === 's_scr_1')?.isScreenSharing, false);

    // Revoking student screen share forces remaining active student share off
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'PERMISSIONS_UPDATED', data: { allowStudentScreenShare: false } },
    }));
    sharingPeers = doRoom.getActiveParticipants().filter((p) => p.role === 'student' && p.isScreenSharing);
    assert.strictEqual(sharingPeers.length, 0, 'Disabling allowStudentScreenShare clears active student shares');
    console.log('  [PASS] 28. DO single-presenter conflict defense, TEACHER_STOP_SCREEN_SHARE & share revocation verified');
  }

  // 29. ClassroomRoomDO Collaborative Whiteboard Permissions, Versioning & Stale DB Guard
  {
    const mockStorage = new MockStorage();
    const doRoom = new ClassroomRoomDO({ storage: mockStorage } as any, {});
    const roomId = 'CLS_WB_SYNC';
    const tWs = createMockWs({ userId: 't_wb', displayName: 'Prof', role: 'teacher', classroomId: roomId });
    const sWs = createMockWs({ userId: 's_wb', displayName: 'Stu', role: 'student', classroomId: roomId });
    doRoom.sessions.set(tWs, tWs.deserializeAttachment());
    doRoom.sessions.set(sWs, sWs.deserializeAttachment());
    (doRoom as any).initialized = true;

    const initialSnap = doRoom.buildHydrationSnapshot(roomId);
    assert.strictEqual(initialSnap.whiteboard.version, 0, 'Fresh DO whiteboard starts at version 0');
    assert.strictEqual(initialSnap.permissions.allowMultipleScreenShares, true);
    assert.strictEqual(initialSnap.permissions.allowStudentWhiteboard, false);

    // Student stroke rejected while whiteboard is teacher-only
    await doRoom.webSocketMessage(sWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_STROKE_END', data: { pageIndex: 0, element: { id: 'el_bad', type: 'pen' } } },
    }));
    const stuErr = parseEvents(sWs).find((e) => e.type === 'PROTOCOL_ERROR');
    assert.strictEqual(stuErr?.payload?.code, 'FORBIDDEN_EVENT', 'Unauthorized student whiteboard stroke must fail');

    // Teacher draws on Page 2, sends page change, dedups stroke, then runs hydrateIfEmpty
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_STROKE_END', data: { pageIndex: 1, element: { id: 'el_p2_1', type: 'rect', x: 10, y: 20 } } },
    }));
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_STROKE_END', data: { pageIndex: 1, element: { id: 'el_p2_1', type: 'rect', x: 10, y: 20 } } },
    }));
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_PAGE_CHANGED', data: { pageIndex: 1 } },
    }));
    let snapAfterTeacher = doRoom.buildHydrationSnapshot(roomId);
    assert.strictEqual(snapAfterTeacher.whiteboard.pages.length, 2, 'Stroke on pageIndex 1 auto-creates Page 2');
    assert.strictEqual(snapAfterTeacher.whiteboard.pages[1].elements.length, 1, 'Duplicate stroke ID is deduplicated');
    assert.strictEqual(snapAfterTeacher.whiteboard.activePageIndex, 1);
    assert.ok(snapAfterTeacher.whiteboard.version >= 3);

    // Stale DB hydration must NOT clobber non-zero live DO whiteboard
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_PAGE_SYNC', data: { hydrateIfEmpty: true, pages: [{ id: 'stale', elements: [] }] } },
    }));
    snapAfterTeacher = doRoom.buildHydrationSnapshot(roomId);
    assert.strictEqual(snapAfterTeacher.whiteboard.pages.length, 2, 'hydrateIfEmpty must not overwrite live whiteboard');

    // Unlocking allowStudentWhiteboard allows collaborative student strokes
    await doRoom.webSocketMessage(tWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'PERMISSIONS_UPDATED', data: { allowStudentWhiteboard: true } },
    }));
    await doRoom.webSocketMessage(sWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: { eventName: 'WHITEBOARD_STROKE_END', data: { pageIndex: 1, element: { id: 'el_stu_ok', type: 'pen' } } },
    }));
    await doRoom.webSocketMessage(sWs, JSON.stringify({
      version: '1.0',
      type: 'CLASSROOM_EVENT',
      sessionId: roomId,
      payload: {
        eventName: 'WHITEBOARD_ELEMENT_DELTA',
        data: {
          pageIndex: 1,
          action: 'BATCH_UPDATE',
          updates: [{ elementId: 'el_stu_ok', patch: { color: '#FF9100' } }],
        },
      },
    }));
    snapAfterTeacher = doRoom.buildHydrationSnapshot(roomId);
    assert.strictEqual(snapAfterTeacher.whiteboard.pages[1].elements.length, 2, 'Collaborative student stroke persisted once enabled');
    assert.strictEqual(snapAfterTeacher.whiteboard.pages[1].elements[1].color, '#FF9100', 'BATCH_UPDATE patch applied in DO');
    console.log('  [PASS] 29. DO collaborative whiteboard permission gate, versioning, dedup & stale-DB guard verified');
  }

  console.log('\nAll Classroom Performance, Sync, Broadcast & Feature tests PASSED (29/29).');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
