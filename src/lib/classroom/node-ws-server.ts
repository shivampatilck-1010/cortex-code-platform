import * as Y from 'yjs';
import http from 'http';
import crypto from 'crypto';
import { ClassroomRoomManager } from './room-manager';
import { classroomDb } from './db';
import { realtimeCoordinator, WsClientSession } from './realtime';
import { ClassroomAuth } from './auth';
import {
  RealtimeMessage,
  ClassroomRealtimeEvent,
  parseRealtimeMessage,
  serializeRealtimeMessage,
  base64ToUint8Array,
  uint8ArrayToBase64,
} from './protocol';

declare global {
  var __cortex_node_ws_server: any | undefined;
  var __cortex_node_http_server: any | undefined;
  var __cortex_node_ws_port: number | undefined;
  var __cortex_room_ydocs: Map<string, Map<string, Y.Doc>> | undefined;
  var __cortex_node_ws_state: {
    connectedClients: Set<ClientMeta>;
    roomBroadcastState: Map<string, 'stopped' | 'broadcasting' | 'paused'>;
    roomPublishedTeacherFiles: Map<string, any[]>;
    roomPublishedActiveFileId: Map<string, string>;
    roomObservedSubscriptions: Map<string, Map<string, string>>;
    roomStudentWorkspaces: Map<string, Map<string, { files: any[]; activeFileId: string; timestamp: number }>>;
    roomChatHistory: Map<string, Array<{
      id: string;
      senderId: string;
      senderName: string;
      senderRole: string;
      text: string;
      timestamp: number;
      isAnnouncement?: boolean;
      upvoterIds?: string[];
    }>>;
    roomActivePoll: Map<string, {
      id: string;
      question: string;
      options: Array<{ id: string; label: string; voterIds: string[] }>;
      createdBy: string;
      createdAt: number;
      isOpen: boolean;
    } | null>;
    roomActiveTeacherModule: Map<string, string>;
    roomPermissions: Map<string, Record<string, boolean>>;
    roomBlockedUserIds: Map<string, Set<string>>;
    roomBlockedMicUserIds: Map<string, Set<string>>;
    roomBlockedCameraUserIds: Map<string, Set<string>>;
    roomWhiteboardState: Map<string, { version?: number; activePageIndex: number; pages: any[] }>;
    roomPresentationState: Map<string, { isPresenting: boolean; activeSlideIndex: number; laserActive: boolean; laserPos?: { x: number; y: number }; deck?: any }>;
  } | undefined;
}

import { isSafeYjsDocId } from './security';

const NODE_WS_MAX_YDOCS_PER_ROOM = 64;
const NODE_WS_MAX_DOC_CONTENT_CHARS = 512 * 1024;
const NODE_WS_MAX_CRDT_UPDATE_BYTES = 256 * 1024;

if (!globalThis.__cortex_room_ydocs) {
  globalThis.__cortex_room_ydocs = new Map();
}
const roomYDocs = globalThis.__cortex_room_ydocs;

/**
 * Authoritative server Y.Doc for dual-workspace collaborative coding
 */
export function getServerYDoc(roomId: string, documentId: string, initialContent?: string): Y.Doc {
  const normRoom = roomId.toUpperCase().trim();
  const safeDocId = isSafeYjsDocId(documentId) ? documentId : 'default';
  if (!roomYDocs.has(normRoom)) {
    roomYDocs.set(normRoom, new Map());
  }
  const roomDocs = roomYDocs.get(normRoom)!;
  if (!roomDocs.has(safeDocId)) {
    if (roomDocs.size >= NODE_WS_MAX_YDOCS_PER_ROOM) {
      const oldestKey = roomDocs.keys().next().value;
      if (oldestKey !== undefined) {
        roomDocs.delete(oldestKey);
      }
    }
    const ydoc = new Y.Doc();
    const ytext = ydoc.getText('monaco');
    if (typeof initialContent === 'string' && initialContent.length > 0) {
      ytext.insert(0, initialContent.slice(0, NODE_WS_MAX_DOC_CONTENT_CHARS));
    }
    roomDocs.set(safeDocId, ydoc);
  }
  return roomDocs.get(safeDocId)!;
}

interface ClientMeta {
  ws: any;
  roomId: string;
  classroomId: string;
  participantId: string;
  participantName: string;
  participantRole: string;
  isAlive: boolean;
  msgCount: number;
  windowStart: number;
  joinedAt: number;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  screenStreamId?: string;
  screenTrackId?: string;
  isHandRaised: boolean;
  currentModule: string;
  unregisterRealtime?: () => void;
}

if (!globalThis.__cortex_node_ws_state) {
  globalThis.__cortex_node_ws_state = {
    connectedClients: new Set<ClientMeta>(),
    roomBroadcastState: new Map<string, 'stopped' | 'broadcasting' | 'paused'>(),
    roomPublishedTeacherFiles: new Map<string, any[]>(),
    roomPublishedActiveFileId: new Map<string, string>(),
    roomObservedSubscriptions: new Map<string, Map<string, string>>(),
    roomStudentWorkspaces: new Map<string, Map<string, { files: any[]; activeFileId: string; timestamp: number }>>(),
    roomChatHistory: new Map(),
    roomActivePoll: new Map(),
    roomActiveTeacherModule: new Map<string, string>(),
    roomPermissions: new Map<string, Record<string, boolean>>(),
    roomBlockedUserIds: new Map<string, Set<string>>(),
    roomBlockedMicUserIds: new Map<string, Set<string>>(),
    roomBlockedCameraUserIds: new Map<string, Set<string>>(),
    roomWhiteboardState: new Map(),
    roomPresentationState: new Map(),
  };
}

const {
  connectedClients,
  roomBroadcastState,
  roomPublishedTeacherFiles,
  roomPublishedActiveFileId,
  roomObservedSubscriptions,
  roomStudentWorkspaces,
  roomChatHistory,
  roomActivePoll,
  roomActiveTeacherModule,
  roomPermissions,
  roomBlockedUserIds,
  roomBlockedMicUserIds,
  roomBlockedCameraUserIds,
  roomWhiteboardState,
  roomPresentationState,
} = globalThis.__cortex_node_ws_state;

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

const PLATFORM_TEACHER_EVENTS = new Set([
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
  'media.mute',
  'media.camera_off',
  'media.request_unmute',
  'media.request_camera',
  'media.lock_mic',
  'media.lock_camera',
]);

/**
 * Broadcast message to other clients in the same room with DM privacy protection
 */
export function broadcastToRoom(roomId: string, message: any, excludeClientId?: string) {
  const normRoom = (typeof roomId === 'string' ? roomId : '').toUpperCase().trim();
  const raw = typeof message === 'string' ? message : (
    message.type && typeof message.type === 'string' && message.version === '1.0'
      ? JSON.stringify(message)
      : serializeRealtimeMessage(message)
  );

  const isDirectMessage =
    (message.type === 'event' && message.payload?.event?.type === 'message.created' && message.payload?.event?.payload?.message?.recipientType === 'direct') ||
    (message.payload?.type === 'message.created' && message.payload?.message?.recipientType === 'direct');

  const dmMsg = message.payload?.event?.payload?.message || message.payload?.message;
  const recipientId = dmMsg?.recipientId;
  const senderId = dmMsg?.senderId;

  connectedClients.forEach((client) => {
    if (
      (client.roomId === normRoom || client.classroomId === normRoom) &&
      client.ws.readyState === 1 /* OPEN */
    ) {
      if (isDirectMessage) {
        const isRecipient = client.participantId === recipientId;
        const isSender = client.participantId === senderId;
        const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
        if (!isRecipient && !isSender && !isInstructor) {
          return;
        }
      }
      if (!excludeClientId || client.participantId !== excludeClientId) {
        try {
          client.ws.send(raw);
        } catch (e) {
          console.error('[NodeWSServer] broadcast error', e);
        }
      }
    }
  });
}

/**
 * Helper to safely send a JSON envelope over a WebSocket
 */
function sendJson(ws: any, envelope: any) {
  if (ws && ws.readyState === 1) {
    try {
      ws.send(JSON.stringify(envelope));
    } catch {}
  }
}

/**
 * Helper to send protocol errors
 */
function sendProtocolError(ws: any, code: string, message: string, sessionId: string = 'unknown') {
  sendJson(ws, {
    version: '1.0',
    messageId: 'err-' + crypto.randomUUID(),
    type: 'PROTOCOL_ERROR',
    sessionId,
    timestamp: Date.now(),
    payload: { code, message },
  });
}

/**
 * Ensures the Node.js WebSocket server is started and running on port 3002
 */
export async function ensureNodeWsServer(desiredPort = 3002): Promise<number | null> {
  if (typeof window !== 'undefined') return null;
  if (globalThis.__cortex_node_ws_server && globalThis.__cortex_node_ws_port) {
    try {
      const addr = globalThis.__cortex_node_ws_server.address();
      if (addr) return globalThis.__cortex_node_ws_port;
    } catch {}
  }

  try {
    if (!process.env.WS_NO_BUFFER_UTIL) {
      process.env.WS_NO_BUFFER_UTIL = '1';
    }
    const { WebSocketServer } = await import('ws');

    let actualPort = desiredPort;

    // Create an HTTP server so /health endpoint is available
    const httpServer = http.createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            status: 'ok',
            activeClients: connectedClients.size,
            port: actualPort,
            version: '1.0',
            server: 'cortex-unified-signaling',
          })
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const wss = new WebSocketServer({ server: httpServer, maxPayload: 524288 });
    wss.on('error', () => {});

    await new Promise<void>((resolve, reject) => {
      httpServer.listen(desiredPort, () => {
        actualPort = desiredPort;
        globalThis.__cortex_node_ws_port = actualPort;
        globalThis.__cortex_node_ws_server = wss;
        globalThis.__cortex_node_http_server = httpServer;
        resolve();
      });

      httpServer.on('error', (err: any) => {
        if (err.code === 'EADDRINUSE') {
          // If port 3002 is occupied, pick an ephemeral port
          const fallbackServer = http.createServer((req, res) => {
            if (req.url === '/health') {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ status: 'ok', version: '1.0' }));
              return;
            }
            res.writeHead(404);
            res.end();
          });
          fallbackServer.listen(0, () => {
            const addr = fallbackServer.address();
            actualPort = typeof addr === 'object' && addr?.port ? addr.port : 3003;
            const fallbackWss = new WebSocketServer({ server: fallbackServer, maxPayload: 524288 });
            globalThis.__cortex_node_ws_port = actualPort;
            globalThis.__cortex_node_ws_server = fallbackWss;
            globalThis.__cortex_node_http_server = fallbackServer;
            setupSocketHandlers(fallbackWss);
            resolve();
          });
        } else {
          reject(err);
        }
      });
    });

    setupSocketHandlers(wss);

    // 15s Heartbeat Ping
    const pingInterval = setInterval(() => {
      connectedClients.forEach((client) => {
        if (!client.isAlive) {
          try { client.ws.terminate(); } catch {}
          connectedClients.delete(client);
          return;
        }
        client.isAlive = false;
        try { client.ws.ping(); } catch {}
      });
    }, 15000);

    wss.on('close', () => {
      clearInterval(pingInterval);
    });

    return globalThis.__cortex_node_ws_port || actualPort;
  } catch (err) {
    console.warn('[NodeWSServer] Could not start WebSocket server', err);
    return null;
  }
}

function setupSocketHandlers(wss: any) {
  wss.on('connection', async (ws: any, req: any) => {
    const url = new URL(req.url || '/', 'http://localhost');
    
    // Parse classroom ID from path (e.g., /api/v1/classrooms/CLS-123/ws) or query param
    let pathClassroomId = '';
    const parts = url.pathname.split('/');
    const wsIdx = parts.indexOf('ws');
    if (wsIdx > 0) {
      pathClassroomId = parts[wsIdx - 1];
    }
    const classroomId = (pathClassroomId || url.searchParams.get('classroomId') || url.searchParams.get('roomId') || '').toUpperCase().trim();

    // Client metadata container
    const clientMeta: ClientMeta = {
      ws,
      roomId: classroomId,
      classroomId: classroomId,
      participantId: '',
      participantName: '',
      participantRole: 'student',
      isAlive: true,
      msgCount: 0,
      windowStart: Date.now(),
      joinedAt: Date.now(),
      isMuted: true,
      isVideoOff: true,
      isScreenSharing: false,
      isHandRaised: false,
      currentModule: 'meeting',
    };

    connectedClients.add(clientMeta);

    // Attach WebSocket event handlers synchronously BEFORE any awaits or SERVER_HELLO
    // so early frames like JOIN_CLASSROOM are never missed during async auth lookups.
    ws.on('pong', () => {
      clientMeta.isAlive = true;
    });

    ws.on('message', (data: any) => {
      try {
        const now = Date.now();
        if (now - clientMeta.windowStart > 1000) {
          clientMeta.windowStart = now;
          clientMeta.msgCount = 0;
        }
        clientMeta.msgCount++;
        if (clientMeta.msgCount > 500) {
          sendProtocolError(ws, 'RATE_LIMITED', 'Message rate limit exceeded. Please throttle sending.', clientMeta.classroomId || 'system');
          return;
        }

        const rawStr = data.toString('utf-8');
        let parsed: any = null;
        try {
          parsed = JSON.parse(rawStr);
        } catch {
          sendProtocolError(ws, 'MALFORMED_JSON', 'Could not parse message as JSON', clientMeta.classroomId || 'system');
          return;
        }

        handleClientMessage(clientMeta, parsed);
      } catch (err) {
        console.error('[NodeWSServer] Message error', err);
      }
    });

    ws.on('close', () => {
      connectedClients.delete(clientMeta);
      if (clientMeta.classroomId && clientMeta.participantId) {
        const stillOnline = Array.from(connectedClients).some(
          (other) => other.classroomId === clientMeta.classroomId && other.participantId === clientMeta.participantId
        );
        if (!stillOnline) {
          const obsMap = roomObservedSubscriptions.get(clientMeta.classroomId);
          const prevStudent = obsMap?.get(clientMeta.participantId);
          obsMap?.delete(clientMeta.participantId);
          if (prevStudent) {
            let stillObserved = false;
            obsMap?.forEach((target) => {
              if (target === prevStudent) stillObserved = true;
            });
            const statusMsg = JSON.stringify({
              version: '1.0',
              messageId: 'obs-' + Date.now(),
              type: 'CLASSROOM_EVENT',
              sessionId: clientMeta.classroomId,
              timestamp: Date.now(),
              payload: {
                eventName: 'OBSERVE_STATUS_CHANGED',
                data: { studentId: prevStudent, isObserved: stillObserved },
              },
            });
            connectedClients.forEach((other) => {
              if (
                (other.classroomId === clientMeta.classroomId || other.roomId === clientMeta.classroomId) &&
                other.participantId === prevStudent &&
                other.ws.readyState === 1
              ) {
                try { other.ws.send(statusMsg); } catch {}
              }
            });
          }
        }
      }
      if (clientMeta.unregisterRealtime) {
        clientMeta.unregisterRealtime();
      }

      if (clientMeta.classroomId && clientMeta.participantId) {
        realtimeCoordinator.broadcast(
          clientMeta.classroomId,
          'student.left',
          {
            userId: clientMeta.participantId,
            userName: clientMeta.participantName,
            onlineCount: realtimeCoordinator.getOnlineCount(clientMeta.classroomId),
          },
          { id: clientMeta.participantId, name: clientMeta.participantName }
        );

        const leaveMsg = JSON.stringify({
          version: '1.0',
          messageId: 'leave-' + crypto.randomUUID(),
          type: 'PARTICIPANT_LEFT',
          sessionId: clientMeta.classroomId,
          timestamp: Date.now(),
          payload: {
            participantId: clientMeta.participantId,
            name: clientMeta.participantName,
          },
        });

        connectedClients.forEach((other) => {
          if (
            other !== clientMeta &&
            (other.classroomId === clientMeta.classroomId || other.roomId === clientMeta.classroomId) &&
            other.ws.readyState === 1
          ) {
            try { other.ws.send(leaveMsg); } catch {}
          }
        });
      }
    });

    ws.on('error', (err: any) => {
      console.error('[NodeWSServer] Socket error', err);
    });

    // Immediately emit SERVER_HELLO handshake (supports Live Class protocol)
    sendJson(ws, {
      version: '1.0',
      messageId: 'hello-' + crypto.randomUUID(),
      type: 'SERVER_HELLO',
      sessionId: classroomId || 'system',
      timestamp: Date.now(),
      payload: {
        serverVersion: '1.0',
        protocol: '1.0',
        connectionId: 'conn_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8),
        serverTime: Date.now(),
      },
    });

    // If pre-authenticated via cookie or query token in URL, complete platform handshake
    if (classroomId) {
      let user = await ClassroomAuth.authenticateRequest(req);
      if (!user) {
        const token = url.searchParams.get('token') || (typeof req.headers?.authorization === 'string' ? req.headers.authorization.replace(/^Bearer\s+/i, '') : null);
        if (token) {
          const verified = ClassroomAuth.verifyLiveSessionToken(token, { expectedClassroomId: classroomId });
          if (verified) {
            const isGuestToken =
              verified.userId.startsWith('guest_') ||
              (verified.userEmail || '').endsWith('@guest.cortex.edu');
            if (!isGuestToken) {
              const dbUser = await classroomDb.getUser(verified.userId);
              if (dbUser && dbUser.status === 'active') {
                user = { ...dbUser, scopedClassroomId: verified.classroomId };
              }
            } else {
              user = {
                id: verified.userId,
                name: verified.userName || 'Guest Student',
                email: verified.userEmail || `${verified.userId}@guest.cortex.edu`,
                role: 'student',
                status: 'active',
                isGuest: true,
                scopedClassroomId: verified.classroomId,
                createdAt: verified.issuedAt,
                updatedAt: verified.issuedAt,
              };
            }
          }
        }
      }

      if (user) {
        const membership = await ClassroomAuth.verifyClassroomMembership(user, classroomId);
        if (membership.authorized && membership.role) {
          clientMeta.participantId = user.id;
          clientMeta.participantName = user.name;
          clientMeta.participantRole = membership.role;

          // Register with RealtimeCoordinator
          const session: WsClientSession = {
            id: 'ws_' + user.id + '_' + Date.now(),
            userId: user.id,
            userName: user.name,
            role: membership.role,
            classroomId,
            send: (raw: string) => {
              if (ws.readyState === 1) {
                try { ws.send(raw); } catch {}
              }
            },
            isAlive: true,
            lastActive: Date.now(),
          };
          clientMeta.unregisterRealtime = await realtimeCoordinator.registerWsClient(classroomId, session);

          // Initial platform auth_ok
          const currentSeq = (await classroomDb.getNextEventSequence(classroomId)) - 1;
          const members = await classroomDb.listMembers(classroomId);
          ws.send(
            serializeRealtimeMessage({
              type: 'auth_ok',
              classroomId,
              sequence: Math.max(0, currentSeq),
              payload: {
                currentSequence: Math.max(0, currentSeq),
                userId: user.id,
                role: membership.role,
                members: members.map((m) => ({
                  id: m.userId,
                  name: m.userName,
                  role: m.role,
                  isOnline: m.isOnline,
                })),
                onlineCount: realtimeCoordinator.getOnlineCount(classroomId),
              },
              timestamp: Date.now(),
            })
          );
        }
      }
    }
  });
}

export function getNodeWsPort(): number | null {
  return globalThis.__cortex_node_ws_port || null;
}

/**
 * Handle incoming parsed message from WebSocket client
 */
async function handleClientMessage(client: ClientMeta, msg: any) {
  // --- 1. Live Class Protocol Envelope Branch ---
  if (msg && msg.version === '1.0') {
    const { type, sessionId, payload, messageId } = msg;
    const targetSessionId = (sessionId || client.classroomId || '').toUpperCase().trim();

    switch (type) {
      case 'PING': {
        sendJson(client.ws, {
          version: '1.0',
          messageId: 'pong-' + crypto.randomUUID(),
          type: 'PONG',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload: { echo: payload?.echo || Date.now() },
        });
        return;
      }

      case 'JOIN_CLASSROOM': {
        const { requestedRole, participantName, joinToken } = payload || {};

        if (!targetSessionId) {
          sendProtocolError(client.ws, 'INVALID_SESSION', 'Missing or empty sessionId', 'system');
          return;
        }

        // Validate presence of joinToken
        if (!joinToken || typeof joinToken !== 'string') {
          sendJson(client.ws, {
            version: '1.0',
            messageId: 'rej-' + crypto.randomUUID(),
            type: 'JOIN_REJECTED',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              code: 'UNAUTHORIZED',
              reason: 'Missing live session token. Client must authenticate first.',
            },
          });
          return;
        }

        // Cryptographically verify token and context binding
        const verified = ClassroomAuth.verifyLiveSessionToken(joinToken, {
          expectedClassroomId: targetSessionId,
        });

        if (!verified) {
          sendJson(client.ws, {
            version: '1.0',
            messageId: 'rej-' + crypto.randomUUID(),
            type: 'JOIN_REJECTED',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              code: 'INVALID_TOKEN',
              reason: 'Live session token is invalid, expired, or not bound to this classroom.',
            },
          });
          return;
        }

        // Enforce active DB membership & classroom authorization (never trust stale token alone)
        const isGuestToken =
          verified.userId.startsWith('guest_') ||
          (verified.userEmail || '').endsWith('@guest.cortex.edu');
        let resolvedUser: any = null;
        if (!isGuestToken) {
          const dbUser = await classroomDb.getUser(verified.userId);
          if (dbUser && dbUser.status === 'active') {
            resolvedUser = { ...dbUser, scopedClassroomId: verified.classroomId };
          }
        } else {
          resolvedUser = {
            id: verified.userId,
            name: verified.userName || 'Guest Student',
            email: verified.userEmail || `${verified.userId}@guest.cortex.edu`,
            role: 'student',
            status: 'active',
            isGuest: true,
            scopedClassroomId: verified.classroomId,
            createdAt: verified.issuedAt,
            updatedAt: verified.issuedAt,
          };
        }

        const membership = resolvedUser
          ? await ClassroomAuth.verifyClassroomMembership(resolvedUser, targetSessionId)
          : { authorized: false, error: 'Account unavailable' };

        if (!membership.authorized || !membership.role) {
          sendJson(client.ws, {
            version: '1.0',
            messageId: 'rej-' + crypto.randomUUID(),
            type: 'JOIN_REJECTED',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              code: 'FORBIDDEN_NOT_MEMBER',
              reason: membership.error || 'You are not authorized to join this live classroom.',
            },
          });
          try {
            client.ws.close(4003, 'Forbidden');
          } catch {}
          return;
        }

        // Authoritative role assignment derived strictly from database membership
        const authoritativeRole: 'teacher' | 'student' =
          membership.role === 'teacher' || membership.role === 'admin' ? 'teacher' : 'student';
        const participantId = resolvedUser.id;
        const blockedUsers = roomBlockedUserIds.get(targetSessionId);
        if (authoritativeRole !== 'teacher' && blockedUsers?.has(participantId)) {
          sendJson(client.ws, {
            version: '1.0',
            messageId: 'rej-' + crypto.randomUUID(),
            type: 'JOIN_REJECTED',
            sessionId: targetSessionId,
            timestamp: Date.now(),
            payload: {
              code: 'BLOCKED_BY_HOST',
              reason: 'You were removed and blocked from this live session by the instructor.',
            },
          });
          try {
            client.ws.close(4003, 'Blocked by instructor');
          } catch {}
          return;
        }

        const finalName = (participantName && typeof participantName === 'string' && participantName.trim())
          ? participantName.trim().slice(0, 50)
          : verified.userName || 'Participant';

        client.classroomId = targetSessionId;
        client.roomId = targetSessionId;
        client.participantId = participantId;
        client.participantRole = authoritativeRole;
        client.participantName = finalName;
        if (typeof payload?.isMuted === 'boolean') client.isMuted = payload.isMuted;
        if (typeof payload?.isVideoOff === 'boolean') client.isVideoOff = payload.isVideoOff;
        if (typeof payload?.isScreenSharing === 'boolean') client.isScreenSharing = payload.isScreenSharing;
        const joinPerms = roomPermissions.get(targetSessionId) || {};
        if (authoritativeRole !== 'teacher') {
          if (joinPerms.allowStudentMicrophone === false || roomBlockedMicUserIds.get(targetSessionId)?.has(participantId)) {
            client.isMuted = true;
          }
          if (joinPerms.allowStudentCamera === false || roomBlockedCameraUserIds.get(targetSessionId)?.has(participantId)) {
            client.isVideoOff = true;
          }
          if (joinPerms.allowStudentScreenShare === false) {
            client.isScreenSharing = false;
          }
        }
        if (typeof payload?.isHandRaised === 'boolean') client.isHandRaised = payload.isHandRaised;
        if (typeof payload?.currentModule === 'string') client.currentModule = payload.currentModule.slice(0, 64);

        // Build list of active participants in the room
        const activeParticipants = Array.from(connectedClients)
          .filter((c) => (c.classroomId === targetSessionId || c.roomId === targetSessionId) && c.ws.readyState === 1 && c.participantId)
          .map((c) => ({
            id: c.participantId,
            name: c.participantName,
            role: c.participantRole,
            connectedAt: c.joinedAt,
            isMuted: c.isMuted,
            isVideoOff: c.isVideoOff,
            isScreenSharing: c.isScreenSharing,
            screenStreamId: c.screenStreamId,
            screenTrackId: c.screenTrackId,
            isHandRaised: c.isHandRaised,
            currentModule: c.currentModule,
          }));

        // Send JOIN_ACCEPTED to caller
        sendJson(client.ws, {
          version: '1.0',
          messageId: 'acc-' + crypto.randomUUID(),
          type: 'JOIN_ACCEPTED',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload: {
            assignedParticipantId: participantId,
            assignedRole: authoritativeRole,
            sessionId: targetSessionId,
            activeParticipants,
          },
        });

        // Current broadcast state synchronization
        const bState = roomBroadcastState.get(targetSessionId) || 'stopped';
        const pubFiles = roomPublishedTeacherFiles.get(targetSessionId) || [];
        const pubFileId = roomPublishedActiveFileId.get(targetSessionId) || '';
        const roomPerms = {
          allowStudentMicrophone: true,
          allowStudentCamera: true,
          allowStudentScreenShare: false,
          allowMultipleScreenShares: true,
          allowStudentWhiteboard: false,
          allowStudentChat: true,
          allowIndependentMode: false,
          ...(roomPermissions.get(targetSessionId) || {}),
        };

        // Send SESSION_HYDRATION_SNAPSHOT for late joiners
        sendJson(client.ws, {
          version: '1.0',
          messageId: 'snap-' + Date.now(),
          type: 'SESSION_HYDRATION_SNAPSHOT',
          sessionId: targetSessionId,
          senderId: 'server',
          timestamp: Date.now(),
          payload: {
            sessionId: targetSessionId,
            sequence: 0,
            timestamp: Date.now(),
            code: {
              broadcastState: bState,
              activeFileId: pubFileId,
              files: (bState === 'broadcasting' || bState === 'paused') ? pubFiles : [],
              output: null,
            },
            whiteboard: {
              version: roomWhiteboardState.get(targetSessionId)?.version ?? 0,
              activePageIndex: roomWhiteboardState.get(targetSessionId)?.activePageIndex ?? 0,
              pages: roomWhiteboardState.get(targetSessionId)?.pages ?? [],
            },
            presentation: roomPresentationState.get(targetSessionId) ?? {
              isPresenting: false,
              activeSlideIndex: 0,
              laserActive: false,
            },
            presence: {
              activeParticipants: activeParticipants.map((ap) => ({
                userId: ap.id,
                name: ap.name,
                role: ap.role,
                connectedAt: ap.connectedAt,
                isMuted: ap.isMuted,
                isVideoOff: ap.isVideoOff,
                isScreenSharing: ap.isScreenSharing,
                screenStreamId: ap.screenStreamId,
                screenTrackId: ap.screenTrackId,
                isHandRaised: ap.isHandRaised,
                currentModule: ap.currentModule,
                connectionStatus: 'connected',
              })),
            },
            permissions: roomPerms,
            chatMessages: (roomChatHistory.get(targetSessionId) || []).slice(-50),
            activePoll: roomActivePoll.get(targetSessionId) ?? null,
            activeTeacherModule: roomActiveTeacherModule.get(targetSessionId) || 'meeting',
            blockedMicUserIds: Array.from(roomBlockedMicUserIds.get(targetSessionId) || []),
            blockedCameraUserIds: Array.from(roomBlockedCameraUserIds.get(targetSessionId) || []),
          },
        });

        sendJson(client.ws, {
          version: '1.0',
          messageId: 'bcast-init-' + Date.now(),
          type: 'CLASSROOM_EVENT',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload: {
            eventName: 'BROADCAST_STATE_CHANGED',
            data: {
              state: bState,
              files: (bState === 'broadcasting' || bState === 'paused') ? pubFiles : [],
              activeFileId: (bState === 'broadcasting' || bState === 'paused') ? pubFileId : '',
            },
          },
        });

        // Broadcast PARTICIPANT_JOINED to other clients
        const joinNotice = JSON.stringify({
          version: '1.0',
          messageId: 'join-' + crypto.randomUUID(),
          type: 'PARTICIPANT_JOINED',
          sessionId: targetSessionId,
          timestamp: Date.now(),
          payload: {
            participant: {
              id: participantId,
              name: finalName,
              role: authoritativeRole,
              isMuted: client.isMuted,
              isVideoOff: client.isVideoOff,
              isScreenSharing: client.isScreenSharing,
              screenStreamId: client.screenStreamId,
              screenTrackId: client.screenTrackId,
              isHandRaised: client.isHandRaised,
              currentModule: client.currentModule,
            },
          },
        });

        connectedClients.forEach((other) => {
          if (
            other !== client &&
            (other.classroomId === targetSessionId || other.roomId === targetSessionId) &&
            other.ws.readyState === 1
          ) {
            try { other.ws.send(joinNotice); } catch {}
          }
        });

        return;
      }

      case 'CLASSROOM_EVENT': {
        // Enforce that client has authenticated and joined
        if (!client.participantId || !client.classroomId) {
          sendProtocolError(client.ws, 'NOT_JOINED', 'Client must join a classroom before sending events', targetSessionId || 'system');
          return;
        }

        // Enforce room isolation: cannot emit event into different classroom
        if (targetSessionId && targetSessionId !== client.classroomId) {
          sendProtocolError(client.ws, 'CROSS_CLASSROOM_FORBIDDEN', 'Cross-classroom event broadcast is prohibited', client.classroomId);
          return;
        }

        const eventName = payload?.eventName;
        const requiresTeacher = Boolean(payload?.requiresTeacher);
        const isModerationEvent = requiresTeacher || (typeof eventName === 'string' && TEACHER_MODERATION_EVENTS.has(eventName));

        // Enforce teacher-only moderation authorization on server
        if (isModerationEvent) {
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          if (!isInstructor) {
            sendProtocolError(
              client.ws,
              'FORBIDDEN_EVENT',
              'Unauthorized: Only instructors are permitted to emit moderation event: ' + eventName,
              client.classroomId
            );
            return;
          }
        }

        // Authoritatively overwrite spoofed sender identities in event payload
        if (payload && typeof payload === 'object') {
          if (payload.data && typeof payload.data === 'object') {
            payload.data.senderId = client.participantId;
            payload.data.actorId = client.participantId;
            payload.data.senderRole = client.participantRole;
          }
          payload.senderId = client.participantId;
        }

        // Handle Workspace Broadcast Operations
        const roomKey = client.classroomId;
        if (eventName === 'TEACHER_START_BROADCAST') {
          roomBroadcastState.set(roomKey, 'broadcasting');
          const files = payload.data?.files || [];
          const activeFileId = payload.data?.activeFileId || '';
          roomPublishedTeacherFiles.set(roomKey, files);
          roomPublishedActiveFileId.set(roomKey, activeFileId);

          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'broadcasting',
                files,
                activeFileId,
                teacherId: client.participantId,
                teacherName: client.participantName,
              },
            },
          });
          connectedClients.forEach((other) => {
            if ((other.classroomId === roomKey || other.roomId === roomKey) && other.ws.readyState === 1) {
              try { other.ws.send(stateMsg); } catch {}
            }
          });
          return;
        }

        if (eventName === 'TEACHER_PAUSE_BROADCAST') {
          roomBroadcastState.set(roomKey, 'paused');
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'paused',
              },
            },
          });
          connectedClients.forEach((other) => {
            if ((other.classroomId === roomKey || other.roomId === roomKey) && other.ws.readyState === 1) {
              try { other.ws.send(stateMsg); } catch {}
            }
          });
          return;
        }

        if (eventName === 'TEACHER_RESUME_BROADCAST') {
          roomBroadcastState.set(roomKey, 'broadcasting');
          const files = Array.isArray(payload.data?.files)
            ? payload.data.files
            : roomPublishedTeacherFiles.get(roomKey) || [];
          const activeFileId = typeof payload.data?.activeFileId === 'string'
            ? payload.data.activeFileId
            : roomPublishedActiveFileId.get(roomKey) || '';
          roomPublishedTeacherFiles.set(roomKey, files);
          roomPublishedActiveFileId.set(roomKey, activeFileId);
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'broadcasting',
                files,
                activeFileId,
              },
            },
          });
          connectedClients.forEach((other) => {
            if ((other.classroomId === roomKey || other.roomId === roomKey) && other.ws.readyState === 1) {
              try { other.ws.send(stateMsg); } catch {}
            }
          });
          return;
        }

        if (eventName === 'TEACHER_STOP_BROADCAST') {
          roomBroadcastState.set(roomKey, 'stopped');
          roomPublishedTeacherFiles.set(roomKey, []);
          roomPublishedActiveFileId.set(roomKey, '');
          const stateMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: 'stopped',
                files: [],
                activeFileId: '',
              },
            },
          });
          connectedClients.forEach((other) => {
            if ((other.classroomId === roomKey || other.roomId === roomKey) && other.ws.readyState === 1) {
              try { other.ws.send(stateMsg); } catch {}
            }
          });
          return;
        }

        if (eventName === 'TEACHER_CODE_BROADCAST') {
          const bState = roomBroadcastState.get(roomKey) || 'stopped';
          if (bState !== 'broadcasting') {
            return;
          }
          if (Array.isArray(payload.data?.files)) {
            roomPublishedTeacherFiles.set(roomKey, payload.data.files);
          } else if (typeof payload.data?.fileId === 'string' && typeof payload.data?.content === 'string') {
            const current = [...(roomPublishedTeacherFiles.get(roomKey) || [])];
            const idx = current.findIndex((f: any) => f?.id === payload.data.fileId);
            if (idx >= 0) {
              current[idx] = {
                ...current[idx],
                ...(payload.data.fileName ? { name: payload.data.fileName } : {}),
                ...(payload.data.language ? { language: payload.data.language } : {}),
                content: payload.data.content,
              };
            } else {
              current.push({
                id: payload.data.fileId,
                name: payload.data.fileName || payload.data.fileId,
                language: payload.data.language || 'typescript',
                content: payload.data.content,
              });
            }
            roomPublishedTeacherFiles.set(roomKey, current);
          }
          if (payload.data?.activeFileId) {
            roomPublishedActiveFileId.set(roomKey, payload.data.activeFileId);
          }
          const codeMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'TEACHER_CODE_UPDATE',
              data: payload.data,
            },
          });
          connectedClients.forEach((other) => {
            if (other !== client && (other.classroomId === roomKey || other.roomId === roomKey) && other.ws.readyState === 1) {
              try { other.ws.send(codeMsg); } catch {}
            }
          });
          return;
        }

        if (eventName === 'GET_BROADCAST_STATE') {
          const bState = roomBroadcastState.get(roomKey) || 'stopped';
          const pubFiles = roomPublishedTeacherFiles.get(roomKey) || [];
          const pubFileId = roomPublishedActiveFileId.get(roomKey) || '';
          sendJson(client.ws, {
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'BROADCAST_STATE_CHANGED',
              data: {
                state: bState,
                files: (bState === 'broadcasting' || bState === 'paused') ? pubFiles : [],
                activeFileId: (bState === 'broadcasting' || bState === 'paused') ? pubFileId : '',
              },
            },
          });
          return;
        }

        // Handle Student Observation Operations
        if (!roomObservedSubscriptions.has(roomKey)) {
          roomObservedSubscriptions.set(roomKey, new Map());
        }
        if (!roomStudentWorkspaces.has(roomKey)) {
          roomStudentWorkspaces.set(roomKey, new Map());
        }
        const roomObsMap = roomObservedSubscriptions.get(roomKey)!;
        const roomWorkspaces = roomStudentWorkspaces.get(roomKey)!;

        if (eventName === 'OBSERVE_STUDENT_SUBSCRIBE') {
          const studentId = payload.data?.studentId;
          if (!studentId) return;
          roomObsMap.set(client.participantId, studentId);
          const existing = roomWorkspaces.get(studentId);
          if (existing) {
            sendJson(client.ws, {
              version: '1.0',
              messageId: 'evt-' + Date.now(),
              type: 'CLASSROOM_EVENT',
              sessionId: roomKey,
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
            });
          }
          // Pull fresh snapshot directly from student socket
          const pullMsg = JSON.stringify({
            version: '1.0',
            messageId: 'pull-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'REQUEST_STUDENT_WORKSPACE',
              data: {
                studentId,
                teacherId: client.participantId,
              },
              senderId: client.participantId,
            },
          });
          connectedClients.forEach((other) => {
            if (
              (other.classroomId === roomKey || other.roomId === roomKey) &&
              other.participantId === studentId &&
              other.ws.readyState === 1
            ) {
              try {
                other.ws.send(pullMsg);
                other.ws.send(
                  JSON.stringify({
                    version: '1.0',
                    messageId: 'obs-' + Date.now(),
                    type: 'CLASSROOM_EVENT',
                    sessionId: roomKey,
                    timestamp: Date.now(),
                    payload: {
                      eventName: 'OBSERVE_STATUS_CHANGED',
                      data: { studentId, isObserved: true },
                    },
                  })
                );
              } catch {}
            }
          });
          return;
        }

        if (eventName === 'OBSERVE_STUDENT_UNSUBSCRIBE') {
          const prevStudent = roomObsMap.get(client.participantId);
          roomObsMap.delete(client.participantId);
          if (prevStudent) {
            let stillObserved = false;
            roomObsMap.forEach((target) => {
              if (target === prevStudent) stillObserved = true;
            });
            const obsMsg = JSON.stringify({
              version: '1.0',
              messageId: 'obs-' + Date.now(),
              type: 'CLASSROOM_EVENT',
              sessionId: roomKey,
              timestamp: Date.now(),
              payload: {
                eventName: 'OBSERVE_STATUS_CHANGED',
                data: { studentId: prevStudent, isObserved: stillObserved },
              },
            });
            connectedClients.forEach((other) => {
              if (
                (other.classroomId === roomKey || other.roomId === roomKey) &&
                other.participantId === prevStudent &&
                other.ws.readyState === 1
              ) {
                try { other.ws.send(obsMsg); } catch {}
              }
            });
          }
          return;
        }

        if (eventName === 'STUDENT_WORKSPACE_UPDATE') {
          const studentId = client.participantId;
          const prevWs = roomWorkspaces.get(studentId);
          let files: any[];
          if (Array.isArray(payload.data?.files)) {
            files = payload.data.files;
          } else if (typeof payload.data?.fileId === 'string' && typeof payload.data?.content === 'string') {
            const base = prevWs?.files ? [...prevWs.files] : [];
            const idx = base.findIndex((f: any) => f?.id === payload.data.fileId);
            if (idx >= 0) {
              base[idx] = {
                ...base[idx],
                ...(payload.data.fileName ? { name: payload.data.fileName } : {}),
                ...(payload.data.language ? { language: payload.data.language } : {}),
                content: payload.data.content,
              };
            } else {
              base.push({
                id: payload.data.fileId,
                name: payload.data.fileName || payload.data.fileId,
                language: payload.data.language || 'typescript',
                content: payload.data.content,
              });
            }
            files = base;
          } else {
            files = prevWs?.files || [];
          }
          const activeFileId = payload.data?.activeFileId || prevWs?.activeFileId || '';
          roomWorkspaces.set(studentId, { files, activeFileId, timestamp: Date.now() });

          const streamMsg = JSON.stringify({
            version: '1.0',
            messageId: 'evt-' + Date.now(),
            type: 'CLASSROOM_EVENT',
            sessionId: roomKey,
            timestamp: Date.now(),
            payload: {
              eventName: 'STUDENT_WORKSPACE_STREAM',
              data: {
                studentId,
                files,
                ...(typeof payload.data?.fileId === 'string'
                  ? {
                      fileId: payload.data.fileId,
                      fileName: payload.data.fileName,
                      language: payload.data.language,
                      content: payload.data.content,
                    }
                  : {}),
                activeFileId,
                timestamp: Date.now(),
              },
            },
          });

          connectedClients.forEach((other) => {
            if (
              (other.classroomId === roomKey || other.roomId === roomKey) &&
              (other.participantRole === 'teacher' || other.participantRole === 'admin') &&
              other.ws.readyState === 1
            ) {
              if (roomObsMap.get(other.participantId) === studentId) {
                try { other.ws.send(streamMsg); } catch {}
              }
            }
          });
          return;
        }

        // Targeted unicast routing for WebRTC signaling
        if (eventName === 'WEBRTC_OFFER' || eventName === 'WEBRTC_ANSWER' || eventName === 'WEBRTC_ICE_CANDIDATE') {
          const targetUserId = payload?.data?.targetUserId || payload?.targetUserId;
          if (targetUserId && typeof targetUserId === 'string' && targetUserId !== client.participantId) {
            const unicastEnvelope = JSON.stringify({
              version: '1.0',
              messageId: 'sig-' + crypto.randomUUID(),
              type: 'CLASSROOM_EVENT',
              sessionId: client.classroomId,
              senderId: client.participantId,
              senderRole: client.participantRole,
              timestamp: Date.now(),
              payload,
            });
            connectedClients.forEach((other) => {
              if (
                other.participantId === targetUserId &&
                (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
                other.ws.readyState === 1
              ) {
                try { other.ws.send(unicastEnvelope); } catch {}
              }
            });
          }
          return;
        }

        // Track live presence media state and chat history
        if (eventName === 'PARTICIPANT_MEDIA_CHANGED' && payload?.data) {
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          const curPerms = roomPermissions.get(client.classroomId) || {};
          if (typeof payload.data.isMuted === 'boolean') {
            client.isMuted = !isInstructor && (curPerms.allowStudentMicrophone === false || roomBlockedMicUserIds.get(client.classroomId)?.has(client.participantId))
              ? true
              : payload.data.isMuted;
            payload.data.isMuted = client.isMuted;
          }
          if (typeof payload.data.isVideoOff === 'boolean') {
            client.isVideoOff = !isInstructor && (curPerms.allowStudentCamera === false || roomBlockedCameraUserIds.get(client.classroomId)?.has(client.participantId))
              ? true
              : payload.data.isVideoOff;
            payload.data.isVideoOff = client.isVideoOff;
          }
          if (typeof payload.data.isScreenSharing === 'boolean') {
            client.isScreenSharing = !isInstructor && curPerms.allowStudentScreenShare === false
              ? false
              : payload.data.isScreenSharing;
            payload.data.isScreenSharing = client.isScreenSharing;
          }
          if (typeof payload.data.isHandRaised === 'boolean') client.isHandRaised = payload.data.isHandRaised;
        } else if (eventName === 'TEACHER_MUTE_STUDENT' && payload?.data?.targetStudentId) {
          connectedClients.forEach((other) => {
            if ((other.classroomId === client.classroomId || other.roomId === client.classroomId) && other.participantId === payload.data.targetStudentId) {
              other.isMuted = true;
            }
          });
        } else if (eventName === 'TEACHER_STOP_CAMERA' && payload?.data?.targetStudentId) {
          connectedClients.forEach((other) => {
            if ((other.classroomId === client.classroomId || other.roomId === client.classroomId) && other.participantId === payload.data.targetStudentId) {
              other.isVideoOff = true;
            }
          });
        } else if (eventName === 'TEACHER_STOP_SCREEN_SHARE' && payload?.data?.targetStudentId) {
          connectedClients.forEach((other) => {
            if ((other.classroomId === client.classroomId || other.roomId === client.classroomId) && other.participantId === payload.data.targetStudentId) {
              other.isScreenSharing = false;
              delete other.screenStreamId;
              delete other.screenTrackId;
            }
          });
        } else if (eventName === 'TEACHER_BLOCK_STUDENT_MIC' && payload?.data?.targetStudentId) {
          const set = roomBlockedMicUserIds.get(client.classroomId) || new Set<string>();
          set.add(payload.data.targetStudentId);
          roomBlockedMicUserIds.set(client.classroomId, set);
          connectedClients.forEach((other) => {
            if ((other.classroomId === client.classroomId || other.roomId === client.classroomId) && other.participantId === payload.data.targetStudentId) {
              other.isMuted = true;
            }
          });
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_MIC' && payload?.data?.targetStudentId) {
          roomBlockedMicUserIds.get(client.classroomId)?.delete(payload.data.targetStudentId);
        } else if (eventName === 'TEACHER_BLOCK_STUDENT_CAMERA' && payload?.data?.targetStudentId) {
          const set = roomBlockedCameraUserIds.get(client.classroomId) || new Set<string>();
          set.add(payload.data.targetStudentId);
          roomBlockedCameraUserIds.set(client.classroomId, set);
          connectedClients.forEach((other) => {
            if ((other.classroomId === client.classroomId || other.roomId === client.classroomId) && other.participantId === payload.data.targetStudentId) {
              other.isVideoOff = true;
            }
          });
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_CAMERA' && payload?.data?.targetStudentId) {
          roomBlockedCameraUserIds.get(client.classroomId)?.delete(payload.data.targetStudentId);
        } else if (eventName === 'TEACHER_REMOVE_STUDENT' && payload?.data?.targetStudentId) {
          const targetId = payload.data.targetStudentId;
          const set = roomBlockedUserIds.get(client.classroomId) || new Set<string>();
          set.add(targetId);
          roomBlockedUserIds.set(client.classroomId, set);
          connectedClients.forEach((other) => {
            if (
              (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
              other.participantId === targetId &&
              other.participantRole !== 'teacher' &&
              other.participantRole !== 'admin' &&
              other.ws.readyState === 1
            ) {
              sendJson(other.ws, {
                version: '1.0',
                messageId: 'rem-' + crypto.randomUUID(),
                type: 'CLASSROOM_EVENT',
                sessionId: client.classroomId,
                timestamp: Date.now(),
                payload: {
                  eventName: 'STUDENT_REMOVED_BY_HOST',
                  data: { targetStudentId: targetId, blocked: true },
                },
              });
              try {
                other.ws.close(4003, 'Removed and blocked by instructor');
              } catch {}
            }
          });
          const leftNotice = JSON.stringify({
            version: '1.0',
            messageId: 'left-' + crypto.randomUUID(),
            type: 'PARTICIPANT_LEFT',
            sessionId: client.classroomId,
            timestamp: Date.now(),
            payload: { participantId: targetId, reason: 'removed_by_host' },
          });
          connectedClients.forEach((other) => {
            if (
              other !== client &&
              (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
              other.ws.readyState === 1
            ) {
              try { other.ws.send(leftNotice); } catch {}
            }
          });
        } else if (eventName === 'TEACHER_UNBLOCK_STUDENT' && payload?.data?.targetStudentId) {
          roomBlockedUserIds.get(client.classroomId)?.delete(payload.data.targetStudentId);
        } else if (eventName === 'HAND_RAISED' && payload?.data) {
          if (typeof payload.data.isRaised === 'boolean') client.isHandRaised = payload.data.isRaised;
        } else if (eventName === 'SCREEN_SHARE_CHANGED' && payload?.data) {
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          const curPerms = roomPermissions.get(client.classroomId) || {};
          if (typeof payload.data.isScreenSharing === 'boolean') {
            let nextSharing = payload.data.isScreenSharing;
            if (nextSharing && !isInstructor && curPerms.allowStudentScreenShare === false) {
              sendProtocolError(client.ws, 'FORBIDDEN_EVENT', 'Screen sharing is currently disabled for students.', client.classroomId);
              return;
            }
            if (nextSharing && curPerms.allowMultipleScreenShares === false) {
              const otherSharers: any[] = [];
              connectedClients.forEach((other) => {
                if (
                  other !== client &&
                  (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
                  other.ws.readyState === 1 &&
                  other.isScreenSharing
                ) {
                  otherSharers.push(other);
                }
              });
              if (!isInstructor && otherSharers.length > 0) {
                sendProtocolError(
                  client.ws,
                  'SCREEN_SHARE_CONFLICT',
                  `${otherSharers[0].participantName || 'Another participant'} is already presenting in single-presenter mode.`,
                  client.classroomId
                );
                return;
              }
              if (isInstructor && otherSharers.length > 0) {
                for (const other of otherSharers) {
                  other.isScreenSharing = false;
                  delete other.screenStreamId;
                  delete other.screenTrackId;
                  const stopMsg = {
                    version: '1.0',
                    messageId: 'stop-scr-' + crypto.randomUUID(),
                    type: 'CLASSROOM_EVENT',
                    sessionId: client.classroomId,
                    senderId: client.participantId,
                    timestamp: Date.now(),
                    payload: {
                      eventName: 'TEACHER_STOP_SCREEN_SHARE',
                      data: { targetStudentId: other.participantId, reason: 'single_presenter_override' },
                    },
                  };
                  connectedClients.forEach((peer) => {
                    if ((peer.classroomId === client.classroomId || peer.roomId === client.classroomId) && peer.ws.readyState === 1) {
                      sendJson(peer.ws, stopMsg);
                    }
                  });
                }
              }
            }
            client.isScreenSharing = nextSharing;
            payload.data.isScreenSharing = nextSharing;
            if (nextSharing) {
              if (typeof payload.data.streamId === 'string') client.screenStreamId = payload.data.streamId;
              if (typeof payload.data.trackId === 'string') client.screenTrackId = payload.data.trackId;
            } else {
              delete client.screenStreamId;
              delete client.screenTrackId;
            }
          }
        } else if (
          eventName === 'WHITEBOARD_STROKE_START' ||
          eventName === 'WHITEBOARD_STROKE_POINT' ||
          eventName === 'WHITEBOARD_STROKE_END' ||
          eventName === 'WHITEBOARD_ELEMENT_DELTA' ||
          eventName === 'WHITEBOARD_PAGE_CHANGED' ||
          eventName === 'WHITEBOARD_PAGE_SYNC' ||
          eventName === 'WHITEBOARD_LASER_MOVED'
        ) {
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          const curPerms = roomPermissions.get(client.classroomId) || {};
          if (!isInstructor && curPerms.allowStudentWhiteboard !== true) {
            if (
              eventName === 'WHITEBOARD_STROKE_START' ||
              eventName === 'WHITEBOARD_STROKE_POINT' ||
              eventName === 'WHITEBOARD_LASER_MOVED'
            ) {
              return;
            }
            sendProtocolError(client.ws, 'FORBIDDEN_EVENT', 'Whiteboard editing is currently disabled for students.', client.classroomId);
            return;
          }
          if (eventName === 'WHITEBOARD_PAGE_SYNC' && Array.isArray(payload?.data?.pages)) {
            const existingWb = roomWhiteboardState.get(client.classroomId);
            if (payload.data.hydrateIfEmpty === true && existingWb && (existingWb.version ?? 0) > 0) {
              sendJson(client.ws, {
                version: '1.0',
                messageId: 'wb-snap-' + Date.now(),
                type: 'CLASSROOM_EVENT',
                sessionId: client.classroomId,
                timestamp: Date.now(),
                payload: {
                  eventName: 'WHITEBOARD_SNAPSHOT',
                  data: {
                    version: existingWb.version ?? 1,
                    activePageIndex: existingWb.activePageIndex ?? 0,
                    pages: existingWb.pages || [],
                  },
                },
              });
              return;
            }
            const sanitizedPages = payload.data.pages.map((p: any, idx: number) => ({
              id: p?.id || `page_${idx + 1}`,
              title: p?.title || `Page ${idx + 1}`,
              background: p?.background || 'plain-white',
              elements: Array.isArray(p?.elements) ? p.elements : [],
              viewport: p?.viewport || { zoom: 1, pan: { x: 0, y: 0 } },
            }));
            const nextVersion = (existingWb?.version ?? 0) + 1;
            const rawIdx = typeof payload.data.activePageIndex === 'number' ? payload.data.activePageIndex : 0;
            payload.data.pages = sanitizedPages;
            payload.data.version = nextVersion;
            roomWhiteboardState.set(client.classroomId, {
              version: nextVersion,
              activePageIndex: Math.max(0, Math.min(rawIdx, sanitizedPages.length - 1)),
              pages: sanitizedPages,
            });
          } else if (eventName === 'WHITEBOARD_PAGE_CHANGED' && typeof payload?.data?.pageIndex === 'number') {
            const wb = roomWhiteboardState.get(client.classroomId) || {
              version: 0,
              activePageIndex: 0,
              pages: [{ id: 'page_1', title: 'Page 1', background: 'plain-white', elements: [], viewport: { zoom: 1, pan: { x: 0, y: 0 } } }],
            };
            wb.activePageIndex = Math.max(0, payload.data.pageIndex);
            wb.version = (wb.version ?? 0) + 1;
            payload.data.version = wb.version;
            roomWhiteboardState.set(client.classroomId, wb);
          } else if (eventName === 'WHITEBOARD_STROKE_END' && payload?.data?.element) {
            const wb = roomWhiteboardState.get(client.classroomId) || {
              version: 0,
              activePageIndex: 0,
              pages: [{ id: 'page_1', title: 'Page 1', background: 'plain-white', elements: [], viewport: { zoom: 1, pan: { x: 0, y: 0 } } }],
            };
            const pageIndex = typeof payload.data.pageIndex === 'number' && payload.data.pageIndex >= 0 ? payload.data.pageIndex : wb.activePageIndex;
            while (wb.pages.length <= pageIndex) {
              wb.pages.push({ id: `page_${wb.pages.length + 1}`, title: `Page ${wb.pages.length + 1}`, background: 'plain-white', elements: [], viewport: { zoom: 1, pan: { x: 0, y: 0 } } });
            }
            if (!wb.pages[pageIndex].elements.some((el: any) => el?.id && el.id === payload.data.element.id)) {
              wb.pages[pageIndex].elements.push(payload.data.element);
            }
            wb.version = (wb.version ?? 0) + 1;
            payload.data.version = wb.version;
            roomWhiteboardState.set(client.classroomId, wb);
          } else if (eventName === 'WHITEBOARD_ELEMENT_DELTA' && payload?.data) {
            const wb = roomWhiteboardState.get(client.classroomId);
            const pageIndex = typeof payload.data.pageIndex === 'number' && payload.data.pageIndex >= 0 ? payload.data.pageIndex : (wb?.activePageIndex ?? 0);
            if (wb && wb.pages[pageIndex]) {
              if (payload.data.action === 'DELETE') {
                const removeIds = new Set(payload.data.elementIds || (payload.data.elementId ? [payload.data.elementId] : []));
                wb.pages[pageIndex].elements = wb.pages[pageIndex].elements.filter((el: any) => !removeIds.has(el.id));
              } else if (payload.data.action === 'UPDATE' && payload.data.elementId && payload.data.patch) {
                wb.pages[pageIndex].elements = wb.pages[pageIndex].elements.map((el: any) =>
                  el.id === payload.data.elementId ? { ...el, ...payload.data.patch } : el
                );
              } else if (payload.data.action === 'BATCH_UPDATE' && Array.isArray(payload.data.updates)) {
                const patchById = new Map<string, any>();
                for (const upd of payload.data.updates) {
                  if (upd?.elementId && upd?.patch) patchById.set(upd.elementId, upd.patch);
                }
                if (patchById.size > 0) {
                  wb.pages[pageIndex].elements = wb.pages[pageIndex].elements.map((el: any) =>
                    patchById.has(el.id) ? { ...el, ...patchById.get(el.id) } : el
                  );
                }
              } else if (payload.data.action === 'UPSERT' && payload.data.element?.id) {
                const idx = wb.pages[pageIndex].elements.findIndex((el: any) => el.id === payload.data.element.id);
                if (idx >= 0) wb.pages[pageIndex].elements[idx] = payload.data.element;
                else wb.pages[pageIndex].elements.push(payload.data.element);
              }
              wb.version = (wb.version ?? 0) + 1;
              payload.data.version = wb.version;
              roomWhiteboardState.set(client.classroomId, wb);
            }
          }
        } else if (eventName === 'SLIDE_CHANGED' && payload?.data) {
          const cur = roomPresentationState.get(client.classroomId) || { isPresenting: true, activeSlideIndex: 0, laserActive: false };
          if (typeof payload.data.slideIndex === 'number') {
            cur.activeSlideIndex = payload.data.slideIndex;
            cur.isPresenting = true;
          }
          roomPresentationState.set(client.classroomId, cur);
        } else if (eventName === 'LASER_MOVED' && payload?.data) {
          const cur = roomPresentationState.get(client.classroomId) || { isPresenting: true, activeSlideIndex: 0, laserActive: false };
          cur.laserActive = Boolean(payload.data.active);
          if (payload.data.position) cur.laserPos = payload.data.position;
          roomPresentationState.set(client.classroomId, cur);
        } else if (eventName === 'PRESENTATION_STATE_SYNC' && payload?.data) {
          const cur = roomPresentationState.get(client.classroomId) || { isPresenting: true, activeSlideIndex: 0, laserActive: false };
          if (typeof payload.data.currentSlideIndex === 'number') cur.activeSlideIndex = payload.data.currentSlideIndex;
          if (payload.data.deck) cur.deck = payload.data.deck;
          cur.isPresenting = true;
          roomPresentationState.set(client.classroomId, cur);
        } else if (eventName === 'MODULE_CHANGED' && payload?.data) {
          if (typeof payload.data.currentModule === 'string') {
            client.currentModule = payload.data.currentModule;
            if (client.participantRole === 'teacher' || client.participantRole === 'admin') {
              roomActiveTeacherModule.set(client.classroomId, payload.data.currentModule);
            }
          }
        } else if (eventName === 'TEACHER_SURFACE_BROADCAST' && payload?.data?.module) {
          roomActiveTeacherModule.set(client.classroomId, payload.data.module);
        } else if (eventName === 'LOWER_ALL_HANDS') {
          connectedClients.forEach((other) => {
            if (other.classroomId === client.classroomId) other.isHandRaised = false;
          });
        } else if (eventName === 'TEACHER_MUTE_ALL') {
          connectedClients.forEach((other) => {
            if (other.classroomId === client.classroomId && other.participantRole === 'student') other.isMuted = true;
          });
        } else if (eventName === 'TEACHER_STOP_ALL_CAMERAS') {
          connectedClients.forEach((other) => {
            if (other.classroomId === client.classroomId && other.participantRole === 'student') other.isVideoOff = true;
          });
        } else if (eventName === 'PERMISSIONS_UPDATED' && payload?.data) {
          const prevPerms = roomPermissions.get(client.classroomId) || {};
          const mergedPerms = { ...prevPerms, ...payload.data };
          roomPermissions.set(client.classroomId, mergedPerms);
          if (payload.data.allowStudentScreenShare === false) {
            connectedClients.forEach((other) => {
              if (
                (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
                other.participantRole === 'student' &&
                other.isScreenSharing
              ) {
                other.isScreenSharing = false;
                delete other.screenStreamId;
                delete other.screenTrackId;
              }
            });
          }
        } else if (eventName === 'CHAT_MESSAGE' && payload?.data) {
          const currentPerms = roomPermissions.get(client.classroomId) || {};
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          if (!isInstructor && currentPerms.allowStudentChat === false) {
            sendProtocolError(client.ws, 'FORBIDDEN_EVENT', 'Chat is currently disabled by the instructor.', client.classroomId);
            return;
          }
          const rawText = typeof payload.data.text === 'string' ? payload.data.text.trim().slice(0, 2000) : '';
          if (!rawText) return;
          const chatEntry = {
            id: typeof payload.data.id === 'string' && payload.data.id ? payload.data.id : `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            senderId: client.participantId,
            senderName: client.participantName,
            senderRole: client.participantRole,
            text: rawText,
            timestamp: Date.now(),
            isAnnouncement: Boolean(isInstructor && payload.data.isAnnouncement),
            upvoterIds: [] as string[],
          };
          payload.data.id = chatEntry.id;
          payload.data.senderId = chatEntry.senderId;
          payload.data.senderName = chatEntry.senderName;
          payload.data.senderRole = chatEntry.senderRole;
          payload.data.timestamp = chatEntry.timestamp;
          payload.data.text = chatEntry.text;
          payload.data.isAnnouncement = chatEntry.isAnnouncement;
          payload.data.upvoterIds = [];
          const history = roomChatHistory.get(client.classroomId) || [];
          history.push(chatEntry);
          roomChatHistory.set(client.classroomId, history.slice(-50));
        } else if (eventName === 'CHAT_UPVOTE' && payload?.data?.messageId) {
          const currentPerms = roomPermissions.get(client.classroomId) || {};
          const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
          if (!isInstructor && currentPerms.allowStudentChat === false) {
            sendProtocolError(client.ws, 'FORBIDDEN_EVENT', 'Q&A interactions are disabled while chat is turned off.', client.classroomId);
            return;
          }
          payload.data.voterId = client.participantId;
          const history = roomChatHistory.get(client.classroomId) || [];
          const targetMsg = history.find((m) => m.id === payload.data.messageId);
          if (targetMsg) {
            const cur = Array.isArray(targetMsg.upvoterIds) ? targetMsg.upvoterIds : [];
            targetMsg.upvoterIds = cur.includes(client.participantId)
              ? cur.filter((id) => id !== client.participantId)
              : [...cur, client.participantId];
          }
        } else if (eventName === 'LIVE_POLL_STARTED' && payload?.data?.id && Array.isArray(payload?.data?.options)) {
          const pollRecord = {
            id: String(payload.data.id),
            question: String(payload.data.question || '').slice(0, 500),
            options: payload.data.options.slice(0, 6).map((opt: any, idx: number) => ({
              id: String(opt?.id || `opt_${idx + 1}`),
              label: String(opt?.label || `Option ${idx + 1}`).slice(0, 200),
              voterIds: [],
            })),
            createdBy: client.participantName,
            createdAt: Date.now(),
            isOpen: true,
          };
          payload.data.createdBy = client.participantName;
          payload.data.isOpen = true;
          roomActivePoll.set(client.classroomId, pollRecord);
        } else if (eventName === 'LIVE_POLL_VOTE' && payload?.data?.pollId && payload?.data?.optionId) {
          payload.data.voterId = client.participantId;
          const active = roomActivePoll.get(client.classroomId);
          if (active && active.id === payload.data.pollId && active.isOpen) {
            roomActivePoll.set(client.classroomId, {
              ...active,
              options: active.options.map((opt) => {
                const without = opt.voterIds.filter((id) => id !== client.participantId);
                return opt.id === payload.data.optionId
                  ? { ...opt, voterIds: [...without, client.participantId] }
                  : { ...opt, voterIds: without };
              }),
            });
          }
        } else if (eventName === 'LIVE_POLL_CLOSED' && payload?.data?.pollId) {
          const active = roomActivePoll.get(client.classroomId);
          if (active && active.id === payload.data.pollId) {
            roomActivePoll.set(client.classroomId, { ...active, isOpen: false });
          }
        }

        // Broadcast to all other peers in the room
        const broadcastEnvelope = JSON.stringify({
          version: '1.0',
          messageId: 'evt-' + crypto.randomUUID(),
          type: 'CLASSROOM_EVENT',
          sessionId: client.classroomId,
          senderId: client.participantId,
          senderRole: client.participantRole,
          timestamp: Date.now(),
          payload,
        });

        connectedClients.forEach((other) => {
          if (
            other !== client &&
            (other.classroomId === client.classroomId || other.roomId === client.classroomId) &&
            other.ws.readyState === 1
          ) {
            try { other.ws.send(broadcastEnvelope); } catch {}
          }
        });

        return;
      }

      default:
        // Other Live Class envelope types
        return;
    }
  }

  // --- 2. Platform RealtimeMessage Branch ---
  const requestedRoom = (msg.classroomId || msg.roomId || client.classroomId || '').toUpperCase().trim();
  if (!client.participantId || !client.classroomId) {
    sendProtocolError(client.ws, 'NOT_JOINED', 'Client must authenticate and join before sending realtime messages', requestedRoom || 'system');
    return;
  }
  if (requestedRoom && requestedRoom !== client.classroomId) {
    sendProtocolError(client.ws, 'CROSS_CLASSROOM_FORBIDDEN', 'Cross-classroom realtime access is prohibited', client.classroomId);
    return;
  }
  const normRoom = client.classroomId;

  switch (msg.type) {
    case 'auth': {
      const currentSeq = (await classroomDb.getNextEventSequence(normRoom)) - 1;
      client.ws.send(
        serializeRealtimeMessage({
          type: 'auth_ok',
          classroomId: normRoom,
          sequence: Math.max(0, currentSeq),
          payload: {
            currentSequence: Math.max(0, currentSeq),
            userId: client.participantId,
            role: client.participantRole,
            members: (await classroomDb.listMembers(normRoom)).map((m) => ({
              id: m.userId,
              name: m.userName,
              role: m.role,
              isOnline: m.isOnline,
            })),
            onlineCount: realtimeCoordinator.getOnlineCount(normRoom),
          },
          timestamp: Date.now(),
        })
      );
      break;
    }

    case 'ping': {
      client.ws.send(
        serializeRealtimeMessage({
          type: 'pong',
          classroomId: normRoom,
          roomId: normRoom,
          clientId: 'server',
          payload: { clientTimestamp: msg.timestamp, serverTimestamp: Date.now() },
          timestamp: Date.now(),
        })
      );
      break;
    }

    case 'resync_request': {
      const currentSeq = (await classroomDb.getNextEventSequence(normRoom)) - 1;
      const since = typeof msg.payload?.sinceSequence === 'number' ? msg.payload.sinceSequence : (msg.sequence || 0);
      const missed = await realtimeCoordinator.getMissedEvents(normRoom, since);

      const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
      const filteredMissed = missed.filter((e) => {
        if (e.type === 'message.created' && (e.payload?.message?.recipientType === 'direct' || e.payload?.message?.recipientType === 'teacher')) {
          const dmSender = e.payload?.message?.senderId || e.actorId;
          const dmRecipient = e.payload?.message?.recipientId;
          return isInstructor || dmSender === client.participantId || dmRecipient === client.participantId;
        }
        if (e.type === 'grade.updated' || e.type === 'submission.graded') {
          const gradeStudentId = e.payload?.submission?.studentId || e.payload?.studentId;
          return isInstructor || gradeStudentId === client.participantId;
        }
        return true;
      });

      const isBufferOverflow = since > 0 && currentSeq - since > 500;

      if (isBufferOverflow || since === 0) {
        const announcements = await classroomDb.listAnnouncements(normRoom);
        const rawAssignments = await classroomDb.listAssignments(normRoom);
        const assignments = isInstructor
          ? rawAssignments
          : rawAssignments.map((a) => ({
              ...a,
              testCases: (a.testCases || []).map((tc: any) => {
                if (tc.visibility === 'hidden' || tc.isHidden === true || tc.hidden === true) {
                  return { ...tc, visibility: 'hidden', isHidden: true, hidden: true, input: '[HIDDEN]', expectedOutput: '[HIDDEN]' };
                }
                return tc;
              }),
            }));
        const members = await classroomDb.listMembers(normRoom);
        const allMessages = await classroomDb.listMessages(normRoom, 50);
        const filteredMessages = allMessages.filter((m) => {
          if (m.recipientType === 'direct') {
            return isInstructor || m.senderId === client.participantId || m.recipientId === client.participantId;
          }
          return true;
        });

        client.ws.send(
          serializeRealtimeMessage({
            type: 'resync_response',
            classroomId: normRoom,
            sequence: Math.max(0, currentSeq),
            payload: {
              isFullSnapshot: true,
              currentSequence: Math.max(0, currentSeq),
              sinceSequence: since,
              events: filteredMissed,
              snapshot: {
                announcements,
                assignments,
                members: members.map((m) => ({
                  id: m.userId,
                  name: m.userName,
                  role: m.role,
                  isOnline: m.isOnline,
                })),
                recentMessages: filteredMessages,
              },
            },
            timestamp: Date.now(),
          })
        );
      } else {
        client.ws.send(
          serializeRealtimeMessage({
            type: 'resync_response',
            classroomId: normRoom,
            sequence: Math.max(0, currentSeq),
            payload: {
              isFullSnapshot: false,
              events: filteredMissed,
              sinceSequence: since,
            },
            timestamp: Date.now(),
          })
        );
      }
      break;
    }

    case 'event': {
      const eventData = msg.payload?.event || msg.payload;
      if (!eventData || !eventData.type) return;

      const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
      if (PLATFORM_TEACHER_EVENTS.has(eventData.type) && !isInstructor) {
        console.warn('[Security Alert] Non-teacher user ' + client.participantId + ' attempted forbidden event: ' + eventData.type);
        client.ws.send(
          serializeRealtimeMessage({
            type: 'error',
            classroomId: normRoom,
            payload: {
              code: 'FORBIDDEN_EVENT',
              message: 'Unauthorized: Only instructors are permitted to emit ' + eventData.type,
            },
            timestamp: Date.now(),
          })
        );
        return;
      }

      eventData.actorId = client.participantId;
      eventData.actorName = client.participantName;

      if (eventData.payload && typeof eventData.payload === 'object') {
        if (eventData.payload.userId && eventData.payload.userId !== client.participantId) {
          eventData.payload.userId = client.participantId;
        }
        if (eventData.payload.actorId && eventData.payload.actorId !== client.participantId) {
          eventData.payload.actorId = client.participantId;
        }
        if (eventData.payload.senderId && eventData.payload.senderId !== client.participantId) {
          eventData.payload.senderId = client.participantId;
        }

        if (eventData.type === 'message.created' && eventData.payload.message) {
          eventData.payload.message.senderId = client.participantId;
          eventData.payload.message.senderName = client.participantName;
          eventData.payload.message.senderRole = client.participantRole;
          if (eventData.payload.message.recipientType === 'direct') {
            if (!eventData.payload.message.recipientId) {
              client.ws.send(
                serializeRealtimeMessage({
                  type: 'error',
                  classroomId: normRoom,
                  payload: { code: 'INVALID_DM', message: 'Direct message requires a recipientId' },
                  timestamp: Date.now(),
                })
              );
              return;
            }
          }
        }
      }

      const recorded = await realtimeCoordinator.handleIncomingClientEvent(
        normRoom,
        eventData,
        { id: client.participantId, name: client.participantName, role: client.participantRole }
      );

      if (recorded) {
        client.ws.send(
          serializeRealtimeMessage({
            type: 'ack',
            eventId: recorded.id,
            sequence: recorded.sequence,
            timestamp: Date.now(),
          })
        );
      }
      break;
    }

    case 'doc_sync_step1': {
      const rawDocId = msg.documentId || 'default';
      if (!isSafeYjsDocId(rawDocId)) {
        sendProtocolError(client.ws, 'INVALID_DOC_ID', 'Invalid Yjs document identifier', normRoom);
        return;
      }
      const docId = rawDocId;
      const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
      const canInitialize = isInstructor || docId.startsWith(`student:${client.participantId}:`) || docId === `student:${client.participantId}`;
      const initialContent = canInitialize ? msg.payload?.initialContent : undefined;
      const ydoc = getServerYDoc(normRoom, docId, initialContent);

      let clientVector: Uint8Array | undefined = undefined;
      if (typeof msg.payload?.vector === 'string' && msg.payload.vector.length <= 65536) {
        try {
          clientVector = base64ToUint8Array(msg.payload.vector);
        } catch {
          sendProtocolError(client.ws, 'MALFORMED_CRDT', 'Invalid state vector encoding', normRoom);
          return;
        }
      }

      const serverUpdate = Y.encodeStateAsUpdate(ydoc, clientVector);
      const serverVector = Y.encodeStateVector(ydoc);

      client.ws.send(
        serializeRealtimeMessage({
          type: 'doc_sync_step2',
          roomId: normRoom,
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
        sendProtocolError(client.ws, 'INVALID_DOC_ID', 'Invalid Yjs document identifier', normRoom);
        return;
      }
      const docId = rawDocId;
      const isInstructor = client.participantRole === 'teacher' || client.participantRole === 'admin';
      const canWriteDoc =
        isInstructor ||
        docId.startsWith(`student:${client.participantId}:`) ||
        docId === `student:${client.participantId}` ||
        docId.startsWith('team:');
      if (!canWriteDoc) {
        sendProtocolError(client.ws, 'FORBIDDEN_DOC_WRITE', 'Only instructors can modify shared class documents', normRoom);
        return;
      }

      const ydoc = getServerYDoc(normRoom, docId);
      if (typeof msg.payload?.update === 'string') {
        if (msg.payload.update.length > 350000) {
          sendProtocolError(client.ws, 'PAYLOAD_TOO_LARGE', 'CRDT update exceeds maximum allowed size', normRoom);
          return;
        }
        try {
          const binaryUpdate = base64ToUint8Array(msg.payload.update);
          if (binaryUpdate.length > NODE_WS_MAX_CRDT_UPDATE_BYTES) {
            sendProtocolError(client.ws, 'PAYLOAD_TOO_LARGE', 'CRDT update exceeds maximum allowed bytes', normRoom);
            return;
          }
          Y.applyUpdate(ydoc, binaryUpdate, client.participantId);
        } catch {
          sendProtocolError(client.ws, 'MALFORMED_CRDT', 'Failed to apply corrupted CRDT update', normRoom);
          return;
        }

        broadcastToRoom(
          normRoom,
          {
            type: 'doc_update',
            roomId: normRoom,
            workspaceId: msg.workspaceId,
            documentId: docId,
            clientId: client.participantId,
            senderName: client.participantName,
            payload: { update: msg.payload.update },
            timestamp: Date.now(),
          },
          client.participantId
        );
      }
      break;
    }

    default: {
      sendProtocolError(client.ws, 'UNSUPPORTED_MESSAGE_TYPE', `Unsupported realtime message type: ${String(msg.type || 'unknown')}`, normRoom);
      break;
    }
  }
}
