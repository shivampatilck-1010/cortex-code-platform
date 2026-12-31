import { setEnv } from '../env';
import type { Env } from '../../worker';
import * as Y from 'yjs';
import {
  RealtimeMessage,
  ClassroomRealtimeEvent,
  parseRealtimeMessage,
  serializeRealtimeMessage,
  base64ToUint8Array,
  uint8ArrayToBase64,
  ParticipantAVPresence,
  SessionHydrationSnapshotPayload,
} from './protocol';
import { AuthenticatedClassroomUser, ClassroomAuth } from './auth';
import { isSafeYjsDocId } from './security';
import {
  BenchmarkRoomDoHandler,
  parseBenchmarkCollabPath,
} from '../benchmark/benchmark-do-handler';

const DO_MAX_YDOCS = 64;
const DO_MAX_YDOC_INIT_CHARS = 512 * 1024;
const DO_MAX_CRDT_BYTES = 256 * 1024;
const DO_MAX_WHITEBOARD_PAGES = 50;
const DO_MAX_WHITEBOARD_ELEMENTS_PER_PAGE = 2000;
const DO_MAX_STUDENT_WORKSPACES = 200;
const DO_MAX_STUDENT_FILES = 20;
const DO_MAX_STUDENT_FILE_CHARS = 100 * 1024;

export interface SessionAttachment {
  auth: AuthenticatedClassroomUser;
  participantId: string;
  name: string;
  role: string;
  authenticated: boolean;
  lastActive: number;
  eventRateCount: number;
  eventRateWindowStart: number;
  isMuted?: boolean;
  isVideoOff?: boolean;
  isScreenSharing?: boolean;
  screenStreamId?: string;
  screenTrackId?: string;
  isHandRaised?: boolean;
  currentModule?: string;
}

/**
 * Cloudflare Durable Object for authoritative Cortex Classroom rooms
 * Provides persistent event sequencing, duplicate-event deduplication,
 * real-time broadcast, presence management, WebSocket hibernation,
 * targeted WebRTC unicast signaling, and session hydration snapshots.
 */
const TEACHER_MODERATION_EVENTS = new Set([
  'TEACHER_MUTE_ALL',
  'TEACHER_STOP_ALL_CAMERAS',
  'TEACHER_MUTE_STUDENT',
  'TEACHER_STOP_CAMERA',
  'TEACHER_STOP_SCREEN_SHARE',
  'TEACHER_BLOCK_STUDENT_MIC',
  'TEACHER_UNBLOCK_STUDENT_MIC',
  'TEACHER_BLOCK_STUDENT_CAMERA',
  'TEACHER_UNBLOCK_STUDENT_CAMERA',
  'TEACHER_REMOVE_STUDENT',
  'TEACHER_UNBLOCK_STUDENT',
  'LOWER_ALL_HANDS',
  'TEACHER_END_SESSION',
  'TEACHER_REQUEST_CAMERA',
  'TEACHER_REQUEST_UNMUTE',
  'PERMISSIONS_UPDATED',
  'media.mute',
  'media.camera_off',
  'media.request_unmute',
  'media.request_camera',
  'media.lock_mic',
  'media.lock_camera',
  'TEACHER_START_BROADCAST',
  'TEACHER_PAUSE_BROADCAST',
  'TEACHER_RESUME_BROADCAST',
  'TEACHER_STOP_BROADCAST',
  'TEACHER_CODE_BROADCAST',
  'TEACHER_SHARE_OUTPUT',
  'TEACHER_SURFACE_BROADCAST',
  'OBSERVE_STUDENT_SUBSCRIBE',
  'OBSERVE_STUDENT_UNSUBSCRIBE',
  'ASSIGNMENT_CREATED',
  'ASSIGNMENT_UPDATED',
  'ASSIGNMENT_DELETED',
  'ASSIGNMENT_GRADED',
  'RESOURCE_ADDED',
  'RESOURCE_DELETED',
  'LIVE_POLL_STARTED',
  'LIVE_POLL_CLOSED',
  'SLIDE_CHANGED',
  'LASER_MOVED',
  'PRESENTATION_STATE_SYNC',
  'TEACHER_OUTPUT_STREAM',
]);

export class ClassroomRoomDO {
  state: DurableObjectState;
  env: Env;
  sessions: Map<WebSocket | any, SessionAttachment>;
  yDocs: Map<string, Y.Doc>;
  private currentSequence: number = 0;
  private eventLog: ClassroomRealtimeEvent[] = [];
  private processedEventIds: Set<string> = new Set();

  private initialized: boolean = false;
  private latestTeacherCode: string | null = null;
  private latestTeacherOutput: any | null = null;
  private broadcastState: 'stopped' | 'broadcasting' | 'paused' = 'stopped';
  private publishedTeacherFiles: any[] = [];
  private publishedActiveFileId: string = '';
  private publishedOutput: any = null;
  private observedSubscriptions: Map<string, string> = new Map();
  private studentWorkspaces: Map<string, { files: any[]; activeFileId: string; timestamp: number }> = new Map();
  private dirtyStorageKeys: Set<string> = new Set();
  private storageFlushTimer: any = null;

  private getStorageValueForKey(key: string): any {
    switch (key) {
      case 'currentSequence':
        return this.currentSequence;
      case 'recentEvents':
        return this.eventLog.slice(-100);
      case 'publishedTeacherFiles':
        return this.publishedTeacherFiles;
      case 'publishedActiveFileId':
        return this.publishedActiveFileId;
      case 'latestTeacherCode':
        return this.latestTeacherCode;
      case 'latestTeacherOutput':
        return this.latestTeacherOutput;
      case 'whiteboardPages':
        return this.whiteboardPages;
      case 'activeWhiteboardPageIndex':
        return this.activeWhiteboardPageIndex;
      case 'activeSlideIndex':
        return this.activeSlideIndex;
      case 'presentationDeck':
        return this.presentationDeck;
      default:
        return undefined;
    }
  }

  private lastRoomId: string = '';
  private alarmScheduledAt: number = 0;
  private benchmarkHandler: BenchmarkRoomDoHandler | null = null;

  private getBenchmarkHandler(): BenchmarkRoomDoHandler {
    if (!this.benchmarkHandler) {
      this.benchmarkHandler = new BenchmarkRoomDoHandler(this.state);
    }
    return this.benchmarkHandler;
  }

  private scheduleStorageFlush(delayMs: number = 750) {
    if (!this.state?.storage) return;
    if (
      typeof this.state.storage.setAlarm === 'function' &&
      (!this.alarmScheduledAt || Date.now() >= this.alarmScheduledAt)
    ) {
      const nextAlarmAt = Date.now() + 15_000;
      this.alarmScheduledAt = nextAlarmAt;
      try {
        Promise.resolve(this.state.storage.setAlarm(nextAlarmAt)).catch(() => {
          this.alarmScheduledAt = 0;
        });
      } catch {
        this.alarmScheduledAt = 0;
      }
    }
    if (this.storageFlushTimer) return;
    this.storageFlushTimer = setTimeout(() => {
      this.storageFlushTimer = null;
      this.flushDirtyStorage().catch(() => {});
    }, delayMs);
  }

  private queueStorageWrite(key: string) {
    this.dirtyStorageKeys.add(key);
    this.scheduleStorageFlush();
  }

  private async flushDirtyStorage(): Promise<void> {
    if (this.storageFlushTimer) {
      clearTimeout(this.storageFlushTimer);
      this.storageFlushTimer = null;
    }
    if (!this.state?.storage || this.dirtyStorageKeys.size === 0) return;
    const keys = Array.from(this.dirtyStorageKeys);
    this.dirtyStorageKeys.clear();
    await Promise.all(
      keys.map(async (k) => {
        const val = this.getStorageValueForKey(k);
        if (val !== undefined) {
          try {
            await this.state.storage.put(k, val);
          } catch {}
        }
      })
    );
  }

  private emitObserveStatusToStudent(studentId: string, targetSessionId: string) {
    let isObserved = false;
    for (const target of this.observedSubscriptions.values()) {
      if (target === studentId) {
        isObserved = true;
        break;
      }
    }
    const statusMsg = JSON.stringify({
      version: '1.0',
      messageId: 'obs-' + Date.now(),
      type: 'CLASSROOM_EVENT',
      sessionId: targetSessionId,
      timestamp: Date.now(),
      payload: {
        eventName: 'OBSERVE_STATUS_CHANGED',
        data: { studentId, isObserved },
      },
    });
    this.sendToUser(studentId, statusMsg);
  }

  private whiteboardPages: Array<{
    id: string;
    title?: string;
    background?: string;
    elements: any[];
    viewport?: { zoom: number; pan: { x: number; y: number } };
  }> = [
    {
      id: 'page_1',
      title: 'Page 1',
      background: 'plain-white',
      elements: [],
      viewport: { zoom: 1, pan: { x: 0, y: 0 } },
    },
  ];
  private activeWhiteboardPageIndex: number = 0;
  private whiteboardVersion: number = 0;
  private activeSlideIndex: number = 0;
  private isPresenting: boolean = false;
  private laserPos: { x: number; y: number } = { x: 50, y: 50 };
  private laserActive: boolean = false;
  private presentationDeck: any | null = null;
  private permissions: {
    allowStudentMicrophone: boolean;
    allowStudentCamera: boolean;
    allowStudentScreenShare: boolean;
    allowMultipleScreenShares: boolean;
    allowStudentWhiteboard: boolean;
    allowStudentChat: boolean;
    allowIndependentMode: boolean;
  } = {
    allowStudentMicrophone: true,
    allowStudentCamera: true,
    allowStudentScreenShare: false,
    allowMultipleScreenShares: true,
    allowStudentWhiteboard: false,
    allowStudentChat: true,
    allowIndependentMode: false,
  };
  private blockedUserIds: Set<string> = new Set();
  private blockedMicUserIds: Set<string> = new Set();
  private blockedCameraUserIds: Set<string> = new Set();
  private liveChatHistory: Array<{
    id: string;
    senderId: string;
    senderName: string;
    senderRole: string;
    text: string;
    timestamp: number;
    isAnnouncement?: boolean;
    upvoterIds?: string[];
  }> = [];
  private activePoll: {
    id: string;
    question: string;
    options: Array<{ id: string; label: string; voterIds: string[] }>;
    createdBy: string;
    createdAt: number;
    isOpen: boolean;
  } | null = null;
  private activeTeacherModule: string = 'meeting';

  constructor(state: DurableObjectState | any, env: Env | any) {
    this.state = state;
    this.env = env;
    this.sessions = new Map();
    this.yDocs = new Map();
  }

  private async ensureInitialized() {
    if (this.initialized) return;
    try {
      if (this.state?.storage) {
        const storedSeq = await this.state.storage.get('currentSequence');
        if (typeof storedSeq === 'number') {
          this.currentSequence = storedSeq;
        }

        const storedEvents = await this.state.storage.get('recentEvents');
        if (Array.isArray(storedEvents)) {
          this.eventLog = storedEvents;
          for (const ev of storedEvents) {
            if (ev.id) this.processedEventIds.add(ev.id);
          }
        }
        const storedCode = await this.state.storage.get('latestTeacherCode');
        if (typeof storedCode === 'string') this.latestTeacherCode = storedCode;
        const storedOutput = await this.state.storage.get('latestTeacherOutput');
        if (storedOutput !== undefined) this.latestTeacherOutput = storedOutput;
        const storedBState = await this.state.storage.get('broadcastState');
        if (typeof storedBState === 'string' && (storedBState === 'broadcasting' || storedBState === 'paused' || storedBState === 'stopped')) {
          this.broadcastState = storedBState;
        }
        const storedPubFiles = await this.state.storage.get('publishedTeacherFiles');
        if (Array.isArray(storedPubFiles)) {
          this.publishedTeacherFiles = storedPubFiles;
        }
        const storedPubFileId = await this.state.storage.get('publishedActiveFileId');
        if (typeof storedPubFileId === 'string') {
          this.publishedActiveFileId = storedPubFileId;
        }
        const storedWb = await this.state.storage.get('whiteboardPages');
        if (Array.isArray(storedWb) && storedWb.length > 0) {
          this.whiteboardPages = storedWb;
        }
        const storedWbVersion = await this.state.storage.get('whiteboardVersion');
        if (typeof storedWbVersion === 'number' && storedWbVersion >= 0) {
          this.whiteboardVersion = storedWbVersion;
        } else if (
          Array.isArray(this.whiteboardPages) &&
          (this.whiteboardPages.length > 1 || (this.whiteboardPages[0]?.elements?.length ?? 0) > 0)
        ) {
          this.whiteboardVersion = 1;
        }
        const storedWbIdx = await this.state.storage.get('activeWhiteboardPageIndex');
        if (typeof storedWbIdx === 'number') {
          this.activeWhiteboardPageIndex = storedWbIdx;
        }
        const storedSlideIdx = await this.state.storage.get('activeSlideIndex');
        if (typeof storedSlideIdx === 'number') {
          this.activeSlideIndex = storedSlideIdx;
        }
        const storedDeck = await this.state.storage.get('presentationDeck');
        if (storedDeck && typeof storedDeck === 'object') {
          this.presentationDeck = storedDeck;
        }
        const storedPerms = await this.state.storage.get('permissions');
        if (storedPerms && typeof storedPerms === 'object') {
          this.permissions = { ...this.permissions, ...storedPerms };
        }
        const storedChat = await this.state.storage.get('liveChatHistory');
        if (Array.isArray(storedChat)) {
          this.liveChatHistory = storedChat.slice(-50);
        }
        const storedPoll = await this.state.storage.get('activePoll');
        if (storedPoll && typeof storedPoll === 'object') {
          this.activePoll = storedPoll as any;
        }
        const storedBlockedUsers = await this.state.storage.get('blockedUserIds');
        if (Array.isArray(storedBlockedUsers)) {
          this.blockedUserIds = new Set(storedBlockedUsers);
        }
        const storedBlockedMics = await this.state.storage.get('blockedMicUserIds');
        if (Array.isArray(storedBlockedMics)) {
          this.blockedMicUserIds = new Set(storedBlockedMics);
        }
        const storedBlockedCams = await this.state.storage.get('blockedCameraUserIds');
        if (Array.isArray(storedBlockedCams)) {
          this.blockedCameraUserIds = new Set(storedBlockedCams);
        }
      }
    } catch (e) {
      console.warn('[ClassroomRoomDO] Failed to restore state from storage', e);
    }
    this.initialized = true;
  }

  private getNextSequence(): number {
    this.currentSequence += 1;
    this.queueStorageWrite('currentSequence');
    return this.currentSequence;
  }

  private recordAndStoreEvent(event: ClassroomRealtimeEvent) {
    this.processedEventIds.add(event.id);
    this.eventLog.push(event);
    if (this.eventLog.length > 500) {
      const evicted = this.eventLog.shift();
      if (evicted?.id) {
        this.processedEventIds.delete(evicted.id);
      }
    }
    while (this.processedEventIds.size > 1000) {
      const oldestId = this.processedEventIds.values().next().value;
      if (oldestId === undefined) break;
      this.processedEventIds.delete(oldestId);
    }
    this.queueStorageWrite('recentEvents');
  }

  getYDoc(documentId: string, initialContent?: string): Y.Doc {
    const safeDocId = isSafeYjsDocId(documentId) ? documentId : 'default';
    if (!this.yDocs.has(safeDocId)) {
      if (this.yDocs.size >= DO_MAX_YDOCS) {
        const oldestKey = this.yDocs.keys().next().value;
        if (oldestKey !== undefined) {
          this.yDocs.delete(oldestKey);
        }
      }
      const ydoc = new Y.Doc();
      if (typeof initialContent === 'string' && initialContent.length > 0) {
        ydoc.getText('monaco').insert(0, initialContent.slice(0, DO_MAX_YDOC_INIT_CHARS));
      }
      this.yDocs.set(safeDocId, ydoc);
    }
    return this.yDocs.get(safeDocId)!;
  }

  getSessionMeta(ws: any): SessionAttachment | null {
    let meta = this.sessions.get(ws);
    if (!meta) {
      try {
        if (typeof ws.deserializeAttachment === 'function') {
          meta = ws.deserializeAttachment();
          if (meta) {
            this.sessions.set(ws, meta);
          }
        }
      } catch (e) {
        console.warn('[ClassroomRoomDO] Failed to deserialize attachment', e);
      }
    }
    return meta || null;
  }

  updateSessionMeta(ws: any, meta: SessionAttachment) {
    this.sessions.set(ws, meta);
    try {
      if (typeof ws.serializeAttachment === 'function') {
        ws.serializeAttachment(meta);
      }
    } catch (e) {
      console.warn('[ClassroomRoomDO] Failed to serialize attachment', e);
    }
  }

  getActiveSockets(tag?: string): any[] {
    const sockets: any[] = [];
    const seen = new Set<any>();

    if (this.state && typeof this.state.getWebSockets === 'function') {
      try {
        const cfSockets = tag ? this.state.getWebSockets(tag) : this.state.getWebSockets();
        if (Array.isArray(cfSockets)) {
          for (const s of cfSockets) {
            if (!seen.has(s) && (s.readyState === undefined || s.readyState === 1)) {
              sockets.push(s);
              seen.add(s);
            }
          }
        }
      } catch (err) {
        console.warn('[ClassroomRoomDO] Failed to retrieve hibernated WebSockets for tag:', err);
      }
    }

    if (tag) {
      for (const [ws, meta] of this.sessions.entries()) {
        if (
          meta.participantId === tag ||
          `user:${meta.participantId}` === tag ||
          meta.role === tag ||
          `role:${meta.role}` === tag
        ) {
          if (!seen.has(ws)) {
            sockets.push(ws);
            seen.add(ws);
          }
        }
      }
    } else {
      for (const ws of this.sessions.keys()) {
        if (!seen.has(ws)) {
          sockets.push(ws);
          seen.add(ws);
        }
      }
    }

    return sockets;
  }

  getSocketsForUser(userId: string): any[] {
    const matched: any[] = [];
    const seen = new Set<any>();

    // 1. Tag lookup by participant ID
    const byId = this.getActiveSockets(userId);
    for (const ws of byId) {
      if (!seen.has(ws)) {
        matched.push(ws);
        seen.add(ws);
      }
    }

    // 2. Tag lookup with user: prefix
    const byPrefix = this.getActiveSockets(`user:${userId}`);
    for (const ws of byPrefix) {
      if (!seen.has(ws)) {
        matched.push(ws);
        seen.add(ws);
      }
    }

    // 3. Fallback: attachment inspection / in-memory sessions map
    if (matched.length === 0) {
      const allSockets = this.getActiveSockets();
      for (const ws of allSockets) {
        const meta = this.getSessionMeta(ws);
        if (meta && (meta.participantId === userId || meta.auth?.userId === userId)) {
          if (!seen.has(ws)) {
            matched.push(ws);
            seen.add(ws);
          }
        }
      }
    }

    return matched;
  }

  sendToUser(targetUserId: string, message: string): boolean {
    const sockets = this.getSocketsForUser(targetUserId);
    if (!sockets || sockets.length === 0) {
      return false;
    }
    let delivered = 0;
    for (const ws of sockets) {
      if (ws.readyState === 1 /* WebSocket.OPEN */) {
        try {
          ws.send(message);
          delivered++;
        } catch (err) {
          console.warn(`[ClassroomRoomDO] Failed to deliver unicast packet to user ${targetUserId}:`, err);
        }
      }
    }
    return delivered > 0;
  }

  getActiveParticipants(): Array<{
    id: string;
    name: string;
    role: string;
    connectedAt: number;
    isMuted: boolean;
    isVideoOff: boolean;
    isScreenSharing: boolean;
    isHandRaised: boolean;
    currentModule: string;
  }> {
    const sockets = this.getActiveSockets();
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        role: string;
        connectedAt: number;
        isMuted: boolean;
        isVideoOff: boolean;
        isScreenSharing: boolean;
        screenStreamId?: string;
        screenTrackId?: string;
        isHandRaised: boolean;
        currentModule: string;
      }
    >();
    for (const ws of sockets) {
      const meta = this.getSessionMeta(ws);
      if (meta) {
        map.set(meta.participantId, {
          id: meta.participantId,
          name: meta.name,
          role: meta.role,
          connectedAt: meta.lastActive,
          isMuted: meta.isMuted ?? true,
          isVideoOff: meta.isVideoOff ?? true,
          isScreenSharing: meta.isScreenSharing ?? false,
          screenStreamId: meta.screenStreamId,
          screenTrackId: meta.screenTrackId,
          isHandRaised: meta.isHandRaised ?? false,
          currentModule: meta.currentModule || 'meeting',
        });
      }
    }
    return Array.from(map.values());
  }

  getParticipantAVPresenceList(): ParticipantAVPresence[] {
    const sockets = this.getActiveSockets();
    const map = new Map<string, ParticipantAVPresence>();
    for (const ws of sockets) {
      const meta = this.getSessionMeta(ws);
      if (meta) {
        map.set(meta.participantId, {
          userId: meta.participantId,
          name: meta.name,
          role: meta.role || 'student',
          connectedAt: meta.lastActive,
          isMuted: meta.isMuted ?? true,
          isVideoOff: meta.isVideoOff ?? true,
          isScreenSharing: meta.isScreenSharing ?? false,
          screenStreamId: meta.screenStreamId,
          screenTrackId: meta.screenTrackId,
          isHandRaised: meta.isHandRaised ?? false,
          currentModule: meta.currentModule || 'meeting',
          connectionStatus: 'connected',
        });
      }
    }
    return Array.from(map.values());
  }

  buildHydrationSnapshot(sessionId: string): SessionHydrationSnapshotPayload {
    const yjsDocs: Array<{ fileId: string; stateVector: string; update: string }> = [];
    if (this.publishedActiveFileId && this.yDocs.has(this.publishedActiveFileId)) {
      const ydoc = this.yDocs.get(this.publishedActiveFileId)!;
      yjsDocs.push({
        fileId: this.publishedActiveFileId,
        stateVector: uint8ArrayToBase64(Y.encodeStateVector(ydoc)),
        update: uint8ArrayToBase64(Y.encodeStateAsUpdate(ydoc)),
      });
    }

    return {
      sessionId,
      sequence: this.currentSequence,
      timestamp: Date.now(),
      code: {
        broadcastState: this.broadcastState,
        activeFileId: this.publishedActiveFileId,
        files: (this.broadcastState === 'broadcasting' || this.broadcastState === 'paused') ? this.publishedTeacherFiles : [],
        output: this.publishedOutput || this.latestTeacherOutput || null,
        yjsDocs,
      },
      whiteboard: {
        version: this.whiteboardVersion,
        activePageIndex: this.activeWhiteboardPageIndex,
        activePageId: this.whiteboardPages[this.activeWhiteboardPageIndex]?.id || 'page_1',
        pages: this.whiteboardPages,
      },
      presentation: {
        isPresenting: this.isPresenting,
        activeSlideIndex: this.activeSlideIndex,
        laserActive: this.laserActive,
        laserPos: this.laserPos,
        ...(this.presentationDeck ? { deck: this.presentationDeck } : {}),
      },
      presence: {
        activeParticipants: this.getParticipantAVPresenceList(),
      },
      permissions: {
        allowStudentMicrophone: this.permissions.allowStudentMicrophone,
        allowStudentCamera: this.permissions.allowStudentCamera,
        allowStudentScreenShare: this.permissions.allowStudentScreenShare,
        allowMultipleScreenShares: this.permissions.allowMultipleScreenShares,
        allowStudentWhiteboard: this.permissions.allowStudentWhiteboard,
        allowStudentChat: this.permissions.allowStudentChat,
        allowIndependentMode: this.permissions.allowIndependentMode,
      },
      chatMessages: this.liveChatHistory.slice(-50),
      activePoll: this.activePoll,
      activeTeacherModule: this.activeTeacherModule,
      blockedMicUserIds: Array.from(this.blockedMicUserIds),
      blockedCameraUserIds: Array.from(this.blockedCameraUserIds),
    };
  }

  async fetch(request: Request): Promise<Response> {
    if (this.env) { setEnv(this.env); }
    const reqUrl = new URL(request.url);
    if (parseBenchmarkCollabPath(reqUrl.pathname)) {
      return this.getBenchmarkHandler().handleFetch(request);
    }
    await this.ensureInitialized();
    const upgradeHeader = request.headers.get('Upgrade');

    if (upgradeHeader === 'websocket') {
      // 1. Authenticate WebSocket upgrade: Check internal token from Worker
      const internalToken = request.headers.get('x-cortex-internal-auth');
      let auth: AuthenticatedClassroomUser | null = internalToken
        ? ClassroomAuth.verifyInternalAuthToken(internalToken)
        : null;

      // 2. Direct authentication fallback (for direct DO calls or testing)
      if (!auth) {
        const directUser = await ClassroomAuth.authenticateRequest(request);
        if (directUser) {
          const url = new URL(request.url);
          const parts = url.pathname.split('/');
          const wsIdx = parts.indexOf('ws');
          let reqClassroomId = url.searchParams.get('classroomId') || '';
          if (!reqClassroomId && wsIdx > 0 && parts[wsIdx - 1]) {
            reqClassroomId = parts[wsIdx - 1];
          }
          reqClassroomId = reqClassroomId.toUpperCase().trim();
          const membership = await ClassroomAuth.verifyClassroomMembership(directUser!, reqClassroomId);
          if (membership.authorized && membership.role) {
            auth = {
              userId: directUser.id,
              classroomId: reqClassroomId,
              role: membership.role,
              displayName: directUser.name,
              email: directUser.email,
              authenticatedAt: Date.now(),
            };
          }
        }
      }

      // Reject unauthenticated requests before accepting WebSocket
      if (!auth) {
        console.warn('[ClassroomRoomDO Security Alert] Rejected unauthenticated WebSocket upgrade request');
        return new Response(
          JSON.stringify({
            error: 'Unauthorized',
            code: 'UNAUTHORIZED_UPGRADE',
            message: 'WebSocket upgrade rejected: missing or invalid authenticated session',
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      let client: any;
      if (auth.classroomId && this.lastRoomId !== auth.classroomId) {
        this.lastRoomId = auth.classroomId;
        this.state?.storage?.put?.('meta:lastRoomId', auth.classroomId);
      }
      let server: any;
      const WsPairClass = typeof WebSocketPair !== 'undefined'
        ? WebSocketPair
        : (globalThis as any).WebSocketPair;

      if (typeof WsPairClass === 'function') {
        const pair = new WsPairClass();
        [client, server] = Object.values(pair) as [any, any];
      } else {
        console.warn('[ClassroomRoomDO] WebSocketPair not available -- using mock pair (test environment only)');
        const makeMockWs = () => ({
          readyState: 1,
          send: () => {},
          close: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          serializeAttachment: () => {},
          deserializeAttachment: () => null,
        });
        client = makeMockWs();
        server = makeMockWs();
      }

      const sessionMeta: SessionAttachment = {
        auth,
        participantId: auth.userId,
        name: auth.displayName || 'Participant',
        role: auth.role, // Derived authoritatively from server membership
        authenticated: true,
        lastActive: Date.now(),
        eventRateCount: 0,
        eventRateWindowStart: Date.now(),
      };

      // 1. Serialize attachment before acceptance
      if (typeof server.serializeAttachment === 'function') {
        try {
          server.serializeAttachment(sessionMeta);
        } catch (err) {
          console.warn('[ClassroomRoomDO] Failed to serialize session attachment:', err);
        }
      }

      // 2. Accept into hibernation runtime with tags
      const tags = [
        sessionMeta.participantId,
        `user:${sessionMeta.participantId}`,
        `role:${sessionMeta.role}`,
      ];

      if (typeof this.state?.acceptWebSocket === 'function') {
        this.state.acceptWebSocket(server, tags);
      } else {
        // Test / fallback environment
        if (typeof server.accept === 'function') {
          server.accept();
        }
        server.addEventListener('message', async (ev: any) => {
          await this.webSocketMessage(server, ev.data);
        });
        server.addEventListener('close', async (ev: any) => {
          await this.webSocketClose(server, ev.code || 1000, ev.reason || '', ev.wasClean ?? true);
        });
        server.addEventListener('error', async (ev: any) => {
          await this.webSocketError(server, ev.error || ev);
        });
      }

      this.sessions.set(server, sessionMeta);

      const classroomId = auth.classroomId;

      // Send initial auth_ok with current sequence and presence
      const activeMembers = this.getActiveParticipants().map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        isOnline: true,
      }));

      server.send(
        serializeRealtimeMessage({
          type: 'auth_ok',
          classroomId,
          sequence: this.currentSequence,
          payload: {
            currentSequence: this.currentSequence,
            userId: auth.userId,
            role: auth.role,
            members: activeMembers,
            onlineCount: activeMembers.length,
          },
          timestamp: Date.now(),
        })
      );

      // Emit SERVER_HELLO for Live Class protocol clients
      try {
        server.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'hello-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'SERVER_HELLO',
            sessionId: classroomId,
            timestamp: Date.now(),
            payload: {
              serverVersion: '1.0',
              protocol: '1.0',
              connectionId: 'conn_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8),
              serverTime: Date.now(),
            },
          })
        );
      } catch (err) {
        console.warn('[ClassroomRoomDO] Failed to send initial connected message:', err);
      }

      // Broadcast student.joined event
      const joinSeq = this.getNextSequence();
      const joinEvent: ClassroomRealtimeEvent = {
        id: `evt_join_${Date.now()}_${joinSeq}`,
        classroomId,
        sequence: joinSeq,
        type: 'student.joined',
        actorId: sessionMeta.participantId,
        actorName: sessionMeta.name,
        timestamp: Date.now(),
        payload: {
          userId: sessionMeta.participantId,
          userName: sessionMeta.name,
          role: sessionMeta.role,
          onlineCount: this.getActiveSockets().length,
        },
      };
      this.recordAndStoreEvent(joinEvent);
      this.broadcastEvent(joinEvent);

      try {
        return new Response(null, {
          status: 101,
          webSocket: client,
        });
      } catch (err) {
        // Fallback for Node.js test environments where Response disallows 101
        console.warn('[ClassroomRoomDO] Response 101 status failed, falling back to 200 for test environment:', err);
        return new Response(null, {
          status: 200,
          webSocket: client,
        });
      }
    }

    // Direct HTTP event dispatch from server / Worker to DO
    if (request.method === 'POST') {
      const internalToken = request.headers.get('x-cortex-internal-auth');
      const appEnv =
        (this.env as any)?.APP_ENV ||
        (typeof process !== 'undefined' ? process.env?.APP_ENV : undefined) ||
        'development';
      const nodeEnv = typeof process !== 'undefined' ? process.env?.NODE_ENV : undefined;
      if (internalToken) {
        const verifiedInternal = ClassroomAuth.verifyInternalAuthToken(internalToken);
        if (!verifiedInternal) {
          return new Response(JSON.stringify({ error: 'Invalid internal auth token' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          });
        }
      } else if (appEnv === 'production' || nodeEnv === 'production') {
        return new Response(JSON.stringify({ error: 'Internal authentication required' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      try {
        const body = await request.json();
        if (body && body.type === 'broadcast') {
          if (typeof body.eventType !== 'string' || !body.eventType.trim()) {
            return new Response(JSON.stringify({ error: 'Invalid eventType' }), { status: 400 });
          }
          const eventType = body.eventType.trim().slice(0, 128);
          const payload = body.payload;
          const actor = body.actor || { id: 'system', name: 'System' };
          const classroomId = body.classroomId || '';
          if (classroomId && this.lastRoomId !== classroomId) {
            this.lastRoomId = classroomId;
            this.state?.storage?.put?.('meta:lastRoomId', classroomId);
          }

          const seq = this.getNextSequence();
          const evt: ClassroomRealtimeEvent = {
            id: body.id || `evt_${Date.now()}_${seq}`,
            classroomId,
            sequence: seq,
            type: eventType,
            actorId: actor.id,
            actorName: actor.name,
            timestamp: Date.now(),
            payload,
          };
          this.recordAndStoreEvent(evt);
          this.broadcastEvent(evt);

          return new Response(JSON.stringify({ success: true, event: evt }), {
            headers: { 'Content-Type': 'application/json' },
          });
        }
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err?.message }), { status: 400 });
      }
    }

    const activeUserIds = Array.from(
      new Set(this.getActiveParticipants().map((p) => p.id).filter(Boolean))
    );

    return new Response(
      JSON.stringify({
        status: 'ok',
        connections: this.getActiveSockets().length,
        activeUserIds,
        currentSequence: this.currentSequence,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  async webSocketMessage(ws: any, message: string | ArrayBuffer): Promise<void> {
    try {
      if (this.env) { setEnv(this.env); }
      const benchAtt =
        typeof ws?.deserializeAttachment === 'function' ? ws.deserializeAttachment() : null;
      if (benchAtt?.kind === 'benchmark' || this.benchmarkHandler?.ownsSocket(ws)) {
        const raw = typeof message === 'string' ? message : new TextDecoder().decode(message);
        await this.getBenchmarkHandler().handleWebSocketMessage(ws, raw, benchAtt);
        return;
      }
      await this.ensureInitialized();
      const meta = this.getSessionMeta(ws);
      if (!meta) return;

      const raw = typeof message === 'string' ? message : new TextDecoder().decode(message);

      // Validate payload size (max 512KB)
      if (raw.length > 512 * 1024) {
        console.warn(`[Security Alert] Rejected oversized payload (${raw.length} bytes) from user ${meta.participantId}`);
        ws.send(
          serializeRealtimeMessage({
            type: 'error',
            classroomId: meta.auth.classroomId,
            payload: {
              code: 'PAYLOAD_TOO_LARGE',
              message: 'Payload exceeds maximum allowed size of 512KB',
            },
            timestamp: Date.now(),
          })
        );
        return;
      }

      // Rate limit: max 5000 events per 10s window (Increased heavily for Yjs typing)
      const now = Date.now();
      if (now - meta.eventRateWindowStart > 10_000) {
        meta.eventRateWindowStart = now;
        meta.eventRateCount = 0;
      }
      meta.eventRateCount++;
      meta.lastActive = now;
      if (meta.eventRateCount > 5000) {
        console.warn(`[Security Alert] Rate limit exceeded by user ${meta.participantId}`);
        ws.send(
          serializeRealtimeMessage({
            type: 'error',
            classroomId: meta.auth.classroomId,
            payload: {
              code: 'RATE_LIMITED',
              message: 'Rate limit exceeded. Please throttle your requests.',
            },
            timestamp: Date.now(),
          })
        );
        return;
      }
      this.updateSessionMeta(ws, meta);

      // Live Class Protocol 1.0 Interceptor
      let parsedLiveMsg: any = null;
      try {
        parsedLiveMsg = JSON.parse(raw);
      } catch (err) {
        console.warn('[ClassroomRoomDO] Failed to parse incoming message as JSON:', err);
      }

      if (
        parsedLiveMsg &&
        (parsedLiveMsg.version === '1.0' ||
          parsedLiveMsg.type === 'JOIN_CLASSROOM' ||
          parsedLiveMsg.type === 'PING' ||
          parsedLiveMsg.type === 'CLASSROOM_EVENT' ||
          parsedLiveMsg.type === 'WEBRTC_OFFER' ||
          parsedLiveMsg.type === 'WEBRTC_ANSWER' ||
          parsedLiveMsg.type === 'WEBRTC_ICE_CANDIDATE')
      ) {
        await this.handleLiveClassProtocol(ws, meta, parsedLiveMsg);
        return;
      }

      const msg = parseRealtimeMessage(raw);
      if (!msg) {
        ws.send(
          serializeRealtimeMessage({
            type: 'error',
            classroomId: meta.auth.classroomId,
            payload: {
              code: 'MALFORMED_EVENT',
              message: 'Invalid message JSON structure',
            },
            timestamp: Date.now(),
          })
        );
        return;
      }

      await this.handleMessage(ws, meta, msg);
    } catch (err) {
      console.error('[ClassroomRoomDO message error]', err);
    }
  }

  async webSocketClose(ws: any, code: number, reason: string, wasClean: boolean): Promise<void> {
    if (this.env) { setEnv(this.env); }
    const benchAtt =
      typeof ws?.deserializeAttachment === 'function' ? ws.deserializeAttachment() : null;
    if (benchAtt?.kind === 'benchmark' || this.benchmarkHandler?.ownsSocket(ws)) {
      this.getBenchmarkHandler().handleWebSocketClose(ws);
      return;
    }
    await this.ensureInitialized();
    const meta = this.getSessionMeta(ws);
    this.sessions.delete(ws);
    if (!meta) return;

    const classroomId = meta.auth.classroomId;
    const leaveSeq = this.getNextSequence();
    const remainingCount = this.getActiveSockets().filter((s) => s !== ws).length;

    const leaveEvent: ClassroomRealtimeEvent = {
      id: `evt_leave_${Date.now()}_${leaveSeq}`,
      classroomId,
      sequence: leaveSeq,
      type: 'student.left',
      actorId: meta.participantId,
      actorName: meta.name,
      timestamp: Date.now(),
      payload: {
        reason: reason || 'disconnected',
        remainingParticipants: remainingCount,
      },
    };

    this.recordAndStoreEvent(leaveEvent);
    this.broadcastEvent(leaveEvent);

    // Broadcast PARTICIPANT_LEFT for Live Class protocol clients
    try {
      const leaveMsg = JSON.stringify({
        version: '1.0',
        messageId: 'leave-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
        type: 'PARTICIPANT_LEFT',
        sessionId: classroomId,
        timestamp: Date.now(),
        payload: {
          participantId: meta.participantId,
          name: meta.name,
        },
      });
      this.broadcastRaw(leaveMsg);
    } catch (err) {
      console.warn('[ClassroomRoomDO] Failed to broadcast participant leave message:', err);
    }

    const userStillConnected = this.getActiveSockets().some(
      (s) => s !== ws && this.getSessionMeta(s)?.participantId === meta.participantId
    );
    if (!userStillConnected) {
      const previouslyObservedStudent = this.observedSubscriptions.get(meta.participantId);
      this.observedSubscriptions.delete(meta.participantId);
      if (previouslyObservedStudent) {
        this.emitObserveStatusToStudent(previouslyObservedStudent, classroomId);
      }
      const presenceSeq = this.getNextSequence();
      const presenceEvent: ClassroomRealtimeEvent = {
        id: `evt_presence_${Date.now()}_${presenceSeq}`,
        classroomId,
        sequence: presenceSeq,
        type: 'student.presence.updated',
        actorId: meta.participantId,
        actorName: meta.name,
        timestamp: Date.now(),
        payload: {
          userId: meta.participantId,
          userName: meta.name,
          isOnline: false,
          onlineCount: remainingCount,
        },
      };
      this.recordAndStoreEvent(presenceEvent);
      this.broadcastEvent(presenceEvent);
    }

    if (remainingCount === 0) {
      await this.flushDirtyStorage();
      await this.flushToD1(classroomId);
    }
  }

  async webSocketError(ws: any, error: unknown): Promise<void> {
    console.warn('[ClassroomRoomDO] WebSocket error:', error);
    const benchAtt =
      typeof ws?.deserializeAttachment === 'function' ? ws.deserializeAttachment() : null;
    if (benchAtt?.kind === 'benchmark' || this.benchmarkHandler?.ownsSocket(ws)) {
      this.getBenchmarkHandler().handleWebSocketClose(ws);
      return;
    }
    this.sessions.delete(ws);
  }

  async alarm(): Promise<void> {
    this.alarmScheduledAt = 0;
    if (this.benchmarkHandler?.hasActivity()) {
      await this.benchmarkHandler.flushStorage();
      return;
    }
    await this.ensureInitialized();
    await this.flushDirtyStorage();
    const allSockets = this.getActiveSockets();
    const firstWs = allSockets[0];
    const meta = firstWs ? this.getSessionMeta(firstWs) : null;
    let room = meta?.auth?.classroomId || this.lastRoomId;
    if (!room && typeof this.state?.storage?.get === 'function') {
      const storedRoom = await this.state.storage.get('meta:lastRoomId').catch(() => null);
      if (typeof storedRoom === 'string' && storedRoom) {
        room = storedRoom;
        this.lastRoomId = storedRoom;
      }
    }
    if (room) {
      await this.flushToD1(room);
    }
  }

  async handleLiveClassProtocol(senderWs: any, meta: SessionAttachment, msg: any) {
    const { type, sessionId, payload } = msg;
    const targetSessionId = sessionId || meta.auth.classroomId;

    switch (type) {
      case 'PING': {
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'pong-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'PONG',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: { echo: payload?.echo || Date.now() },
          })
        );
        return;
      }

      case 'JOIN_CLASSROOM': {
        const participantId = meta.auth?.userId || meta.participantId;
        if (meta.role !== 'teacher' && meta.role !== 'admin' && this.blockedUserIds.has(participantId)) {
          senderWs.send(
            JSON.stringify({
              version: '1.0',
              messageId: 'rej-' + Date.now(),
              type: 'JOIN_REJECTED',
              sessionId: targetSessionId,
              timestamp: Date.now(),
              payload: {
                code: 'BLOCKED_BY_HOST',
                reason: 'You were removed and blocked from this live session by the instructor.',
              },
            })
          );
          try {
            senderWs.close(4003, 'Blocked by instructor');
          } catch {}
          return;
        }

        const finalName = (payload?.participantName && typeof payload.participantName === 'string' && payload.participantName.trim())
          ? payload.participantName.trim().slice(0, 50)
          : meta.name || 'Participant';

        meta.participantId = participantId;
        meta.name = finalName;
        if (typeof payload?.isMuted === 'boolean') meta.isMuted = payload.isMuted;
        if (typeof payload?.isVideoOff === 'boolean') meta.isVideoOff = payload.isVideoOff;
        if (typeof payload?.isScreenSharing === 'boolean') meta.isScreenSharing = payload.isScreenSharing;
        if (meta.role !== 'teacher' && meta.role !== 'admin') {
          if (this.permissions.allowStudentMicrophone === false || this.blockedMicUserIds.has(participantId)) {
            meta.isMuted = true;
          }
          if (this.permissions.allowStudentCamera === false || this.blockedCameraUserIds.has(participantId)) {
            meta.isVideoOff = true;
          }
          if (this.permissions.allowStudentScreenShare === false) {
            meta.isScreenSharing = false;
          }
        }
        if (typeof payload?.isHandRaised === 'boolean') meta.isHandRaised = payload.isHandRaised;
        if (typeof payload?.currentModule === 'string') meta.currentModule = payload.currentModule.slice(0, 64);
        this.updateSessionMeta(senderWs, meta);

        const activeParticipants = this.getActiveParticipants();

        // 1. Send authoritative JOIN_ACCEPTED
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'acc-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'JOIN_ACCEPTED',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              assignedParticipantId: participantId,
              assignedRole: meta.role,
              sessionId: targetSessionId,
              activeParticipants,
            },
          })
        );

        // 2. Send Atomic SESSION_HYDRATION_SNAPSHOT strictly to joining participant
        const hydrationSnapshot = this.buildHydrationSnapshot(targetSessionId);
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'snap-' + Date.now(),
            type: 'SESSION_HYDRATION_SNAPSHOT',
            sessionId: targetSessionId,
            senderId: 'server',
            timestamp: Date.now(),
            payload: hydrationSnapshot,
          })
        );

        // 3. Send WHITEBOARD_SNAPSHOT for canvas catch-up
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'wb-snap-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'WHITEBOARD_SNAPSHOT',
              data: {
                version: this.whiteboardVersion,
                activePageIndex: this.activeWhiteboardPageIndex,
                pages: this.whiteboardPages,
              },
            },
          })
        );

        // 4. Send legacy BROADCAST_STATE_CHANGED for backward compatibility
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'bcast-init-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: this.broadcastState,
                files: (this.broadcastState === 'broadcasting' || this.broadcastState === 'paused') ? this.publishedTeacherFiles : [],
                activeFileId: (this.broadcastState === 'broadcasting' || this.broadcastState === 'paused') ? this.publishedActiveFileId : '',
              },
            },
          })
        );

        // 5. Broadcast PARTICIPANT_JOINED to existing peers (exclude joining socket)
        const joinNotice = JSON.stringify({
          version: '1.0',
          messageId: 'join-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
          type: 'PARTICIPANT_JOINED',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload: {
            participant: {
              id: participantId,
              name: finalName,
              role: meta.role,
              isMuted: meta.isMuted ?? true,
              isVideoOff: meta.isVideoOff ?? true,
              isScreenSharing: meta.isScreenSharing ?? false,
              screenStreamId: meta.screenStreamId,
              screenTrackId: meta.screenTrackId,
              isHandRaised: meta.isHandRaised ?? false,
              currentModule: meta.currentModule || 'meeting',
            },
          },
        });
        this.broadcastRaw(joinNotice, senderWs);
        return;
      }

      // Top-level direct WebRTC Signaling Envelopes
      case 'WEBRTC_OFFER':
      case 'WEBRTC_ANSWER':
      case 'WEBRTC_ICE_CANDIDATE': {
        const effectivePayload = payload || msg;
        const targetUserId = effectivePayload?.targetUserId || msg?.targetUserId || effectivePayload?.data?.targetUserId;
        if (!targetUserId || typeof targetUserId !== 'string' || targetUserId === meta.participantId) {
          return;
        }
        // Authoritative sender attribution
        effectivePayload.senderId = meta.participantId;

        const unicastMsg = JSON.stringify({
          version: '1.0',
          messageId: msg.messageId || `sig-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          type,
          sessionId: targetSessionId,
          senderId: meta.participantId,
          senderRole: meta.role,
          timestamp: Date.now(),
          payload: effectivePayload,
        });

        this.sendToUser(targetUserId, unicastMsg);
        return; // Deliver strictly to recipient; do not broadcast!
      }

      case 'CLASSROOM_EVENT': {
        const eventName = payload?.eventName;
        const data = payload?.data;
        const requiresTeacher = Boolean(payload?.requiresTeacher);
        const isModerationEvent = requiresTeacher || (typeof eventName === 'string' && TEACHER_MODERATION_EVENTS.has(eventName));

        if (isModerationEvent) {
          const isInstructor = meta.role === 'teacher' || meta.role === 'admin';
          if (!isInstructor) {
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'err-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
                type: 'PROTOCOL_ERROR',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  code: 'FORBIDDEN_EVENT',
                  message: 'Unauthorized: Only instructors are permitted to emit moderation event: ' + eventName,
                },
              })
            );
            return;
          }
        }

        // Targeted Unicast Routing for WebRTC Signaling Envelopes inside CLASSROOM_EVENT
        if (eventName === 'WEBRTC_OFFER' || eventName === 'WEBRTC_ANSWER' || eventName === 'WEBRTC_ICE_CANDIDATE') {
          const targetUserId = data?.targetUserId || payload?.targetUserId;
          if (targetUserId && typeof targetUserId === 'string' && targetUserId !== meta.participantId) {
            if (data && typeof data === 'object') {
              data.senderId = meta.participantId;
              data.actorId = meta.participantId;
              data.senderRole = meta.role;
            }
            payload.senderId = meta.participantId;

            const unicastEnvelope = JSON.stringify({
              version: '1.0',
              messageId: msg.messageId || `sig-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              type: 'CLASSROOM_EVENT',
              sessionId: targetSessionId,
              senderId: meta.participantId,
              senderRole: meta.role,
              timestamp: Date.now(),
              payload: {
                eventName,
                data,
                senderId: meta.participantId,
              },
            });

            this.sendToUser(targetUserId, unicastEnvelope);
            return; // Deliver strictly to recipient; do not broadcast!
          }
          return;
        }

        // Monaco CRDT Update Brokerage
        if (eventName === 'MONACO_CRDT_UPDATE' && typeof data?.update === 'string') {
          const fileId = typeof data.fileId === 'string' ? data.fileId : 'default';
          if (!isSafeYjsDocId(fileId)) {
            return;
          }
          const isTeacherOrAdmin = meta.role === 'teacher' || meta.role === 'admin';
          const canWriteCrdt =
            isTeacherOrAdmin ||
            fileId.startsWith(`student:${meta.participantId}:`) ||
            fileId === `student:${meta.participantId}`;
          if (!canWriteCrdt) {
            return;
          }
          if (data.update.length > 350000) {
            return;
          }
          try {
            const ydoc = this.getYDoc(fileId);
            const binaryUpdate = base64ToUint8Array(data.update);
            if (binaryUpdate.length <= DO_MAX_CRDT_BYTES) {
              Y.applyUpdate(ydoc, binaryUpdate, meta.participantId);
            }
          } catch (e) {
            console.warn('[ClassroomRoomDO] Failed to broker Yjs CRDT update', e);
          }
        }

        // Vector Whiteboard Delta Streaming & Snapshotting
        if (
          eventName === 'WHITEBOARD_STROKE_START' ||
          eventName === 'WHITEBOARD_STROKE_POINT' ||
          eventName === 'WHITEBOARD_STROKE_END' ||
          eventName === 'WHITEBOARD_ELEMENT_DELTA' ||
          eventName === 'WHITEBOARD_PAGE_CHANGED' ||
          eventName === 'WHITEBOARD_PAGE_SYNC' ||
          eventName === 'WHITEBOARD_LASER_MOVED'
        ) {
          const canEditWhiteboard =
            meta.role === 'teacher' ||
            meta.role === 'admin' ||
            this.permissions.allowStudentWhiteboard === true;
          if (!canEditWhiteboard) {
            if (
              eventName === 'WHITEBOARD_STROKE_START' ||
              eventName === 'WHITEBOARD_STROKE_POINT' ||
              eventName === 'WHITEBOARD_LASER_MOVED'
            ) {
              return;
            }
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'err-' + Date.now(),
                type: 'PROTOCOL_ERROR',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  code: 'FORBIDDEN_EVENT',
                  message: 'Whiteboard editing is currently disabled for students.',
                },
              })
            );
            return;
          }
        }

        if (eventName === 'WHITEBOARD_STROKE_END' && data?.element) {
          const rawIdx = typeof data.pageIndex === 'number' && Number.isFinite(data.pageIndex) && data.pageIndex >= 0 ? Math.floor(data.pageIndex) : this.activeWhiteboardPageIndex;
          const pageIndex = Math.min(rawIdx, DO_MAX_WHITEBOARD_PAGES - 1);
          while (this.whiteboardPages.length <= pageIndex) {
            this.whiteboardPages.push({
              id: `page_${this.whiteboardPages.length + 1}`,
              title: `Page ${this.whiteboardPages.length + 1}`,
              elements: [],
              background: 'plain-white',
              viewport: { zoom: 1, pan: { x: 0, y: 0 } },
            });
          }
          const curEls = this.whiteboardPages[pageIndex].elements;
          if (!curEls.some((el: any) => el?.id && el.id === data.element.id)) {
            if (curEls.length >= DO_MAX_WHITEBOARD_ELEMENTS_PER_PAGE) {
              curEls.shift();
            }
            curEls.push(data.element);
          }
          this.whiteboardVersion += 1;
          data.version = this.whiteboardVersion;
          this.queueStorageWrite('whiteboardPages');
          this.queueStorageWrite('whiteboardVersion');
        } else if (eventName === 'WHITEBOARD_ELEMENT_DELTA') {
          const pageIndex = typeof data?.pageIndex === 'number' && data.pageIndex >= 0 ? data.pageIndex : this.activeWhiteboardPageIndex;
          if (this.whiteboardPages[pageIndex]) {
            if (data.action === 'DELETE') {
              const removeIds = new Set(data.elementIds || (data.elementId ? [data.elementId] : []));
              this.whiteboardPages[pageIndex].elements = this.whiteboardPages[pageIndex].elements.filter(
                (el: any) => !removeIds.has(el.id)
              );
            } else if (data.action === 'UPDATE' && data.elementId && data.patch) {
              this.whiteboardPages[pageIndex].elements = this.whiteboardPages[pageIndex].elements.map((el: any) =>
                el.id === data.elementId ? { ...el, ...data.patch } : el
              );
            } else if (data.action === 'BATCH_UPDATE' && Array.isArray(data.updates)) {
              const patchById = new Map<string, any>();
              for (const upd of data.updates) {
                if (upd?.elementId && upd?.patch) patchById.set(upd.elementId, upd.patch);
              }
              if (patchById.size > 0) {
                this.whiteboardPages[pageIndex].elements = this.whiteboardPages[pageIndex].elements.map((el: any) =>
                  patchById.has(el.id) ? { ...el, ...patchById.get(el.id) } : el
                );
              }
            } else if (data.action === 'UPSERT' && data.element?.id) {
              const idx = this.whiteboardPages[pageIndex].elements.findIndex((el: any) => el.id === data.element.id);
              if (idx >= 0) {
                this.whiteboardPages[pageIndex].elements[idx] = data.element;
              } else {
                if (this.whiteboardPages[pageIndex].elements.length >= DO_MAX_WHITEBOARD_ELEMENTS_PER_PAGE) {
                  this.whiteboardPages[pageIndex].elements.shift();
                }
                this.whiteboardPages[pageIndex].elements.push(data.element);
              }
            }
            this.whiteboardVersion += 1;
            if (data && typeof data === 'object') data.version = this.whiteboardVersion;
            this.queueStorageWrite('whiteboardPages');
            this.queueStorageWrite('whiteboardVersion');
          }
        } else if (eventName === 'WHITEBOARD_PAGE_CHANGED') {
          if (typeof data?.pageIndex === 'number' && data.pageIndex >= 0) {
            this.activeWhiteboardPageIndex = data.pageIndex;
            this.whiteboardVersion += 1;
            if (data && typeof data === 'object') data.version = this.whiteboardVersion;
            this.queueStorageWrite('activeWhiteboardPageIndex');
            this.queueStorageWrite('whiteboardVersion');
          }
        } else if (eventName === 'WHITEBOARD_PAGE_SYNC' && Array.isArray(data?.pages)) {
          if (data.hydrateIfEmpty === true && this.whiteboardVersion > 0) {
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'wb-snap-' + Date.now(),
                type: 'CLASSROOM_EVENT',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  eventName: 'WHITEBOARD_SNAPSHOT',
                  data: {
                    version: this.whiteboardVersion,
                    activePageIndex: this.activeWhiteboardPageIndex,
                    pages: this.whiteboardPages,
                  },
                },
              })
            );
            return;
          }
          const sanitizedPages = data.pages.slice(0, DO_MAX_WHITEBOARD_PAGES).map((p: any, idx: number) => ({
            id: typeof p?.id === 'string' && p.id ? p.id.slice(0, 64) : `page_${idx + 1}`,
            title: typeof p?.title === 'string' && p.title ? p.title.slice(0, 128) : `Page ${idx + 1}`,
            background: typeof p?.background === 'string' && p.background ? p.background.slice(0, 32) : 'plain-white',
            elements: Array.isArray(p?.elements) ? p.elements.slice(0, DO_MAX_WHITEBOARD_ELEMENTS_PER_PAGE) : [],
            viewport: p?.viewport || { zoom: 1, pan: { x: 0, y: 0 } },
          }));
          this.whiteboardPages = sanitizedPages;
          if (typeof data.activePageIndex === 'number') {
            this.activeWhiteboardPageIndex = Math.max(0, Math.min(data.activePageIndex, sanitizedPages.length - 1));
          } else {
            this.activeWhiteboardPageIndex = Math.max(0, Math.min(this.activeWhiteboardPageIndex, sanitizedPages.length - 1));
          }
          this.whiteboardVersion += 1;
          data.pages = sanitizedPages;
          data.version = this.whiteboardVersion;
          this.queueStorageWrite('whiteboardPages');
          this.queueStorageWrite('activeWhiteboardPageIndex');
          this.queueStorageWrite('whiteboardVersion');
        }

        // Presentation & Laser updates
        if (eventName === 'SLIDE_CHANGED') {
          if (typeof data?.slideIndex === 'number') {
            this.activeSlideIndex = data.slideIndex;
            this.isPresenting = true;
            this.queueStorageWrite('activeSlideIndex');
          }
        } else if (eventName === 'PRESENTATION_STATE_SYNC' && data) {
          if (typeof data.currentSlideIndex === 'number') {
            this.activeSlideIndex = data.currentSlideIndex;
            this.isPresenting = true;
            this.queueStorageWrite('activeSlideIndex');
          }
          if (data.deck && typeof data.deck === 'object') {
            this.presentationDeck = data.deck;
            this.queueStorageWrite('presentationDeck');
          }
        } else if (eventName === 'LASER_MOVED') {
          if (data?.position) {
            this.laserPos = data.position;
            this.laserActive = Boolean(data.active);
          }
        }

        // Media & Presence tracking
        if (eventName === 'PARTICIPANT_MEDIA_CHANGED' && data) {
          const isInstructor = meta.role === 'teacher' || meta.role === 'admin';
          if (typeof data.isMuted === 'boolean') {
            meta.isMuted = !isInstructor && (this.permissions.allowStudentMicrophone === false || this.blockedMicUserIds.has(meta.participantId))
              ? true
              : data.isMuted;
            data.isMuted = meta.isMuted;
          }
          if (typeof data.isVideoOff === 'boolean') {
            meta.isVideoOff = !isInstructor && (this.permissions.allowStudentCamera === false || this.blockedCameraUserIds.has(meta.participantId))
              ? true
              : data.isVideoOff;
            data.isVideoOff = meta.isVideoOff;
          }
          if (typeof data.isScreenSharing === 'boolean') {
            meta.isScreenSharing = !isInstructor && this.permissions.allowStudentScreenShare === false
              ? false
              : data.isScreenSharing;
            data.isScreenSharing = meta.isScreenSharing;
          }
          if (typeof data.isHandRaised === 'boolean') meta.isHandRaised = data.isHandRaised;
          this.updateSessionMeta(senderWs, meta);
        } else if (eventName === 'TEACHER_MUTE_STUDENT' && data?.targetStudentId) {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === data.targetStudentId) {
              m.isMuted = true;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'TEACHER_STOP_CAMERA' && data?.targetStudentId) {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === data.targetStudentId) {
              m.isVideoOff = true;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'TEACHER_STOP_SCREEN_SHARE' && data?.targetStudentId) {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === data.targetStudentId) {
              m.isScreenSharing = false;
              delete m.screenStreamId;
              delete m.screenTrackId;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'TEACHER_BLOCK_STUDENT_MIC' && data?.targetStudentId) {
          this.blockedMicUserIds.add(data.targetStudentId);
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === data.targetStudentId) {
              m.isMuted = true;
              this.updateSessionMeta(ws, m);
            }
          }
          if (this.state?.storage) {
            this.state.storage.put('blockedMicUserIds', Array.from(this.blockedMicUserIds)).catch(() => {});
          }
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_MIC' && data?.targetStudentId) {
          this.blockedMicUserIds.delete(data.targetStudentId);
          if (this.state?.storage) {
            this.state.storage.put('blockedMicUserIds', Array.from(this.blockedMicUserIds)).catch(() => {});
          }
        } else if (eventName === 'TEACHER_BLOCK_STUDENT_CAMERA' && data?.targetStudentId) {
          this.blockedCameraUserIds.add(data.targetStudentId);
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === data.targetStudentId) {
              m.isVideoOff = true;
              this.updateSessionMeta(ws, m);
            }
          }
          if (this.state?.storage) {
            this.state.storage.put('blockedCameraUserIds', Array.from(this.blockedCameraUserIds)).catch(() => {});
          }
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_CAMERA' && data?.targetStudentId) {
          this.blockedCameraUserIds.delete(data.targetStudentId);
          if (this.state?.storage) {
            this.state.storage.put('blockedCameraUserIds', Array.from(this.blockedCameraUserIds)).catch(() => {});
          }
        } else if (eventName === 'TEACHER_REMOVE_STUDENT' && data?.targetStudentId) {
          const targetId = data.targetStudentId;
          this.blockedUserIds.add(targetId);
          if (this.state?.storage) {
            this.state.storage.put('blockedUserIds', Array.from(this.blockedUserIds)).catch(() => {});
          }
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.participantId === targetId && m.role !== 'teacher' && m.role !== 'admin') {
              try {
                ws.send(
                  JSON.stringify({
                    version: '1.0',
                    messageId: 'rem-' + Date.now(),
                    type: 'CLASSROOM_EVENT',
                    sessionId: targetSessionId,
                    timestamp: Date.now(),
                    payload: {
                      eventName: 'STUDENT_REMOVED_BY_HOST',
                      data: { targetStudentId: targetId, blocked: true },
                    },
                  })
                );
                ws.close(4003, 'Removed and blocked by instructor');
              } catch {}
            }
          }
          this.broadcastRaw(
            JSON.stringify({
              version: '1.0',
              messageId: 'left-' + Date.now(),
              type: 'PARTICIPANT_LEFT',
              sessionId: targetSessionId,
              timestamp: Date.now(),
              payload: { participantId: targetId, reason: 'removed_by_host' },
            })
          );
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT' && data?.targetStudentId) {
          this.blockedUserIds.delete(data.targetStudentId);
          if (this.state?.storage) {
            this.state.storage.put('blockedUserIds', Array.from(this.blockedUserIds)).catch(() => {});
          }
        } else if (eventName === 'HAND_RAISED' && data) {
          if (typeof data.isRaised === 'boolean') meta.isHandRaised = data.isRaised;
          this.updateSessionMeta(senderWs, meta);
        } else if (eventName === 'SCREEN_SHARE_CHANGED' && data) {
          const isInstructor = meta.role === 'teacher' || meta.role === 'admin';
          if (typeof data.isScreenSharing === 'boolean') {
            if (data.isScreenSharing && !isInstructor && this.permissions.allowStudentScreenShare === false) {
              senderWs.send(
                JSON.stringify({
                  version: '1.0',
                  messageId: 'err-' + Date.now(),
                  type: 'PROTOCOL_ERROR',
                  sessionId: targetSessionId,
                  timestamp: Date.now(),
                  payload: {
                    code: 'FORBIDDEN_EVENT',
                    message: 'Screen sharing is currently disabled for students.',
                  },
                })
              );
              return;
            }
            if (data.isScreenSharing && this.permissions.allowMultipleScreenShares === false) {
              const otherSharers: Array<{ ws: WebSocket; meta: SessionAttachment }> = [];
              for (const ws of this.getActiveSockets()) {
                if (ws === senderWs) continue;
                const m = this.getSessionMeta(ws);
                if (m && m.isScreenSharing) {
                  otherSharers.push({ ws, meta: m });
                }
              }
              if (!isInstructor && otherSharers.length > 0) {
                senderWs.send(
                  JSON.stringify({
                    version: '1.0',
                    messageId: 'err-' + Date.now(),
                    type: 'PROTOCOL_ERROR',
                    sessionId: targetSessionId,
                    timestamp: Date.now(),
                    payload: {
                      code: 'SCREEN_SHARE_CONFLICT',
                      message: `${otherSharers[0].meta.name || 'Another participant'} is already presenting in single-presenter mode.`,
                    },
                  })
                );
                return;
              }
              if (isInstructor && otherSharers.length > 0) {
                for (const other of otherSharers) {
                  other.meta.isScreenSharing = false;
                  delete other.meta.screenStreamId;
                  delete other.meta.screenTrackId;
                  this.updateSessionMeta(other.ws, other.meta);
                  this.broadcastRaw(
                    JSON.stringify({
                      version: '1.0',
                      messageId: 'stop-scr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
                      type: 'CLASSROOM_EVENT',
                      sessionId: targetSessionId,
                      senderId: meta.participantId,
                      timestamp: Date.now(),
                      payload: {
                        eventName: 'TEACHER_STOP_SCREEN_SHARE',
                        data: { targetStudentId: other.meta.participantId, reason: 'single_presenter_override' },
                      },
                    })
                  );
                }
              }
            }
            meta.isScreenSharing = data.isScreenSharing;
            if (data.isScreenSharing) {
              if (typeof data.streamId === 'string') meta.screenStreamId = data.streamId;
              if (typeof data.trackId === 'string') meta.screenTrackId = data.trackId;
            } else {
              delete meta.screenStreamId;
              delete meta.screenTrackId;
            }
          }
          this.updateSessionMeta(senderWs, meta);
        } else if (eventName === 'MODULE_CHANGED' && data) {
          if (typeof data.currentModule === 'string') {
            meta.currentModule = data.currentModule;
            if (meta.role === 'teacher' || meta.role === 'admin') {
              this.activeTeacherModule = data.currentModule;
            }
          }
          this.updateSessionMeta(senderWs, meta);
        } else if (eventName === 'TEACHER_SURFACE_BROADCAST' && data?.module) {
          this.activeTeacherModule = data.module;
        } else if (eventName === 'LOWER_ALL_HANDS') {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m) {
              m.isHandRaised = false;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'TEACHER_MUTE_ALL') {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.role === 'student') {
              m.isMuted = true;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'TEACHER_STOP_ALL_CAMERAS') {
          for (const ws of this.getActiveSockets()) {
            const m = this.getSessionMeta(ws);
            if (m && m.role === 'student') {
              m.isVideoOff = true;
              this.updateSessionMeta(ws, m);
            }
          }
        } else if (eventName === 'CHAT_MESSAGE' && data) {
          const isInstructor = meta.role === 'teacher' || meta.role === 'admin';
          if (!isInstructor && this.permissions.allowStudentChat === false) {
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'err-' + Date.now(),
                type: 'PROTOCOL_ERROR',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  code: 'FORBIDDEN_EVENT',
                  message: 'Chat is currently disabled by the instructor.',
                },
              })
            );
            return;
          }
          const rawText = typeof data.text === 'string' ? data.text.trim().slice(0, 2000) : '';
          if (!rawText) return;
          const chatEntry = {
            id: typeof data.id === 'string' && data.id ? data.id : `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            senderId: meta.participantId,
            senderName: meta.name,
            senderRole: meta.role,
            text: rawText,
            timestamp: Date.now(),
            isAnnouncement: Boolean(isInstructor && data.isAnnouncement),
            upvoterIds: [] as string[],
          };
          data.id = chatEntry.id;
          data.senderId = chatEntry.senderId;
          data.senderName = chatEntry.senderName;
          data.senderRole = chatEntry.senderRole;
          data.timestamp = chatEntry.timestamp;
          data.text = chatEntry.text;
          data.isAnnouncement = chatEntry.isAnnouncement;
          data.upvoterIds = [];
          this.liveChatHistory.push(chatEntry);
          if (this.liveChatHistory.length > 50) {
            this.liveChatHistory = this.liveChatHistory.slice(-50);
          }
          if (this.state?.storage) {
            this.state.storage.put('liveChatHistory', this.liveChatHistory).catch(() => {});
          }
        } else if (eventName === 'CHAT_UPVOTE' && data?.messageId) {
          const isInstructor = meta.role === 'teacher' || meta.role === 'admin';
          if (!isInstructor && this.permissions.allowStudentChat === false) {
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'err-' + Date.now(),
                type: 'PROTOCOL_ERROR',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  code: 'FORBIDDEN_EVENT',
                  message: 'Q&A interactions are disabled while chat is turned off.',
                },
              })
            );
            return;
          }
          data.voterId = meta.participantId;
          const targetMsg = this.liveChatHistory.find((m) => m.id === data.messageId);
          if (targetMsg) {
            const cur = Array.isArray(targetMsg.upvoterIds) ? targetMsg.upvoterIds : [];
            const exists = cur.includes(meta.participantId);
            targetMsg.upvoterIds = exists
              ? cur.filter((id) => id !== meta.participantId)
              : [...cur, meta.participantId];
            if (this.state?.storage) {
              this.state.storage.put('liveChatHistory', this.liveChatHistory).catch(() => {});
            }
          }
        } else if (eventName === 'LIVE_POLL_STARTED' && data?.id && Array.isArray(data?.options)) {
          this.activePoll = {
            id: String(data.id),
            question: String(data.question || '').slice(0, 500),
            options: data.options.slice(0, 6).map((opt: any, idx: number) => ({
              id: String(opt?.id || `opt_${idx + 1}`),
              label: String(opt?.label || `Option ${idx + 1}`).slice(0, 200),
              voterIds: [],
            })),
            createdBy: meta.name,
            createdAt: Date.now(),
            isOpen: true,
          };
          data.createdBy = meta.name;
          data.isOpen = true;
          if (this.state?.storage) {
            this.state.storage.put('activePoll', this.activePoll).catch(() => {});
          }
        } else if (eventName === 'LIVE_POLL_VOTE' && data?.pollId && data?.optionId) {
          data.voterId = meta.participantId;
          if (this.activePoll && this.activePoll.id === data.pollId && this.activePoll.isOpen) {
            this.activePoll = {
              ...this.activePoll,
              options: this.activePoll.options.map((opt) => {
                const without = opt.voterIds.filter((id) => id !== meta.participantId);
                return opt.id === data.optionId
                  ? { ...opt, voterIds: [...without, meta.participantId] }
                  : { ...opt, voterIds: without };
              }),
            };
            if (this.state?.storage) {
              this.state.storage.put('activePoll', this.activePoll).catch(() => {});
            }
          }
        } else if (eventName === 'LIVE_POLL_CLOSED' && data?.pollId) {
          if (this.activePoll && this.activePoll.id === data.pollId) {
            this.activePoll = { ...this.activePoll, isOpen: false };
            if (this.state?.storage) {
              this.state.storage.put('activePoll', this.activePoll).catch(() => {});
            }
          }
        } else if (eventName === 'PERMISSIONS_UPDATED' && data) {
          this.permissions = { ...this.permissions, ...data };
          if (data.allowStudentScreenShare === false) {
            for (const ws of this.getActiveSockets()) {
              const m = this.getSessionMeta(ws);
              if (m && m.role === 'student' && m.isScreenSharing) {
                m.isScreenSharing = false;
                delete m.screenStreamId;
                delete m.screenTrackId;
                this.updateSessionMeta(ws, m);
              }
            }
          }
          if (this.state?.storage) {
            this.state.storage.put('permissions', this.permissions).catch(() => { /* non-critical storage write; session state recovers on reconnect */ });
          }
        }

        // Teacher broadcast state transitions (normalized to BROADCAST_STATE_CHANGED & TEACHER_CODE_UPDATE)
        if (eventName === 'TEACHER_START_BROADCAST') {
          this.broadcastState = 'broadcasting';
          if (Array.isArray(data?.files)) {
            this.publishedTeacherFiles = data.files;
            if (this.state?.storage) this.state.storage.put('publishedTeacherFiles', this.publishedTeacherFiles).catch(() => { /* non-critical storage write */ });
          }
          if (typeof data?.activeFileId === 'string') {
            this.publishedActiveFileId = data.activeFileId;
            if (this.state?.storage) this.state.storage.put('publishedActiveFileId', this.publishedActiveFileId).catch(() => { /* non-critical storage write */ });
          }
          if (this.state?.storage) this.state.storage.put('broadcastState', this.broadcastState).catch(() => { /* non-critical storage write */ });

          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'broadcasting',
                files: this.publishedTeacherFiles,
                activeFileId: this.publishedActiveFileId,
                teacherId: meta.participantId,
                teacherName: meta.name,
              },
              senderId: meta.participantId,
            },
          });
          this.broadcastRaw(stateMsg);
          return;
        } else if (eventName === 'TEACHER_PAUSE_BROADCAST') {
          this.broadcastState = 'paused';
          if (this.state?.storage) this.state.storage.put('broadcastState', this.broadcastState).catch(() => { /* non-critical storage write */ });
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'paused',
              },
              senderId: meta.participantId,
            },
          });
          this.broadcastRaw(stateMsg);
          return;
        } else if (eventName === 'TEACHER_RESUME_BROADCAST') {
          this.broadcastState = 'broadcasting';
          if (Array.isArray(data?.files)) {
            this.publishedTeacherFiles = data.files;
            if (this.state?.storage) this.state.storage.put('publishedTeacherFiles', this.publishedTeacherFiles).catch(() => {});
          }
          if (typeof data?.activeFileId === 'string') {
            this.publishedActiveFileId = data.activeFileId;
            if (this.state?.storage) this.state.storage.put('publishedActiveFileId', this.publishedActiveFileId).catch(() => {});
          }
          if (this.state?.storage) this.state.storage.put('broadcastState', this.broadcastState).catch(() => { /* non-critical storage write */ });
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'broadcasting',
                files: this.publishedTeacherFiles,
                activeFileId: this.publishedActiveFileId,
              },
              senderId: meta.participantId,
            },
          });
          this.broadcastRaw(stateMsg);
          return;
        } else if (eventName === 'TEACHER_STOP_BROADCAST') {
          this.broadcastState = 'stopped';
          this.publishedTeacherFiles = [];
          this.publishedActiveFileId = '';
          if (this.state?.storage) {
            this.state.storage.put('broadcastState', this.broadcastState).catch(() => {});
            this.state.storage.put('publishedTeacherFiles', []).catch(() => {});
            this.state.storage.put('publishedActiveFileId', '').catch(() => {});
          }
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'stopped',
                files: [],
                activeFileId: '',
              },
              senderId: meta.participantId,
            },
          });
          this.broadcastRaw(stateMsg);
          return;
        } else if (eventName === 'TEACHER_CODE_BROADCAST') {
          if (this.broadcastState !== 'broadcasting') {
            return;
          }
          if (Array.isArray(data?.files)) {
            this.publishedTeacherFiles = data.files;
            this.queueStorageWrite('publishedTeacherFiles');
          } else if (typeof data?.fileId === 'string' && typeof data?.content === 'string') {
            const idx = this.publishedTeacherFiles.findIndex((f) => f?.id === data.fileId);
            if (idx >= 0) {
              this.publishedTeacherFiles[idx] = {
                ...this.publishedTeacherFiles[idx],
                ...(data.fileName ? { name: data.fileName } : {}),
                ...(data.language ? { language: data.language } : {}),
                content: data.content,
              };
            } else {
              this.publishedTeacherFiles.push({
                id: data.fileId,
                name: data.fileName || data.fileId,
                language: data.language || 'typescript',
                content: data.content,
              });
            }
            this.queueStorageWrite('publishedTeacherFiles');
          }
          if (typeof data?.activeFileId === 'string') {
            this.publishedActiveFileId = data.activeFileId;
            this.queueStorageWrite('publishedActiveFileId');
          }
          if (data?.code !== undefined || data?.content !== undefined) {
            this.latestTeacherCode = data?.code !== undefined ? data.code : data.content;
            this.queueStorageWrite('latestTeacherCode');
          }
          const codeData = data && typeof data === 'object'
            ? { ...data, senderId: meta.participantId, actorId: meta.participantId, senderRole: meta.role }
            : { senderId: meta.participantId, actorId: meta.participantId, senderRole: meta.role };
          const codeMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'TEACHER_CODE_UPDATE',
              data: codeData,
              senderId: meta.participantId,
            },
          });
          this.broadcastRaw(codeMsg, senderWs);
          return;
        } else if (eventName === 'GET_BROADCAST_STATE') {
          const isVisible = this.broadcastState === 'broadcasting' || this.broadcastState === 'paused';
          try {
            senderWs.send(
              JSON.stringify({
                version: '1.0',
                messageId: 'evt-' + Date.now(),
                type: 'CLASSROOM_EVENT',
                sessionId: targetSessionId,
                timestamp: Date.now(),
                payload: {
                  eventName: 'BROADCAST_STATE_CHANGED',
                  data: {
                    state: this.broadcastState,
                    files: isVisible ? this.publishedTeacherFiles : [],
                    activeFileId: isVisible ? this.publishedActiveFileId : '',
                  },
                },
              })
            );
          } catch {}
          return;
        } else if (eventName === 'OBSERVE_STUDENT_SUBSCRIBE') {
          const studentId = data?.studentId;
          if (!studentId || typeof studentId !== 'string') return;
          this.observedSubscriptions.set(meta.participantId, studentId);
          const existing = this.studentWorkspaces.get(studentId);
          if (existing) {
            try {
              senderWs.send(
                JSON.stringify({
                  version: '1.0',
                  messageId: 'evt-' + Date.now(),
                  type: 'CLASSROOM_EVENT',
                  sessionId: targetSessionId,
                  timestamp: Date.now(),
                  payload: {
                    eventName: 'STUDENT_WORKSPACE_STREAM',
                    data: {
                      studentId,
                      files: existing.files,
                      activeFileId: existing.activeFileId,
                      timestamp: existing.timestamp,
                    },
                  },
                })
              );
            } catch {}
          }
          // Request fresh workspace snapshot from student in case they have unsaved local edits or haven't typed yet
          const pullMsg = JSON.stringify({
            version: '1.0',
            messageId: 'pull-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              eventName: 'REQUEST_STUDENT_WORKSPACE',
              data: {
                studentId,
                teacherId: meta.participantId,
              },
              senderId: meta.participantId,
            },
          });
          this.sendToUser(studentId, pullMsg);
          this.emitObserveStatusToStudent(studentId, targetSessionId);
          return;
        } else if (eventName === 'OBSERVE_STUDENT_UNSUBSCRIBE') {
          const prevStudent = this.observedSubscriptions.get(meta.participantId);
          this.observedSubscriptions.delete(meta.participantId);
          if (prevStudent) {
            this.emitObserveStatusToStudent(prevStudent, targetSessionId);
          }
          return;
        } else if (eventName === 'STUDENT_WORKSPACE_UPDATE') {
          const studentId = meta.participantId;
          const prevWorkspace = this.studentWorkspaces.get(studentId);
          if (!prevWorkspace && this.studentWorkspaces.size >= DO_MAX_STUDENT_WORKSPACES) {
            const oldestStudent = this.studentWorkspaces.keys().next().value;
            if (oldestStudent !== undefined) {
              this.studentWorkspaces.delete(oldestStudent);
            }
          }
          const clampFile = (f: any) => ({
            id: typeof f?.id === 'string' ? f.id.slice(0, 128) : 'file',
            name: typeof f?.name === 'string' ? f.name.slice(0, 128) : 'file',
            language: typeof f?.language === 'string' ? f.language.slice(0, 32) : 'typescript',
            content: typeof f?.content === 'string' ? f.content.slice(0, DO_MAX_STUDENT_FILE_CHARS) : '',
          });
          let nextFiles: any[];
          if (Array.isArray(data?.files)) {
            nextFiles = data.files.slice(0, DO_MAX_STUDENT_FILES).map(clampFile);
          } else if (typeof data?.fileId === 'string' && typeof data?.content === 'string') {
            const clampedContent = data.content.slice(0, DO_MAX_STUDENT_FILE_CHARS);
            const baseFiles = prevWorkspace?.files ? [...prevWorkspace.files] : [];
            const idx = baseFiles.findIndex((f) => f?.id === data.fileId);
            if (idx >= 0) {
              baseFiles[idx] = {
                ...baseFiles[idx],
                ...(data.fileName ? { name: String(data.fileName).slice(0, 128) } : {}),
                ...(data.language ? { language: String(data.language).slice(0, 32) } : {}),
                content: clampedContent,
              };
            } else if (baseFiles.length < DO_MAX_STUDENT_FILES) {
              baseFiles.push({
                id: data.fileId.slice(0, 128),
                name: String(data.fileName || data.fileId).slice(0, 128),
                language: String(data.language || 'typescript').slice(0, 32),
                content: clampedContent,
              });
            }
            nextFiles = baseFiles;
          } else {
            nextFiles = prevWorkspace?.files || [];
          }
          const activeFileId = typeof data?.activeFileId === 'string' ? data.activeFileId.slice(0, 128) : (prevWorkspace?.activeFileId || '');
          const ts = Date.now();
          this.studentWorkspaces.set(studentId, { files: nextFiles, activeFileId, timestamp: ts });

          const streamMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
            type: 'CLASSROOM_EVENT',
            sessionId: targetSessionId,
            timestamp: ts,
            payload: {
              eventName: 'STUDENT_WORKSPACE_STREAM',
              data: {
                studentId,
                files: nextFiles,
                ...(typeof data?.fileId === 'string' ? { fileId: data.fileId, fileName: data.fileName, language: data.language, content: data.content } : {}),
                activeFileId,
                timestamp: ts,
              },
              senderId: studentId,
            },
          });

          for (const ws of this.getActiveSockets()) {
            if (ws.readyState !== 1) continue;
            const m = this.getSessionMeta(ws);
            if (!m) continue;
            const isInstructor = m.role === 'teacher' || m.role === 'admin';
            if (isInstructor && this.observedSubscriptions.get(m.participantId) === studentId) {
              try {
                ws.send(streamMsg);
              } catch {}
            }
          }
          return;
        } else if (eventName === 'TEACHER_SHARE_OUTPUT') {
          if (data?.output !== undefined) {
            this.publishedOutput = data.output;
            this.latestTeacherOutput = data.output;
            this.queueStorageWrite('latestTeacherOutput');
          }
        }

        if (payload && typeof payload === 'object') {
          if (payload.data && typeof payload.data === 'object') {
            payload.data.senderId = meta.participantId;
            payload.data.actorId = meta.participantId;
            payload.data.senderRole = meta.role;
          }
          payload.senderId = meta.participantId;
        }

        const broadcastEnvelope = JSON.stringify({
          version: '1.0',
          messageId: 'evt-' + (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2)),
          type: 'CLASSROOM_EVENT',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload,
        });

        this.broadcastRaw(broadcastEnvelope, senderWs);
        return;
      }

      default:
        senderWs.send(
          JSON.stringify({
            version: '1.0',
            messageId: 'err-' + Date.now(),
            type: 'PROTOCOL_ERROR',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              code: 'UNSUPPORTED_MESSAGE_TYPE',
              message: `Unsupported live protocol message type: ${String(type || 'unknown')}`,
            },
          })
        );
        return;
    }
  }

  async handleMessage(senderWs: any, meta: SessionAttachment, msg: RealtimeMessage) {
    switch (msg.type) {
      case 'auth': {
        // Re-affirm verified server-derived identity and role (ignore any client-provided role or identity)
        senderWs.send(
          serializeRealtimeMessage({
            type: 'auth_ok',
            classroomId: meta.auth.classroomId,
            roomId: meta.auth.classroomId,
            sequence: this.currentSequence,
            payload: {
              userId: meta.auth.userId,
              name: meta.auth.displayName || meta.name,
              role: meta.auth.role,
              user: meta.auth,
              currentSequence: this.currentSequence,
            },
            timestamp: Date.now(),
          })
        );
        break;
      }

      case 'ping': {
        meta.lastActive = Date.now();
        this.updateSessionMeta(senderWs, meta);
        senderWs.send(
          serializeRealtimeMessage({
            type: 'pong',
            roomId: msg.roomId,
            classroomId: msg.classroomId,
            payload: { clientTimestamp: msg.timestamp, serverTimestamp: Date.now() },
            timestamp: Date.now(),
          })
        );
        break;
      }

      case 'resync_request': {
        const since = typeof msg.payload?.sinceSequence === 'number' ? msg.payload.sinceSequence : (msg.sequence || 0);
        const oldestEvent = this.eventLog.length > 0 ? this.eventLog[0] : null;
        const isBufferOverflow = oldestEvent !== null && since < oldestEvent.sequence && this.eventLog.length >= 100;

        const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
        const missedEvents = this.eventLog.filter((e) => {
          if (e.sequence <= since) return false;
          // Privacy Filter: students must never receive private direct messages of other students
          if (e.type === 'message.created' && (e.payload?.message?.recipientType === 'direct' || e.payload?.message?.recipientType === 'teacher')) {
            const dmSender = e.payload?.message?.senderId || e.actorId;
            const dmRecipient = e.payload?.message?.recipientId;
            return isInstructor || dmSender === meta.auth.userId || dmRecipient === meta.auth.userId;
          }
          // Privacy Filter: students must never receive grades of other students
          if (e.type === 'grade.updated' || e.type === 'submission.graded') {
            const gradeStudentId = e.payload?.submission?.studentId || e.payload?.studentId;
            return isInstructor || gradeStudentId === meta.auth.userId;
          }
          return true;
        });

        senderWs.send(
          serializeRealtimeMessage({
            type: 'resync_response',
            classroomId: meta.auth.classroomId,
            roomId: meta.auth.classroomId,
            sequence: this.currentSequence,
            payload: {
              isFullSnapshot: isBufferOverflow,
              currentSequence: this.currentSequence,
              events: missedEvents,
              sinceSequence: since,
            },
            timestamp: Date.now(),
          })
        );
        break;
      }

      case 'event': {
        const eventData = msg.payload?.event || msg.payload;
        if (!eventData || !eventData.type) return;

        // Duplicate-event protection
        if (eventData.id && this.processedEventIds.has(eventData.id)) {
          senderWs.send(
            serializeRealtimeMessage({
              type: 'ack',
              eventId: eventData.id,
              sequence: eventData.sequence,
              timestamp: Date.now(),
            })
          );
          return;
        }

        // Authorization check for teacher-only events (Strictly from connection.auth.role)
        const teacherOnlyEvents = new Set([
          'announcement.created',
          'announcement.deleted',
          'assignment.published',
          'assignment.updated',
          'assignment.deleted',
          'grade.updated',
          'submission.graded',
          'student.removed',
          'rollcall.started',
          'rollcall.closed',
          'session.started',
          'session.ended',
          'session.created',
          'session.updated',
          'session.recording.started',
          'session.recording.stopped',
          'teacher.code.snapshot',
          'teacher.code.changed',
          'teacher.file.created',
          'teacher.file.updated',
          'teacher.file.deleted',
          'teacher.cursor.updated',
          'teacher.output.created',
          'question.answered',
          'question.pinned',
        ]);

        const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
        if (teacherOnlyEvents.has(eventData.type) && !isInstructor) {
          console.warn(`[Security Alert] Forbidden event attempted: user ${meta.auth.userId} (role: ${meta.auth.role}) tried to emit '${eventData.type}'`);
          senderWs.send(
            serializeRealtimeMessage({
              type: 'error',
              classroomId: meta.auth.classroomId,
              payload: {
                code: 'FORBIDDEN_EVENT',
                message: `Unauthorized: Only instructors can emit '${eventData.type}'.`,
              },
              timestamp: Date.now(),
            })
          );
          return;
        }

        const seq = this.getNextSequence();
        const payloadObj = typeof eventData.payload === 'object' && eventData.payload !== null ? { ...eventData.payload } : {};

        // Actor identity overwrite: Never trust client-provided actorId, senderId, or userId
        if (payloadObj.userId && payloadObj.userId !== meta.auth.userId) {
          console.warn(`[Security Alert] Impersonation prevented: user ${meta.auth.userId} tried to send userId ${payloadObj.userId}`);
          payloadObj.userId = meta.auth.userId;
        }
        if (payloadObj.actorId && payloadObj.actorId !== meta.auth.userId) {
          payloadObj.actorId = meta.auth.userId;
        }
        if (payloadObj.senderId && payloadObj.senderId !== meta.auth.userId) {
          payloadObj.senderId = meta.auth.userId;
        }

        // Direct message privacy: Server derives sender identity authoritatively
        if (eventData.type === 'message.created' && payloadObj.message) {
          payloadObj.message = {
            ...payloadObj.message,
            senderId: meta.auth.userId,
            senderName: meta.auth.displayName,
            senderRole: meta.auth.role,
          };
          if (payloadObj.message.recipientType === 'direct') {
            if (!payloadObj.message.recipientId || typeof payloadObj.message.recipientId !== 'string') {
              senderWs.send(
                serializeRealtimeMessage({
                  type: 'error',
                  classroomId: meta.auth.classroomId,
                  payload: { code: 'INVALID_DM', message: 'Direct message requires a valid recipientId' },
                  timestamp: Date.now(),
                })
              );
              return;
            }
          }
        }

        const fullEvent: ClassroomRealtimeEvent = {
          id: eventData.id || `evt_${Date.now()}_${seq}`,
          classroomId: meta.auth.classroomId,
          sequence: seq,
          type: eventData.type,
          actorId: meta.auth.userId, // Authoritative overwrite
          actorName: meta.auth.displayName, // Authoritative overwrite
          timestamp: Date.now(),
          payload: payloadObj,
        };

        if (fullEvent.type === 'teacher.code.changed' && fullEvent.payload.code !== undefined) {
          this.latestTeacherCode = fullEvent.payload.code;
          if (this.state?.storage) this.state.storage.put('latestTeacherCode', this.latestTeacherCode).catch(() => { /* non-critical storage write; session state recovers on reconnect */ });
        }
        if (fullEvent.type === 'teacher.output.created' && fullEvent.payload.output !== undefined) {
          this.latestTeacherOutput = fullEvent.payload.output;
          if (this.state?.storage) this.state.storage.put('latestTeacherOutput', this.latestTeacherOutput).catch(() => { /* non-critical storage write; session state recovers on reconnect */ });
        }

        this.recordAndStoreEvent(fullEvent);
        this.broadcastEvent(fullEvent);

        senderWs.send(
          serializeRealtimeMessage({
            type: 'ack',
            eventId: fullEvent.id,
            sequence: seq,
            timestamp: Date.now(),
          })
        );
        break;
      }

      case 'doc_sync_step1': {
        const rawDocId = msg.documentId || 'default';
        if (!isSafeYjsDocId(rawDocId)) {
          senderWs.send(
            serializeRealtimeMessage({
              type: 'error',
              classroomId: meta.auth.classroomId,
              payload: { code: 'INVALID_DOC_ID', message: 'Invalid Yjs document identifier.' },
              timestamp: Date.now(),
            })
          );
          return;
        }
        const docId = rawDocId;
        const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
        const canInitialize =
          isInstructor ||
          docId.startsWith(`student:${meta.auth.userId}:`) ||
          docId === `student:${meta.auth.userId}`;
        const initialContent = canInitialize ? msg.payload?.initialContent : undefined;
        const ydoc = this.getYDoc(docId, initialContent);

        let clientVector: Uint8Array | undefined = undefined;
        if (typeof msg.payload?.vector === 'string' && msg.payload.vector.length <= 65536) {
          try {
            clientVector = base64ToUint8Array(msg.payload.vector);
          } catch {
            senderWs.send(
              serializeRealtimeMessage({
                type: 'error',
                classroomId: meta.auth.classroomId,
                payload: { code: 'MALFORMED_CRDT', message: 'Malformed Yjs state vector.' },
                timestamp: Date.now(),
              })
            );
            return;
          }
        }

        const serverUpdate = Y.encodeStateAsUpdate(ydoc, clientVector);
        const serverVector = Y.encodeStateVector(ydoc);

        senderWs.send(
          serializeRealtimeMessage({
            type: 'doc_sync_step2',
            roomId: meta.auth.classroomId,
            documentId: docId,
            clientId: 'server',
            payload: {
              update: uint8ArrayToBase64(serverUpdate),
              vector: uint8ArrayToBase64(serverVector),
            },
            timestamp: Date.now(),
          })
        );
        break;
      }

      case 'doc_sync_step2':
      case 'doc_update': {
        const rawDocId = msg.documentId || 'default';
        if (!isSafeYjsDocId(rawDocId)) {
          senderWs.send(
            serializeRealtimeMessage({
              type: 'error',
              classroomId: meta.auth.classroomId,
              payload: { code: 'INVALID_DOC_ID', message: 'Invalid Yjs document identifier.' },
              timestamp: Date.now(),
            })
          );
          return;
        }
        const docId = rawDocId;
        const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
        const canWriteDoc =
          isInstructor ||
          docId.startsWith(`student:${meta.auth.userId}:`) ||
          docId === `student:${meta.auth.userId}` ||
          docId.startsWith('team:');
        if (!canWriteDoc) {
          senderWs.send(
            serializeRealtimeMessage({
              type: 'error',
              classroomId: meta.auth.classroomId,
              payload: { code: 'FORBIDDEN_DOC_WRITE', message: 'Only instructors can modify shared classroom documents.' },
              timestamp: Date.now(),
            })
          );
          return;
        }

        const ydoc = this.getYDoc(docId);

        if (typeof msg.payload?.update === 'string') {
          if (msg.payload.update.length > 350000) {
            return;
          }
          try {
            const binaryUpdate = base64ToUint8Array(msg.payload.update);
            if (binaryUpdate.length > DO_MAX_CRDT_BYTES) {
              return;
            }
            Y.applyUpdate(ydoc, binaryUpdate, meta.participantId);
          } catch {
            senderWs.send(
              serializeRealtimeMessage({
                type: 'error',
                classroomId: meta.auth.classroomId,
                payload: { code: 'MALFORMED_CRDT', message: 'Malformed Yjs binary update.' },
                timestamp: Date.now(),
              })
            );
            return;
          }

          this.broadcastRaw(
            serializeRealtimeMessage({
              type: 'doc_update',
              roomId: meta.auth.classroomId,
              workspaceId: msg.workspaceId,
              documentId: docId,
              clientId: meta.participantId,
              senderName: meta.auth.displayName,
              payload: { update: msg.payload.update },
              timestamp: Date.now(),
            }),
            senderWs
          );
        }
        break;
      }

      default: {
        senderWs.send(
          serializeRealtimeMessage({
            type: 'error',
            classroomId: meta.auth.classroomId,
            payload: {
              code: 'UNSUPPORTED_MESSAGE_TYPE',
              message: `Unsupported realtime message type: ${String(msg.type || 'unknown')}`,
            },
            timestamp: Date.now(),
          })
        );
        break;
      }
    }
  }

  broadcastEvent(event: ClassroomRealtimeEvent) {
    const isDirectMessage = event.type === 'message.created' && (event.payload?.message?.recipientType === 'direct' || event.payload?.message?.recipientType === 'teacher');
    const recipientId = event.payload?.message?.recipientId;
    const senderId = event.payload?.message?.senderId;

    const isGradeEvent = event.type === 'grade.updated' || event.type === 'submission.graded';
    const gradeStudentId = event.payload?.submission?.studentId || event.payload?.studentId;

    const raw = serializeRealtimeMessage({
      type: 'event',
      classroomId: event.classroomId,
      roomId: event.classroomId,
      sequence: event.sequence,
      eventId: event.id,
      payload: { event },
      timestamp: event.timestamp,
    });

    const sockets = this.getActiveSockets();
    for (const ws of sockets) {
      if (ws.readyState === 1 /* OPEN */) {
        const meta = this.getSessionMeta(ws);
        if (!meta) continue;

        if (isDirectMessage) {
          const isRecipient = meta.auth.userId === recipientId;
          const isSender = meta.auth.userId === senderId;
          const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
          if (!isRecipient && !isSender && !isInstructor) {
            continue;
          }
        }
        if (isGradeEvent) {
          const isTargetStudent = meta.auth.userId === gradeStudentId;
          const isInstructor = meta.auth.role === 'teacher' || meta.auth.role === 'admin';
          if (!isTargetStudent && !isInstructor) {
            continue;
          }
        }
        try {
          ws.send(raw);
        } catch (err) {
          console.warn('[ClassroomRoomDO] Failed to send broadcast message to socket:', err);
        }
      }
    }
  }

  broadcastRaw(raw: string, excludeWs?: any) {
    const sockets = this.getActiveSockets();
    for (const ws of sockets) {
      if (ws !== excludeWs && ws.readyState === 1 /* OPEN */) {
        try {
          ws.send(raw);
        } catch (err) {
          console.warn('[ClassroomRoomDO] Failed to send broadcast message to socket:', err);
        }
      }
    }
  }

  async flushToD1(classroomId: string) {
    if (!this.env?.DB) return;
    try {
      const db = this.env.DB;
      const normId = classroomId.toUpperCase().trim();
      const now = Date.now();
      const stateRaw = JSON.stringify({
        latestTeacherCode: this.latestTeacherCode,
        latestTeacherOutput: this.latestTeacherOutput,
        broadcastState: this.broadcastState,
        publishedTeacherFiles: this.publishedTeacherFiles,
        publishedActiveFileId: this.publishedActiveFileId,
        whiteboardPages: this.whiteboardPages,
        activeSlideIndex: this.activeSlideIndex,
        permissions: this.permissions,
        recentEvents: this.eventLog.slice(-50),
        flushedAt: now,
      });

      const res = await db
        .prepare('UPDATE live_sessions SET state_json = ?, updated_at = ? WHERE classroom_id = ? AND status = ?')
        .bind(stateRaw, now, normId, 'active')
        .run();

      if (!res?.meta?.changes || res.meta.changes === 0) {
        const fallbackId = `sess_${normId}_${now}`;
        await db
          .prepare(`
            INSERT INTO live_sessions (
              id, classroom_id, teacher_id, teacher_name, title, topic, language,
              starter_code, shared_code, is_broadcasting_code, started_at, status,
              state_json, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .bind(
            fallbackId,
            normId,
            'system',
            'Instructor',
            'Live Session',
            'Collaborative Session',
            'typescript',
            this.latestTeacherCode || '',
            this.latestTeacherCode || '',
            1,
            now,
            'active',
            stateRaw,
            now
          )
          .run();
      }
    } catch (e) {
      console.error('[DO FlushToD1 Error]', e);
    }
  }
}
