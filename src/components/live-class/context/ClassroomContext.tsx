'use client';

import type {
  JoinAcceptedPayload,
  ParticipantJoinedPayload,
  ParticipantLeftPayload,
  ClassroomEventPayload,
  ChatMessage,
} from '@/components/live-class/types/realtime';
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
  ClassroomModule,
  UserRole,
  ConnectionStatus,
  DeviceState,
  Participant,
  ParticipantReaction,
  ClassroomSession,
  MediaDeviceOption,
  StudentMediaRequest,
} from '@/types/classroom';
import { WebSocketClient } from '@/services/realtime/WebSocketClient';
import { useClassroomFullscreen } from '@/lib/classroom/useClassroomFullscreen';

export const formatInitials = (fullName: string): string => {
  const cleaned = fullName.replace(/^(prof\.|dr\.|mr\.|ms\.|mrs\.)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export type LiveClassAuthStatus =
  | 'idle'
  | 'loading'
  | 'authenticated'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'error';

export interface ClassroomProviderProps {
  children: React.ReactNode;
  classroomId?: string;
  sessionId?: string;
  initialRole?: UserRole;
}

interface ClassroomContextValue {
  classroomId?: string;
  session: ClassroomSession;
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  activeModule: ClassroomModule;
  setActiveModule: (module: ClassroomModule) => void;
  connectionStatus: ConnectionStatus;
  setConnectionStatus: (status: ConnectionStatus) => void;
  deviceState: DeviceState;
  toggleMicrophone: () => void;
  toggleCamera: () => void;
  toggleScreenShare: () => void;
  toggleHandRaise: () => void;
  lowerHand: (participantId: string) => void;
  setAudioDevice: (deviceId: string) => void;
  setVideoDevice: (deviceId: string) => void;
  setAudioOutputDevice: (deviceId: string) => void;
  participants: Participant[];
  muteAllStudents: () => void;
  lowerAllHands: () => void;
  currentUserId: string;
  isChatOpen: boolean;
  setIsChatOpen: (open: boolean) => void;
  isParticipantsOpen: boolean;
  setIsParticipantsOpen: (open: boolean) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  authStatus: LiveClassAuthStatus;
  authErrorMessage: string | null;
  liveSessionToken: string | null;
  remoteStreams: Map<string, MediaStream>;
  remoteScreenStreams: Map<string, MediaStream>;
  remoteAudioLevels: Map<string, number>;
  activeSpeakerId: string | null;
  streamRevision: number;
  isAuthoritativeTeacher: boolean;
  currentUserName: string;
  currentUserEmail: string;

  // Google Meet Call Lifecycle
  hasJoinedCall: boolean;
  joinCall: () => void;
  leaveCall: (endForAll?: boolean) => Promise<void>;
  sessionEndedByHost: boolean;
  blockedByHost: boolean;
  isMyMicBlocked: boolean;
  isMyCameraBlocked: boolean;
  callJoinedAt: number | null;
  pinnedParticipantId: string | null;
  setPinnedParticipantId: (id: string | null) => void;

  // Live Chat & Reactions
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  sendChatMessage: (text: string, isQuestion?: boolean, isAnnouncement?: boolean) => void;
  markChatRead: () => void;
  activeReactionByPeer: Map<string, ParticipantReaction>;
  sendReaction: (type: ParticipantReaction['type'], label: string) => void;

  // Real Web Media API Streams and Devices
  localVideoStream: MediaStream | null;
  localAudioStream: MediaStream | null;
  screenShareStream: MediaStream | null;
  availableAudioInputs: MediaDeviceOption[];
  availableVideoInputs: MediaDeviceOption[];
  availableAudioOutputs: MediaDeviceOption[];
  refreshDevices: () => Promise<void>;
  startCamera: () => Promise<boolean>;
  stopCamera: () => void;
  startMicrophone: () => Promise<boolean>;
  stopMicrophone: () => void;
  startScreenShare: () => Promise<boolean>;
  stopScreenShare: () => void;

  // Teacher AV Moderation & Permissions Controls
  muteStudent: (studentId: string) => void;
  requestStudentUnmute: (studentId: string) => void;
  turnOffStudentCamera: (studentId: string) => void;
  requestStudentCamera: (studentId: string) => void;
  blockStudentMic: (studentId: string, blocked: boolean) => void;
  blockStudentCamera: (studentId: string, blocked: boolean) => void;
  removeAndBlockStudent: (studentId: string) => void;
  turnOffAllStudentCameras: () => void;
  toggleStudentMicrophoneLock: () => void;
  toggleStudentCameraLock: () => void;
  toggleStudentChatLock: () => void;
  toggleStudentScreenShareLock: () => void;
  pendingMediaRequest: StudentMediaRequest | null;
  respondToMediaRequest: (type: 'unmute' | 'camera', accept: boolean) => Promise<void>;

  // WebSocket Realtime Signaling
  signalingClient: WebSocketClient | null;
  lastNetworkEvent: {
    eventName: string;
    payload?: any;
    timestamp: number;
    senderId?: string;
  } | null;
  sendNetworkTestEvent: (eventName: string, data?: unknown) => void;

  // Immersive Classroom & Browser Fullscreen Controls
  isImmersive: boolean;
  isFullscreen: boolean;
  toggleFullscreen: () => Promise<void>;
  requestFullscreen: () => Promise<boolean>;
  exitFullscreen: () => Promise<void>;
}

const VALID_MODULES: ReadonlySet<ClassroomModule> = new Set([
  'meeting',
  'code',
  'whiteboard',
  'presentation',
  'assignments',
  'resources',
]);

const defaultSession: ClassroomSession = {
  id: 'CLS_LIVE',
  title: 'Classroom Live Session',
  courseCode: 'CORTEX',
  teacher: {
    id: '',
    name: '',
    email: '',
  },
  startedAt: Date.now(),
  permissions: {
    allowStudentMicrophone: true,
    allowStudentCamera: true,
    allowStudentScreenShare: false,
    allowStudentChat: true,
    allowIndependentMode: false,
  },
};

const ClassroomContext = createContext<ClassroomContextValue | null>(null);

const getInitialParam = (key: string, fallback: string): string => {
  if (typeof window !== 'undefined' && window.location) {
    const params = new URLSearchParams(window.location.search);
    return params.get(key) || fallback;
  }
  return fallback;
};

interface PeerTrackEntry {
  track: MediaStreamTrack;
  streamId: string;
}

export const ClassroomProvider: React.FC<ClassroomProviderProps> = ({
  children,
  classroomId,
  initialRole,
}) => {
  const [session, setSession] = useState<ClassroomSession>(() => ({
    ...defaultSession,
    id: classroomId ? classroomId.toUpperCase().trim() : defaultSession.id,
  }));
  const [userRole, setUserRoleState] = useState<UserRole>(
    () => (initialRole || (getInitialParam('role', 'teacher') as UserRole))
  );
  const [activeModule, setActiveModuleState] = useState<ClassroomModule>(() => {
    const requested = getInitialParam('surface', 'meeting') as ClassroomModule;
    return VALID_MODULES.has(requested) ? requested : 'meeting';
  });
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting' as ConnectionStatus);
  const [pendingMediaRequest, setPendingMediaRequest] = useState<StudentMediaRequest | null>(null);

  const [hasJoinedCall, setHasJoinedCall] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('direct') === '1' ||
      params.get('autoJoin') === '1' ||
      params.has('surface')
    );
  });
  const [sessionEndedByHost, setSessionEndedByHost] = useState(false);
  const [blockedByHost, setBlockedByHost] = useState(false);
  const [isMyMicBlocked, setIsMyMicBlocked] = useState(false);
  const [isMyCameraBlocked, setIsMyCameraBlocked] = useState(false);
  const isMyMicBlockedRef = useRef(isMyMicBlocked);
  isMyMicBlockedRef.current = isMyMicBlocked;
  const isMyCameraBlockedRef = useRef(isMyCameraBlocked);
  isMyCameraBlockedRef.current = isMyCameraBlocked;
  const [callJoinedAt, setCallJoinedAt] = useState<number | null>(() =>
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).get('direct') === '1' ||
      new URLSearchParams(window.location.search).get('autoJoin') === '1' ||
      new URLSearchParams(window.location.search).has('surface'))
      ? Date.now()
      : null
  );
  const [pinnedParticipantId, setPinnedParticipantId] = useState<string | null>(null);

  const {
    isImmersive,
    isFullscreen,
    toggleFullscreen,
    requestFullscreen,
    exitFullscreen,
  } = useClassroomFullscreen({ roomId: classroomId, autoImmersive: false });

  const [deviceState, setDeviceState] = useState<DeviceState>({
    audioDeviceId: 'default',
    videoDeviceId: 'default',
    audioOutputDeviceId: 'default',
    isMuted: true,
    isVideoOff: true,
    isScreenSharing: false,
    isHandRaised: false,
    audioLevel: 0,
    isCameraLoading: false,
    isMicrophoneLoading: false,
    isScreenSharingLoading: false,
    cameraError: null,
    microphoneError: null,
    screenShareError: null,
    permissionStatus: {
      microphone: 'prompt',
      camera: 'prompt',
      screen: 'prompt',
    },
  });

  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [localAudioStream, setLocalAudioStream] = useState<MediaStream | null>(null);
  const [screenShareStream, setScreenShareStream] = useState<MediaStream | null>(null);

  const localVideoStreamRef = useRef<MediaStream | null>(null);
  const localAudioStreamRef = useRef<MediaStream | null>(null);
  const screenShareStreamRef = useRef<MediaStream | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const analyserLoopIdRef = useRef<any>(null);
  const deviceStateRef = useRef(deviceState);
  deviceStateRef.current = deviceState;

  const [availableAudioInputs, setAvailableAudioInputs] = useState<MediaDeviceOption[]>([
    { deviceId: 'default', label: 'Default Microphone' },
  ]);
  const [availableVideoInputs, setAvailableVideoInputs] = useState<MediaDeviceOption[]>([
    { deviceId: 'default', label: 'Default Camera' },
  ]);
  const [availableAudioOutputs, setAvailableAudioOutputs] = useState<MediaDeviceOption[]>([
    { deviceId: 'default', label: 'Default Speakers' },
  ]);

  const [authStatus, setAuthStatus] = useState<LiveClassAuthStatus>(() =>
    classroomId ? 'loading' : 'authenticated'
  );
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [liveSessionToken, setLiveSessionToken] = useState<string | null>(null);

  const [isAuthoritativeTeacher, setIsAuthoritativeTeacher] = useState<boolean>(
    () => initialRole === 'teacher'
  );
  const [currentUserIdState, setCurrentUserIdState] = useState<string>('');
  const [currentUserNameState, setCurrentUserNameState] = useState<string>('');
  const [currentUserEmailState, setCurrentUserEmailState] = useState<string>('');
  const [participants, setParticipants] = useState<Participant[]>([]);

  const currentUserId = currentUserIdState || '';
  const currentUserName =
    currentUserNameState || (userRole === 'teacher' ? session.teacher.name || 'Instructor' : 'Participant');
  const currentUserEmail =
    currentUserEmailState || (userRole === 'teacher' ? session.teacher.email || '' : '');

  const currentUserIdRef = useRef(currentUserId);
  currentUserIdRef.current = currentUserId;
  const currentUserNameRef = useRef(currentUserName);
  currentUserNameRef.current = currentUserName;
  const userRoleRef = useRef(userRole);
  userRoleRef.current = userRole;
  const participantsRef = useRef(participants);
  participantsRef.current = participants;
  const activeModuleRef = useRef(activeModule);
  activeModuleRef.current = activeModule;

  // Chat & Reactions
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [activeReactionByPeer, setActiveReactionByPeer] = useState<Map<string, ParticipantReaction>>(
    () => new Map()
  );
  const reactionTimersRef = useRef<Map<string, any>>(new Map());

  const [isChatOpen, setIsChatOpenState] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('drawer') === 'chat'
  );
  const isChatOpenRef = useRef(isChatOpen);
  isChatOpenRef.current = isChatOpen;

  const [isParticipantsOpen, setIsParticipantsOpenState] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('drawer') === 'participants'
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(
    () =>
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('modal') === 'settings'
  );

  const setIsChatOpen = useCallback((open: boolean) => {
    setIsChatOpenState(open);
    if (open) {
      setIsParticipantsOpenState(false);
      setUnreadChatCount(0);
    }
  }, []);

  const setIsParticipantsOpen = useCallback((open: boolean) => {
    setIsParticipantsOpenState(open);
    if (open) {
      setIsChatOpenState(false);
    }
  }, []);

  const markChatRead = useCallback(() => {
    setUnreadChatCount(0);
  }, []);

  // Toast helper
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3600);
  }, []);

  // Signaling
  const [signalingClient, setSignalingClient] = useState<WebSocketClient | null>(null);
  const signalingClientRef = useRef<WebSocketClient | null>(null);
  const [lastNetworkEvent, setLastNetworkEvent] = useState<{
    eventName: string;
    payload?: any;
    timestamp: number;
    senderId?: string;
  } | null>(null);

  // WebRTC ICE + Peer State
  const defaultIceServers: RTCIceServer[] = [
    {
      urls: [
        'stun:stun.cloudflare.com:3478',
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
      ],
    },
  ];
  const iceServersRef = useRef<RTCIceServer[]>(defaultIceServers);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const makingOfferRef = useRef<Map<string, boolean>>(new Map());
  const ignoreOfferRef = useRef<Map<string, boolean>>(new Map());
  const iceCandidateQueueRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  // Per-peer senders by track kind/purpose
  const audioSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const cameraSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const screenVideoSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const screenAudioSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());

  // Remote incoming tracks stored reliably per peer & mapped cleanly to Camera/Audio vs Screen Share
  const peerTracksRef = useRef<Map<string, Map<string, PeerTrackEntry>>>(new Map());
  const peerScreenMetaRef = useRef<
    Map<string, { isScreenSharing: boolean; streamId?: string; trackId?: string }>
  >(new Map());

  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(new Map());
  const [remoteScreenStreams, setRemoteScreenStreams] = useState<Map<string, MediaStream>>(new Map());
  const [streamRevision, setStreamRevision] = useState<number>(0);

  // Web Audio RMS Energy & Active Speaker Detection
  const [remoteAudioLevels, setRemoteAudioLevels] = useState<Map<string, number>>(new Map());
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const remoteAudioLevelsRef = useRef<Map<string, number>>(new Map());
  const activeSpeakerIdRef = useRef<string | null>(null);
  const audioAnalysersRef = useRef<
    Map<string, { analyser: AnalyserNode; source: MediaStreamAudioSourceNode; streamId: string }>
  >(new Map());
  const lastActiveSpeakerTimeRef = useRef<number>(0);

  const rebuildPeerMediaMaps = useCallback((peerId: string) => {
    const trackMap = peerTracksRef.current.get(peerId);
    const screenMeta = peerScreenMetaRef.current.get(peerId);

    if (!trackMap || trackMap.size === 0) {
      setRemoteStreams((prev) => {
        if (!prev.has(peerId)) return prev;
        const next = new Map(prev);
        next.delete(peerId);
        return next;
      });
      setRemoteScreenStreams((prev) => {
        if (!prev.has(peerId)) return prev;
        const next = new Map(prev);
        next.delete(peerId);
        return next;
      });
      setStreamRevision((n) => n + 1);
      return;
    }

    const regularTracks: MediaStreamTrack[] = [];
    const screenTracks: MediaStreamTrack[] = [];

    trackMap.forEach((entry) => {
      if (entry.track.readyState === 'ended') return;
      const matchesScreenTrack =
        screenMeta?.isScreenSharing &&
        ((screenMeta.trackId && entry.track.id === screenMeta.trackId) ||
          (screenMeta.streamId && entry.streamId === screenMeta.streamId));

      if (matchesScreenTrack) {
        screenTracks.push(entry.track);
      } else {
        regularTracks.push(entry.track);
      }
    });

    // Heuristic fallback if remote peer marked isScreenSharing true before streamId arrived
    if (screenMeta?.isScreenSharing && screenTracks.length === 0) {
      const videoTracks = regularTracks.filter((t) => t.kind === 'video');
      if (videoTracks.length > 0) {
        const picked = videoTracks[videoTracks.length - 1];
        screenTracks.push(picked);
        const idx = regularTracks.indexOf(picked);
        if (idx >= 0) regularTracks.splice(idx, 1);
      }
    }

    setRemoteStreams((prev) => {
      const next = new Map(prev);
      if (regularTracks.length > 0) {
        next.set(peerId, new MediaStream(regularTracks));
      } else {
        next.delete(peerId);
      }
      return next;
    });

    setRemoteScreenStreams((prev) => {
      const next = new Map(prev);
      if (screenTracks.length > 0 && (screenMeta?.isScreenSharing ?? true)) {
        next.set(peerId, new MediaStream(screenTracks));
      } else {
        next.delete(peerId);
      }
      return next;
    });

    setStreamRevision((n) => n + 1);
  }, []);

  const broadcastMediaPresence = useCallback(
    (patch?: Partial<{ isMuted: boolean; isVideoOff: boolean; isScreenSharing: boolean; isHandRaised: boolean }>) => {
      const payload = {
        participantId: currentUserIdRef.current,
        isMuted: patch?.isMuted ?? deviceStateRef.current.isMuted,
        isVideoOff: patch?.isVideoOff ?? deviceStateRef.current.isVideoOff,
        isScreenSharing: patch?.isScreenSharing ?? deviceStateRef.current.isScreenSharing,
        isHandRaised: patch?.isHandRaised ?? deviceStateRef.current.isHandRaised,
      };
      setParticipants((prev) =>
        prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, ...payload } : p))
      );
      try {
        signalingClientRef.current?.emitClassroomEvent('PARTICIPANT_MEDIA_CHANGED', payload);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'PARTICIPANT_MEDIA_CHANGED', payload });
        ch.close();
      } catch {}
    },
    []
  );

  const setActiveModule = useCallback((mod: ClassroomModule) => {
    setActiveModuleState(mod);
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      url.searchParams.set('surface', mod);
      window.history.replaceState({}, '', url.toString());
    }
    if (currentUserIdRef.current) {
      setParticipants((prev) =>
        prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, currentModule: mod } : p))
      );
      try {
        signalingClientRef.current?.emitClassroomEvent('MODULE_CHANGED', {
          participantId: currentUserIdRef.current,
          currentModule: mod,
        });
      } catch {}
    }
  }, []);

  const setUserRole = useCallback((role: UserRole) => {
    setUserRoleState(role);
    if (typeof window !== 'undefined' && window.history) {
      const url = new URL(window.location.href);
      url.searchParams.set('role', role);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const drainIceCandidates = useCallback(async (peerId: string, pc: RTCPeerConnection) => {
    const queue = iceCandidateQueueRef.current.get(peerId);
    if (queue && queue.length > 0) {
      iceCandidateQueueRef.current.delete(peerId);
      for (const candidate of queue) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (e) {
          console.warn('[WebRTC] Error draining queued ICE candidate:', e);
        }
      }
    }
  }, []);

  const attachCurrentTracksToPeer = useCallback((peerId: string, pc: RTCPeerConnection) => {
    const audioTrack = localAudioStreamRef.current?.getAudioTracks().find((t) => t.readyState === 'live');
    if (audioTrack && localAudioStreamRef.current) {
      const existing = audioSendersRef.current.get(peerId);
      if (existing) {
        existing.replaceTrack(audioTrack).catch(() => {});
      } else {
        try {
          const sender = pc.addTrack(audioTrack, localAudioStreamRef.current);
          audioSendersRef.current.set(peerId, sender);
        } catch {}
      }
    }

    const camTrack = localVideoStreamRef.current?.getVideoTracks().find((t) => t.readyState === 'live');
    if (camTrack && localVideoStreamRef.current) {
      const existing = cameraSendersRef.current.get(peerId);
      if (existing) {
        existing.replaceTrack(camTrack).catch(() => {});
      } else {
        try {
          const sender = pc.addTrack(camTrack, localVideoStreamRef.current);
          cameraSendersRef.current.set(peerId, sender);
        } catch {}
      }
    }

    const screenVideo = screenShareStreamRef.current?.getVideoTracks().find((t) => t.readyState === 'live');
    if (screenVideo && screenShareStreamRef.current) {
      const existing = screenVideoSendersRef.current.get(peerId);
      if (existing) {
        existing.replaceTrack(screenVideo).catch(() => {});
      } else {
        try {
          const sender = pc.addTrack(screenVideo, screenShareStreamRef.current);
          screenVideoSendersRef.current.set(peerId, sender);
        } catch {}
      }
    }

    const screenAudio = screenShareStreamRef.current?.getAudioTracks().find((t) => t.readyState === 'live');
    if (screenAudio && screenShareStreamRef.current) {
      const existing = screenAudioSendersRef.current.get(peerId);
      if (existing) {
        existing.replaceTrack(screenAudio).catch(() => {});
      } else {
        try {
          const sender = pc.addTrack(screenAudio, screenShareStreamRef.current);
          screenAudioSendersRef.current.set(peerId, sender);
        } catch {}
      }
    }
  }, []);

  const getOrCreatePeerConnection = useCallback(
    (peerId: string, initiateControlChannel: boolean = false) => {
      let pc = peerConnectionsRef.current.get(peerId);
      if (!pc || pc.signalingState === 'closed') {
        pc = new RTCPeerConnection({
          iceServers: iceServersRef.current,
        });

        pc.onnegotiationneeded = async () => {
          if (pc!.signalingState === 'closed') return;
          try {
            makingOfferRef.current.set(peerId, true);
            await pc!.setLocalDescription();
            if (signalingClientRef.current && pc!.localDescription) {
              signalingClientRef.current.emitClassroomEvent('WEBRTC_OFFER', {
                targetUserId: peerId,
                sdp: pc!.localDescription.sdp,
                type: pc!.localDescription.type,
                senderId: currentUserIdRef.current,
              });
            }
          } catch (err) {
            console.warn('[WebRTC] Negotiation error with', peerId, err);
          } finally {
            makingOfferRef.current.set(peerId, false);
          }
        };

        pc.ontrack = (event) => {
          const track = event.track;
          const incomingStream = event.streams?.[0];
          const streamId = incomingStream?.id || `synthetic-${peerId}-${track.kind}`;

          if (!peerTracksRef.current.has(peerId)) {
            peerTracksRef.current.set(peerId, new Map());
          }
          const map = peerTracksRef.current.get(peerId)!;
          map.set(track.id, { track, streamId });

          const refresh = () => rebuildPeerMediaMaps(peerId);
          track.onended = () => {
            map.delete(track.id);
            refresh();
          };
          track.onmute = refresh;
          track.onunmute = refresh;

          rebuildPeerMediaMaps(peerId);
        };

        pc.onicecandidate = (event) => {
          if (event.candidate && signalingClientRef.current) {
            signalingClientRef.current.emitClassroomEvent('WEBRTC_ICE_CANDIDATE', {
              targetUserId: peerId,
              candidate: event.candidate.toJSON ? event.candidate.toJSON() : event.candidate,
              senderId: currentUserIdRef.current,
            });
          }
        };

        pc.oniceconnectionstatechange = () => {
          if (pc!.iceConnectionState === 'failed') {
            try {
              (pc as any).restartIce?.();
            } catch {}
          }
        };

        attachCurrentTracksToPeer(peerId, pc);

        // Open a lightweight signaling DataChannel from the deterministic initiator so ICE/DTLS pre-warms even while muted
        if (initiateControlChannel && pc.getSenders().length === 0) {
          try {
            pc.createDataChannel('meet-sync');
          } catch {}
        }

        peerConnectionsRef.current.set(peerId, pc);
      }
      return pc;
    },
    [attachCurrentTracksToPeer, rebuildPeerMediaMaps]
  );

  const ensurePeersForActiveRoster = useCallback(
    (rosterIds: string[]) => {
      const myId = currentUserIdRef.current;
      if (!myId) return;
      rosterIds.forEach((peerId) => {
        if (!peerId || peerId === myId) return;
        const hasLocalMedia = Boolean(
          localAudioStreamRef.current || localVideoStreamRef.current || screenShareStreamRef.current
        );
        const shouldInitiateWarmup = myId.localeCompare(peerId) < 0 || hasLocalMedia;
        if (!peerConnectionsRef.current.has(peerId) && shouldInitiateWarmup) {
          getOrCreatePeerConnection(peerId, true);
        }
      });
    },
    [getOrCreatePeerConnection]
  );

  const syncAllConnectedPeersMedia = useCallback(() => {
    const myId = currentUserIdRef.current;
    if (!myId) return;
    participantsRef.current.forEach((p) => {
      if (p.id && p.id !== myId && p.connectionStatus !== 'disconnected') {
        const pc = getOrCreatePeerConnection(p.id, false);
        attachCurrentTracksToPeer(p.id, pc);
      }
    });
  }, [attachCurrentTracksToPeer, getOrCreatePeerConnection]);

  // Adaptive Video Bitrates for active speaker
  const updateAdaptiveVideoBitrates = useCallback((currentSpeakerId: string | null) => {
    const myId = currentUserIdRef.current;
    peerConnectionsRef.current.forEach((pc, peerId) => {
      try {
        const videoSender = cameraSendersRef.current.get(peerId) || pc.getSenders().find((s) => s.track?.kind === 'video');
        if (videoSender && typeof videoSender.getParameters === 'function') {
          const params = videoSender.getParameters();
          if (params?.encodings?.length) {
            const isSpeaker = currentSpeakerId === myId || currentSpeakerId === peerId;
            params.encodings[0].scaleResolutionDownBy = isSpeaker ? 1.0 : 2.0;
            params.encodings[0].maxBitrate = isSpeaker ? 1_200_000 : 250_000;
            videoSender.setParameters(params).catch(() => {});
          }
        }
      } catch {}
    });
  }, []);

  // Real-Time Audio Energy & Active Speaker Detection Loop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const interval = setInterval(() => {
      const levels = new Map<string, number>();
      let maxLevel = 0;
      let loudestSpeakerId: string | null = null;
      const myId = currentUserIdRef.current;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      // Only analyze if we have an active audio stream (avoid creating unused AudioContext in lobby before permission)
      if (!localAudioStreamRef.current && remoteStreams.size === 0) return;

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        try {
          audioContextRef.current = new AudioCtx();
        } catch {
          return;
        }
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (localAudioStreamRef.current && !deviceStateRef.current.isMuted && myId) {
        const stream = localAudioStreamRef.current;
        let entry = audioAnalysersRef.current.get(myId);
        if (!entry || entry.streamId !== stream.id) {
          try {
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            source.connect(analyser);
            entry = { source, analyser, streamId: stream.id };
            audioAnalysersRef.current.set(myId, entry);
          } catch {}
        }
        if (entry) {
          const dataArray = new Uint8Array(entry.analyser.frequencyBinCount);
          entry.analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i] * dataArray[i];
          const rms = Math.sqrt(sum / dataArray.length);
          const normalized = Math.min(100, Math.round((rms / 255) * 150));
          levels.set(myId, normalized);
          if (normalized > 15 && normalized > maxLevel) {
            maxLevel = normalized;
            loudestSpeakerId = myId;
          }
        }
      }

      remoteStreams.forEach((stream, peerId) => {
        const participant = participantsRef.current.find((p) => p.id === peerId);
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0 && audioTracks[0].readyState === 'live' && !participant?.isMuted) {
          let entry = audioAnalysersRef.current.get(peerId);
          if (!entry || entry.streamId !== stream.id) {
            try {
              const source = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              source.connect(analyser);
              entry = { source, analyser, streamId: stream.id };
              audioAnalysersRef.current.set(peerId, entry);
            } catch {}
          }
          if (entry) {
            const dataArray = new Uint8Array(entry.analyser.frequencyBinCount);
            entry.analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i] * dataArray[i];
            const rms = Math.sqrt(sum / dataArray.length);
            const normalized = Math.min(100, Math.round((rms / 255) * 150));
            levels.set(peerId, normalized);
            if (normalized > 15 && normalized > maxLevel) {
              maxLevel = normalized;
              loudestSpeakerId = peerId;
            }
          }
        }
      });

      const prevLevels = remoteAudioLevelsRef.current;
      let hasChanged = levels.size !== prevLevels.size;
      if (!hasChanged) {
        for (const [id, val] of levels.entries()) {
          if (!prevLevels.has(id) || Math.abs((prevLevels.get(id) || 0) - val) >= 5) {
            hasChanged = true;
            break;
          }
        }
      }
      if (hasChanged) {
        remoteAudioLevelsRef.current = levels;
        setRemoteAudioLevels(levels);
      }

      const now = Date.now();
      if (loudestSpeakerId) {
        lastActiveSpeakerTimeRef.current = now;
        if (activeSpeakerIdRef.current !== loudestSpeakerId) {
          activeSpeakerIdRef.current = loudestSpeakerId;
          setActiveSpeakerId(loudestSpeakerId);
          updateAdaptiveVideoBitrates(loudestSpeakerId);
        }
      } else if (now - lastActiveSpeakerTimeRef.current > 1500) {
        if (activeSpeakerIdRef.current !== null) {
          activeSpeakerIdRef.current = null;
          setActiveSpeakerId(null);
          updateAdaptiveVideoBitrates(null);
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [remoteStreams, updateAdaptiveVideoBitrates]);

  // Session Authentication Effect
  useEffect(() => {
    if (!classroomId) return;
    let isMounted = true;
    setAuthStatus('loading');
    setAuthErrorMessage(null);

    fetch(`/api/v1/classrooms/${classroomId}/live/session`)
      .then(async (res) => {
        if (!isMounted) return;
        if (res.status === 401) {
          setAuthStatus('unauthorized');
          setAuthErrorMessage('Authentication required. Please log in to join this live classroom.');
          return;
        }
        if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          setAuthStatus('forbidden');
          setAuthErrorMessage(errData.error || errData.message || 'Access denied to this live classroom.');
          return;
        }
        if (res.status === 404) {
          setAuthStatus('not_found');
          setAuthErrorMessage('Live classroom not found.');
          return;
        }
        if (!res.ok) {
          setAuthStatus('error');
          setAuthErrorMessage(`Failed to authenticate live session (${res.status}).`);
          return;
        }

        const data = await res.json();
        if (!isMounted) return;

        setSession(data.session);
        setUserRoleState(data.role);
        setIsAuthoritativeTeacher(data.role === 'teacher');
        setCurrentUserIdState(data.user.id);
        setCurrentUserNameState(data.user.name);
        setCurrentUserEmailState(data.user.email);
        setLiveSessionToken(data.liveSessionToken);
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          iceServersRef.current = data.iceServers;
        }
        setParticipants([
          {
            id: data.user.id,
            name: data.user.name,
            email: data.user.email || '',
            role: data.role,
            isMuted: deviceStateRef.current.isMuted,
            isVideoOff: deviceStateRef.current.isVideoOff,
            isScreenSharing: deviceStateRef.current.isScreenSharing,
            isHandRaised: deviceStateRef.current.isHandRaised,
            currentModule: activeModuleRef.current,
            connectionStatus: 'connected',
          },
        ]);
        setAuthStatus('authenticated');
      })
      .catch((err) => {
        if (!isMounted) return;
        setAuthStatus('error');
        setAuthErrorMessage(err.message || 'Network error connecting to live session service.');
      });

    return () => {
      isMounted = false;
    };
  }, [classroomId]);

  const sendNetworkTestEvent = useCallback((eventName: string, data?: unknown) => {
    if (signalingClientRef.current) {
      signalingClientRef.current.emitClassroomEvent(eventName, data);
    }
    setLastNetworkEvent({
      eventName,
      payload: data,
      timestamp: Date.now(),
      senderId: currentUserIdRef.current,
    });
  }, []);

  // Device Enumeration
  const refreshDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioIn: MediaDeviceOption[] = [];
      const videoIn: MediaDeviceOption[] = [];
      const audioOut: MediaDeviceOption[] = [];

      devices.forEach((d) => {
        const option: MediaDeviceOption = {
          deviceId: d.deviceId,
          label:
            d.label ||
            (d.kind === 'videoinput'
              ? `Camera (${videoIn.length + 1})`
              : d.kind === 'audioinput'
              ? `Microphone (${audioIn.length + 1})`
              : `Speaker (${audioOut.length + 1})`),
          kind: d.kind,
          groupId: d.groupId,
        };
        if (d.kind === 'audioinput') audioIn.push(option);
        else if (d.kind === 'videoinput') videoIn.push(option);
        else if (d.kind === 'audiooutput') audioOut.push(option);
      });

      if (audioIn.length > 0) setAvailableAudioInputs(audioIn);
      if (videoIn.length > 0) setAvailableVideoInputs(videoIn);
      if (audioOut.length > 0) setAvailableAudioOutputs(audioOut);
    } catch {}
  }, []);

  // Audio Analyser for local RMS level bar
  const setupAudioAnalyser = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx =
        typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
      if (!AudioCtx) return;

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.4;
      source.connect(analyser);
      analyserRef.current = analyser;

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const checkAudio = () => {
        if (!analyserRef.current) return;
        if (deviceStateRef.current.isMuted) {
          setDeviceState((prev) => (prev.audioLevel === 0 ? prev : { ...prev, audioLevel: 0 }));
          analyserLoopIdRef.current = requestAnimationFrame(checkAudio);
          return;
        }
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length;
        const calculatedLevel = Math.min(100, Math.round((avg / 120) * 100));
        setDeviceState((prev) =>
          prev.audioLevel === calculatedLevel ? prev : { ...prev, audioLevel: calculatedLevel }
        );
        analyserLoopIdRef.current = requestAnimationFrame(checkAudio);
      };

      if (analyserLoopIdRef.current) cancelAnimationFrame(analyserLoopIdRef.current);
      analyserLoopIdRef.current = requestAnimationFrame(checkAudio);
    } catch {}
  }, []);

  // Camera Controls
  const startCamera = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && (!session.permissions.allowStudentCamera || isMyCameraBlockedRef.current)) {
      const msg = isMyCameraBlockedRef.current
        ? 'Your camera has been blocked by the instructor'
        : 'Student cameras are locked by the instructor';
      setDeviceState((prev) => ({
        ...prev,
        isVideoOff: true,
        isCameraLoading: false,
        cameraError: msg,
      }));
      showToast(msg);
      return false;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setDeviceState((prev) => ({
        ...prev,
        isVideoOff: true,
        cameraError: 'Camera API not supported in this browser',
      }));
      showToast('Camera API not supported in this browser');
      return false;
    }

    setDeviceState((prev) => ({ ...prev, isCameraLoading: true, cameraError: null }));

    try {
      if (localVideoStreamRef.current) {
        localVideoStreamRef.current.getTracks().forEach((t) => t.stop());
        localVideoStreamRef.current = null;
        setLocalVideoStream(null);
      }

      const devId = deviceStateRef.current.videoDeviceId;
      const constraints: MediaStreamConstraints = {
        video:
          devId && devId !== 'default'
            ? { deviceId: { exact: devId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localVideoStreamRef.current = stream;
      setLocalVideoStream(stream);

      const newVideoTrack = stream.getVideoTracks()[0];
      if (newVideoTrack) {
        newVideoTrack.onended = () => {
          setDeviceState((prev) => ({ ...prev, isVideoOff: true }));
          broadcastMediaPresence({ isVideoOff: true });
        };
      }

      setDeviceState((prev) => ({
        ...prev,
        isVideoOff: false,
        isCameraLoading: false,
        cameraError: null,
        permissionStatus: {
          ...(prev.permissionStatus || { microphone: 'prompt', camera: 'prompt', screen: 'prompt' }),
          camera: 'granted',
        },
      }));

      syncAllConnectedPeersMedia();
      broadcastMediaPresence({ isVideoOff: false });
      refreshDevices();
      return true;
    } catch (err: any) {
      let msg = 'Failed to access camera';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied by user or system';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'No camera device detected';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        msg = 'Camera is currently in use by another application';
      }
      setDeviceState((prev) => ({
        ...prev,
        isVideoOff: true,
        isCameraLoading: false,
        cameraError: msg,
      }));
      showToast(msg);
      return false;
    }
  }, [session.permissions.allowStudentCamera, showToast, refreshDevices, syncAllConnectedPeersMedia, broadcastMediaPresence]);

  const stopCamera = useCallback(() => {
    cameraSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });

    if (localVideoStreamRef.current) {
      const stream = localVideoStreamRef.current;
      localVideoStreamRef.current = null;
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
    }
    setLocalVideoStream(null);
    setDeviceState((prev) => ({ ...prev, isVideoOff: true, isCameraLoading: false }));
    broadcastMediaPresence({ isVideoOff: true });
  }, [broadcastMediaPresence]);

  const toggleCamera = useCallback(() => {
    if (deviceStateRef.current.isVideoOff) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [startCamera, stopCamera]);

  // Microphone Controls
  const startMicrophone = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && (!session.permissions.allowStudentMicrophone || isMyMicBlockedRef.current)) {
      const msg = isMyMicBlockedRef.current
        ? 'Your microphone has been blocked by the instructor'
        : 'Student microphones are locked by the instructor';
      setDeviceState((prev) => ({
        ...prev,
        isMuted: true,
        isMicrophoneLoading: false,
        microphoneError: msg,
        audioLevel: 0,
      }));
      showToast(msg);
      return false;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setDeviceState((prev) => ({
        ...prev,
        isMuted: true,
        microphoneError: 'Microphone API not supported in this browser',
      }));
      showToast('Microphone API not supported in this browser');
      return false;
    }

    setDeviceState((prev) => ({ ...prev, isMicrophoneLoading: true, microphoneError: null }));

    try {
      if (localAudioStreamRef.current) {
        localAudioStreamRef.current.getTracks().forEach((t) => t.stop());
        localAudioStreamRef.current = null;
        setLocalAudioStream(null);
      }

      const devId = deviceStateRef.current.audioDeviceId;
      const constraints: MediaStreamConstraints = {
        audio:
          devId && devId !== 'default'
            ? {
                deviceId: { exact: devId },
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              }
            : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      localAudioStreamRef.current = stream;
      setLocalAudioStream(stream);
      setupAudioAnalyser(stream);

      setDeviceState((prev) => ({
        ...prev,
        isMuted: false,
        isMicrophoneLoading: false,
        microphoneError: null,
        permissionStatus: {
          ...(prev.permissionStatus || { microphone: 'prompt', camera: 'prompt', screen: 'prompt' }),
          microphone: 'granted',
        },
      }));

      syncAllConnectedPeersMedia();
      broadcastMediaPresence({ isMuted: false });
      refreshDevices();
      return true;
    } catch (err: any) {
      let msg = 'Failed to access microphone';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Microphone permission denied by user or system';
      } else if (err.name === 'NotFoundError') {
        msg = 'No microphone device detected';
      } else if (err.name === 'NotReadableError') {
        msg = 'Microphone is currently in use by another application';
      }
      setDeviceState((prev) => ({
        ...prev,
        isMuted: true,
        isMicrophoneLoading: false,
        microphoneError: msg,
        audioLevel: 0,
      }));
      showToast(msg);
      return false;
    }
  }, [session.permissions.allowStudentMicrophone, showToast, refreshDevices, setupAudioAnalyser, syncAllConnectedPeersMedia, broadcastMediaPresence]);

  const stopMicrophone = useCallback(() => {
    audioSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });

    if (localAudioStreamRef.current) {
      const stream = localAudioStreamRef.current;
      localAudioStreamRef.current = null;
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
    }
    setLocalAudioStream(null);
    setDeviceState((prev) => ({ ...prev, isMuted: true, isMicrophoneLoading: false, audioLevel: 0 }));
    broadcastMediaPresence({ isMuted: true });
  }, [broadcastMediaPresence]);

  const toggleMicrophone = useCallback(() => {
    if (deviceStateRef.current.isMuted) {
      if (userRoleRef.current === 'student' && (!session.permissions.allowStudentMicrophone || isMyMicBlockedRef.current)) {
        showToast(
          isMyMicBlockedRef.current
            ? 'Your microphone has been blocked by the instructor'
            : 'Student microphones are locked by the instructor'
        );
        return;
      }
      const hasLiveTrack = Boolean(
        localAudioStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live')
      );
      if (!hasLiveTrack) {
        startMicrophone();
      } else {
        localAudioStreamRef.current!.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
        setDeviceState((prev) => ({ ...prev, isMuted: false }));
        syncAllConnectedPeersMedia();
        broadcastMediaPresence({ isMuted: false });
      }
    } else {
      if (localAudioStreamRef.current) {
        localAudioStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setDeviceState((prev) => ({ ...prev, isMuted: true, audioLevel: 0 }));
      broadcastMediaPresence({ isMuted: true });
    }
  }, [session.permissions.allowStudentMicrophone, startMicrophone, syncAllConnectedPeersMedia, broadcastMediaPresence, showToast]);

  // Screen Sharing (Real WebRTC track transmission + Screen Share signal metadata)
  const stopScreenShare = useCallback(() => {
    const oldStreamId = screenShareStreamRef.current?.id;

    screenVideoSendersRef.current.forEach((sender, peerId) => {
      const pc = peerConnectionsRef.current.get(peerId);
      if (pc && pc.signalingState !== 'closed') {
        try {
          pc.removeTrack(sender);
        } catch {
          sender.replaceTrack(null).catch(() => {});
        }
      }
    });
    screenVideoSendersRef.current.clear();

    screenAudioSendersRef.current.forEach((sender, peerId) => {
      const pc = peerConnectionsRef.current.get(peerId);
      if (pc && pc.signalingState !== 'closed') {
        try {
          pc.removeTrack(sender);
        } catch {
          sender.replaceTrack(null).catch(() => {});
        }
      }
    });
    screenAudioSendersRef.current.clear();

    if (screenShareStreamRef.current) {
      const stream = screenShareStreamRef.current;
      screenShareStreamRef.current = null;
      stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
    }
    setScreenShareStream(null);
    setDeviceState((prev) => ({ ...prev, isScreenSharing: false, isScreenSharingLoading: false }));

    const screenPayload = {
      participantId: currentUserIdRef.current,
      isScreenSharing: false,
      streamId: oldStreamId,
    };
    setParticipants((prev) =>
      prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, isScreenSharing: false } : p))
    );
    try {
      signalingClientRef.current?.emitClassroomEvent('SCREEN_SHARE_CHANGED', screenPayload);
    } catch {}
    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'SCREEN_SHARE_CHANGED', payload: screenPayload });
      ch.close();
    } catch {}
    showToast('Screen sharing stopped');
  }, [showToast]);

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && !session.permissions.allowStudentScreenShare) {
      showToast('Screen sharing is currently restricted by the instructor');
      return false;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      setDeviceState((prev) => ({
        ...prev,
        isScreenSharing: false,
        screenShareError: 'Screen sharing not supported in this browser',
      }));
      showToast('Screen sharing not supported in this browser');
      return false;
    }

    setDeviceState((prev) => ({ ...prev, isScreenSharingLoading: true, screenShareError: null }));

    try {
      if (screenShareStreamRef.current) {
        screenShareStreamRef.current.getTracks().forEach((t) => t.stop());
        screenShareStreamRef.current = null;
        setScreenShareStream(null);
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 }, width: { max: 1920 }, height: { max: 1080 } },
        audio: true,
      });
      screenShareStreamRef.current = stream;
      setScreenShareStream(stream);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        if ('contentHint' in videoTrack) {
          try {
            videoTrack.contentHint = 'detail';
          } catch {}
        }
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }

      // Announce screen share stream/track IDs BEFORE adding tracks so peers classify it as a presentation stream
      const screenPayload = {
        participantId: currentUserIdRef.current,
        isScreenSharing: true,
        streamId: stream.id,
        trackId: videoTrack?.id,
      };
      setParticipants((prev) =>
        prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, isScreenSharing: true } : p))
      );
      try {
        signalingClientRef.current?.emitClassroomEvent('SCREEN_SHARE_CHANGED', screenPayload);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'SCREEN_SHARE_CHANGED', payload: screenPayload });
        ch.close();
      } catch {}

      syncAllConnectedPeersMedia();

      setDeviceState((prev) => ({
        ...prev,
        isScreenSharing: true,
        isScreenSharingLoading: false,
        screenShareError: null,
      }));
      showToast('Presenting your screen to everyone');
      return true;
    } catch (err: any) {
      let msg = 'Screen sharing cancelled';
      if (err.name === 'NotAllowedError') {
        msg = 'Screen share permission cancelled or denied';
      } else if (err.name !== 'AbortError') {
        msg = `Screen share error: ${err.message || String(err)}`;
      }
      setDeviceState((prev) => ({
        ...prev,
        isScreenSharing: false,
        isScreenSharingLoading: false,
        screenShareError: err.name === 'AbortError' || err.name === 'NotAllowedError' ? null : msg,
      }));
      showToast(msg);
      return false;
    }
  }, [session.permissions.allowStudentScreenShare, showToast, stopScreenShare, syncAllConnectedPeersMedia]);

  const toggleScreenShare = useCallback(() => {
    if (deviceStateRef.current.isScreenSharing) {
      stopScreenShare();
    } else {
      startScreenShare();
    }
  }, [startScreenShare, stopScreenShare]);

  // Hand Raise & Lower
  const toggleHandRaise = useCallback(() => {
    const next = !deviceStateRef.current.isHandRaised;
    setDeviceState((prev) => ({ ...prev, isHandRaised: next }));
    setParticipants((prev) =>
      prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, isHandRaised: next } : p))
    );
    const payload = {
      participantId: currentUserIdRef.current,
      participantName: currentUserNameRef.current,
      isRaised: next,
    };
    try {
      signalingClientRef.current?.emitClassroomEvent('HAND_RAISED', payload);
    } catch {}
    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'HAND_RAISED', payload });
      ch.close();
    } catch {}
    showToast(next ? 'Hand raised' : 'Hand lowered');
  }, [showToast]);

  const lowerHand = useCallback((participantId: string) => {
    setParticipants((prev) =>
      prev.map((p) => (p.id === participantId ? { ...p, isHandRaised: false } : p))
    );
    if (participantId === currentUserIdRef.current) {
      setDeviceState((prev) => ({ ...prev, isHandRaised: false }));
    }
    try {
      signalingClientRef.current?.emitClassroomEvent('HAND_RAISED', {
        participantId,
        isRaised: false,
      });
    } catch {}
  }, []);

  const lowerAllHands = useCallback(() => {
    setParticipants((prev) => prev.map((p) => ({ ...p, isHandRaised: false })));
    setDeviceState((prev) => ({ ...prev, isHandRaised: false }));
    try {
      signalingClientRef.current?.emitClassroomEvent('LOWER_ALL_HANDS', {}, true);
    } catch {}
    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'LOWER_ALL_HANDS' });
      ch.close();
    } catch {}
    showToast('All raised hands lowered');
  }, [showToast]);

  // Live Reactions
  const applyReactionForPeer = useCallback((peerId: string, reaction: ParticipantReaction) => {
    setActiveReactionByPeer((prev) => {
      const next = new Map(prev);
      next.set(peerId, reaction);
      return next;
    });
    const existingTimer = reactionTimersRef.current.get(peerId);
    if (existingTimer) clearTimeout(existingTimer);
    const timer = setTimeout(() => {
      setActiveReactionByPeer((prev) => {
        const next = new Map(prev);
        next.delete(peerId);
        return next;
      });
      reactionTimersRef.current.delete(peerId);
    }, 3500);
    reactionTimersRef.current.set(peerId, timer);
  }, []);

  const sendReaction = useCallback(
    (type: ParticipantReaction['type'], label: string) => {
      const reaction: ParticipantReaction = {
        type,
        label,
        timestamp: Date.now(),
      };
      if (currentUserIdRef.current) {
        applyReactionForPeer(currentUserIdRef.current, reaction);
      }
      const payload = {
        participantId: currentUserIdRef.current,
        participantName: currentUserNameRef.current,
        reaction,
      };
      try {
        signalingClientRef.current?.emitClassroomEvent('CLASS_REACTION', payload);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'CLASS_REACTION', payload });
        ch.close();
      } catch {}
    },
    [applyReactionForPeer]
  );

  // Live Class Chat
  const appendChatMessage = useCallback((msg: ChatMessage) => {
    setChatMessages((prev) => {
      if (prev.some((m) => m.id === msg.id)) return prev;
      return [...prev, msg];
    });
    if (!isChatOpenRef.current && msg.senderId !== currentUserIdRef.current) {
      setUnreadChatCount((c) => c + 1);
    }
  }, []);

  const sendChatMessage = useCallback(
    (text: string, isQuestion: boolean = false, isAnnouncement: boolean = false) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (userRoleRef.current === 'student' && !session.permissions.allowStudentChat) {
        showToast('Chat is currently disabled by the instructor');
        return;
      }

      const finalText = isQuestion && !trimmed.startsWith('[Q]') ? `[Q] ${trimmed}` : trimmed;
      const newMsg: ChatMessage = {
        id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        senderId: currentUserIdRef.current || `usr_${Date.now()}`,
        senderName: currentUserNameRef.current || (userRoleRef.current === 'teacher' ? 'Instructor' : 'Student'),
        senderRole: userRoleRef.current,
        text: finalText,
        timestamp: Date.now(),
        isAnnouncement: userRoleRef.current === 'teacher' && isAnnouncement,
      };

      appendChatMessage(newMsg);
      try {
        signalingClientRef.current?.emitClassroomEvent('CHAT_MESSAGE', newMsg);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'CHAT_MESSAGE', payload: newMsg });
        ch.close();
      } catch {}
    },
    [session.permissions.allowStudentChat, appendChatMessage, showToast]
  );

  // Moderation actions
  const muteAllStudents = useCallback(() => {
    setParticipants((prev) =>
      prev.map((p) =>
        p.role === 'student' ? { ...p, isMuted: true, unmuteRequestStatus: 'idle' } : p
      )
    );

    if (userRoleRef.current === 'student') {
      if (localAudioStreamRef.current) {
        localAudioStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setDeviceState((prev) => ({ ...prev, isMuted: true, audioLevel: 0 }));
    }

    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'TEACHER_MUTE_ALL' });
      ch.close();
    } catch {}

    try {
      signalingClientRef.current?.emitClassroomEvent('TEACHER_MUTE_ALL', {}, true);
    } catch {}

    showToast('All student microphones muted');
  }, [showToast]);

  const turnOffAllStudentCameras = useCallback(() => {
    setParticipants((prev) =>
      prev.map((p) =>
        p.role === 'student' ? { ...p, isVideoOff: true, cameraRequestStatus: 'idle' } : p
      )
    );

    if (userRoleRef.current === 'student') {
      if (localVideoStreamRef.current) {
        localVideoStreamRef.current.getTracks().forEach((t) => t.stop());
        localVideoStreamRef.current = null;
        setLocalVideoStream(null);
      }
      setDeviceState((prev) => ({ ...prev, isVideoOff: true }));
    }

    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'TEACHER_STOP_ALL_CAMERAS' });
      ch.close();
    } catch {}

    try {
      signalingClientRef.current?.emitClassroomEvent('TEACHER_STOP_ALL_CAMERAS', {}, true);
    } catch {}

    showToast('All student cameras turned off');
  }, [showToast]);

  const muteStudent = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      if (!target) return;

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === studentId ? { ...p, isMuted: true, unmuteRequestStatus: 'idle' } : p
        )
      );

      if (studentId === currentUserIdRef.current) {
        stopMicrophone();
      }

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_MUTE_STUDENT', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_MUTE_STUDENT',
          { targetStudentId: studentId },
          true
        );
      } catch {}

      showToast(`Muted ${target.name}`);
    },
    [stopMicrophone, showToast]
  );

  const turnOffStudentCamera = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      if (!target) return;

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === studentId ? { ...p, isVideoOff: true, cameraRequestStatus: 'idle' } : p
        )
      );

      if (studentId === currentUserIdRef.current) {
        stopCamera();
      }

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_STOP_CAMERA', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_STOP_CAMERA',
          { targetStudentId: studentId },
          true
        );
      } catch {}

      showToast(`Turned off ${target.name}'s camera`);
    },
    [stopCamera, showToast]
  );

  const requestStudentUnmute = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      if (!target) return;
      if (!session.permissions.allowStudentMicrophone) {
        showToast('Unlock student microphones first to send unmute requests');
        return;
      }

      setParticipants((prev) =>
        prev.map((p) => (p.id === studentId ? { ...p, unmuteRequestStatus: 'pending' } : p))
      );

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_REQUEST_UNMUTE', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_REQUEST_UNMUTE',
          { targetStudentId: studentId },
          true
        );
      } catch {}

      showToast(`Asked ${target.name} to unmute`);
    },
    [session.permissions.allowStudentMicrophone, showToast]
  );

  const requestStudentCamera = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      if (!target) return;
      if (!session.permissions.allowStudentCamera) {
        showToast('Unlock student cameras first to send camera requests');
        return;
      }

      setParticipants((prev) =>
        prev.map((p) => (p.id === studentId ? { ...p, cameraRequestStatus: 'pending' } : p))
      );

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_REQUEST_CAMERA', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_REQUEST_CAMERA',
          { targetStudentId: studentId },
          true
        );
      } catch {}

      showToast(`Asked ${target.name} to turn on camera`);
    },
    [session.permissions.allowStudentCamera, showToast]
  );

  const blockStudentMic = useCallback(
    (studentId: string, blocked: boolean) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      const evtName = blocked ? 'TEACHER_BLOCK_STUDENT_MIC' : 'TEACHER_UNBLOCK_STUDENT_MIC';

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === studentId
            ? {
                ...p,
                micBlockedByHost: blocked,
                ...(blocked ? { isMuted: true, unmuteRequestStatus: 'idle' as const } : {}),
              }
            : p
        )
      );

      if (studentId === currentUserIdRef.current) {
        setIsMyMicBlocked(blocked);
        if (blocked) stopMicrophone();
      }

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: evtName, payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(evtName, { targetStudentId: studentId }, true);
      } catch {}

      showToast(
        target
          ? blocked
            ? `Blocked ${target.name}'s microphone`
            : `Allowed ${target.name}'s microphone`
          : blocked
          ? 'Blocked student microphone'
          : 'Allowed student microphone'
      );
    },
    [stopMicrophone, showToast]
  );

  const blockStudentCamera = useCallback(
    (studentId: string, blocked: boolean) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      const evtName = blocked ? 'TEACHER_BLOCK_STUDENT_CAMERA' : 'TEACHER_UNBLOCK_STUDENT_CAMERA';

      setParticipants((prev) =>
        prev.map((p) =>
          p.id === studentId
            ? {
                ...p,
                cameraBlockedByHost: blocked,
                ...(blocked ? { isVideoOff: true, cameraRequestStatus: 'idle' as const } : {}),
              }
            : p
        )
      );

      if (studentId === currentUserIdRef.current) {
        setIsMyCameraBlocked(blocked);
        if (blocked) stopCamera();
      }

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: evtName, payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(evtName, { targetStudentId: studentId }, true);
      } catch {}

      showToast(
        target
          ? blocked
            ? `Blocked ${target.name}'s camera`
            : `Allowed ${target.name}'s camera`
          : blocked
          ? 'Blocked student camera'
          : 'Allowed student camera'
      );
    },
    [stopCamera, showToast]
  );

  const removeAndBlockStudent = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      setParticipants((prev) => prev.filter((p) => p.id !== studentId));

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_REMOVE_STUDENT', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_REMOVE_STUDENT',
          { targetStudentId: studentId },
          true
        );
      } catch {}

      showToast(`Removed and blocked ${target?.name || 'participant'} from this live session`);
    },
    [showToast]
  );

  const updatePermissionFlag = useCallback(
    (patch: Partial<ClassroomSession['permissions']>, labelOn: string, labelOff: string, key: keyof ClassroomSession['permissions']) => {
      setSession((prev) => {
        const nextVal = patch[key] !== undefined ? Boolean(patch[key]) : !prev.permissions[key];
        const nextPerms = { ...prev.permissions, [key]: nextVal };

        if (key === 'allowStudentMicrophone' && !nextVal) muteAllStudents();
        if (key === 'allowStudentCamera' && !nextVal) turnOffAllStudentCameras();
        showToast(nextVal ? labelOn : labelOff);

        try {
          const ch = new BroadcastChannel('cortex_classroom_control');
          ch.postMessage({ type: 'PERMISSIONS_UPDATED', payload: { [key]: nextVal } });
          ch.close();
        } catch {}

        try {
          signalingClientRef.current?.emitClassroomEvent('PERMISSIONS_UPDATED', { [key]: nextVal }, true);
        } catch {}

        return { ...prev, permissions: nextPerms };
      });
    },
    [muteAllStudents, turnOffAllStudentCameras, showToast]
  );

  const toggleStudentMicrophoneLock = useCallback(() => {
    updatePermissionFlag({}, 'Student microphones unlocked', 'Student microphones locked', 'allowStudentMicrophone');
  }, [updatePermissionFlag]);

  const toggleStudentCameraLock = useCallback(() => {
    updatePermissionFlag({}, 'Student cameras unlocked', 'Student cameras locked', 'allowStudentCamera');
  }, [updatePermissionFlag]);

  const toggleStudentChatLock = useCallback(() => {
    updatePermissionFlag({}, 'Student chat enabled', 'Student chat disabled', 'allowStudentChat');
  }, [updatePermissionFlag]);

  const toggleStudentScreenShareLock = useCallback(() => {
    updatePermissionFlag({}, 'Student screen sharing enabled', 'Student screen sharing disabled', 'allowStudentScreenShare');
  }, [updatePermissionFlag]);

  const setAudioDevice = useCallback(
    (audioDeviceId: string) => {
      deviceStateRef.current = { ...deviceStateRef.current, audioDeviceId };
      setDeviceState((prev) => ({ ...prev, audioDeviceId }));
      showToast('Microphone device updated');
      if (localAudioStreamRef.current) {
        startMicrophone();
      }
    },
    [showToast, startMicrophone]
  );

  const setVideoDevice = useCallback(
    (videoDeviceId: string) => {
      deviceStateRef.current = { ...deviceStateRef.current, videoDeviceId };
      setDeviceState((prev) => ({ ...prev, videoDeviceId }));
      showToast('Camera device updated');
      if (localVideoStreamRef.current) {
        startCamera();
      }
    },
    [showToast, startCamera]
  );

  const setAudioOutputDevice = useCallback(
    (audioOutputDeviceId: string) => {
      setDeviceState((prev) => ({ ...prev, audioOutputDeviceId }));
      showToast('Speaker output device updated');
    },
    [showToast]
  );

  const respondToMediaRequest = useCallback(
    async (type: 'unmute' | 'camera', accept: boolean) => {
      setPendingMediaRequest(null);
      if (accept) {
        if (type === 'unmute') {
          if (!session.permissions.allowStudentMicrophone) {
            showToast('Microphones are locked by instructor');
            return;
          }
          await startMicrophone();
        } else {
          if (!session.permissions.allowStudentCamera) {
            showToast('Cameras are locked by instructor');
            return;
          }
          await startCamera();
        }
      } else {
        showToast(`Declined instructor ${type === 'unmute' ? 'unmute' : 'camera'} request`);
      }

      const payload = { targetStudentId: currentUserIdRef.current, type, accepted: accept };
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'MEDIA_REQUEST_RESPONSE', payload });
        ch.close();
      } catch {}
      try {
        signalingClientRef.current?.emitClassroomEvent('MEDIA_REQUEST_RESPONSE', payload);
      } catch {}
    },
    [session.permissions, startMicrophone, startCamera, showToast]
  );

  // Join & Leave Call Lifecycle
  const joinCall = useCallback(() => {
    setSessionEndedByHost(false);
    setHasJoinedCall(true);
    setCallJoinedAt(Date.now());
  }, []);

  const leaveCall = useCallback(
    async (endForAll: boolean = false) => {
      if (endForAll && userRoleRef.current === 'teacher') {
        try {
          signalingClientRef.current?.emitClassroomEvent(
            'TEACHER_END_SESSION',
            { endedBy: currentUserNameRef.current },
            true
          );
        } catch {}
        try {
          const ch = new BroadcastChannel('cortex_classroom_control');
          ch.postMessage({ type: 'TEACHER_END_SESSION', payload: { endedBy: currentUserNameRef.current } });
          ch.close();
        } catch {}
      }

      if (screenShareStreamRef.current) {
        screenShareStreamRef.current.getTracks().forEach((t) => t.stop());
        screenShareStreamRef.current = null;
        setScreenShareStream(null);
      }
      if (localVideoStreamRef.current) {
        localVideoStreamRef.current.getTracks().forEach((t) => t.stop());
        localVideoStreamRef.current = null;
        setLocalVideoStream(null);
      }
      if (localAudioStreamRef.current) {
        localAudioStreamRef.current.getTracks().forEach((t) => t.stop());
        localAudioStreamRef.current = null;
        setLocalAudioStream(null);
      }

      peerConnectionsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {}
      });
      peerConnectionsRef.current.clear();
      signalingClientRef.current?.disconnect();
      signalingClientRef.current = null;
      await exitFullscreen();
    },
    [exitFullscreen]
  );

  // Shared event dispatcher (WebSocket + BroadcastChannel)
  const handleClassroomControlEvent = useCallback(
    (eventName: string, data: any, senderId?: string) => {
      const myId = currentUserIdRef.current;

      if (eventName === 'PARTICIPANT_MEDIA_CHANGED' && data) {
        const pid = data.participantId || senderId;
        if (!pid || pid === myId) return;
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === pid
              ? {
                  ...p,
                  ...(typeof data.isMuted === 'boolean' ? { isMuted: data.isMuted } : {}),
                  ...(typeof data.isVideoOff === 'boolean' ? { isVideoOff: data.isVideoOff } : {}),
                  ...(typeof data.isScreenSharing === 'boolean' ? { isScreenSharing: data.isScreenSharing } : {}),
                  ...(typeof data.isHandRaised === 'boolean' ? { isHandRaised: data.isHandRaised } : {}),
                }
              : p
          )
        );
      } else if (eventName === 'SCREEN_SHARE_CHANGED' && data) {
        const pid = data.participantId || senderId;
        if (!pid || pid === myId) return;
        const sharing = Boolean(data.isScreenSharing);
        if (sharing) {
          peerScreenMetaRef.current.set(pid, {
            isScreenSharing: true,
            streamId: data.streamId,
            trackId: data.trackId,
          });
        } else {
          peerScreenMetaRef.current.set(pid, { isScreenSharing: false });
        }
        setParticipants((prev) =>
          prev.map((p) => (p.id === pid ? { ...p, isScreenSharing: sharing } : p))
        );
        rebuildPeerMediaMaps(pid);
      } else if (eventName === 'HAND_RAISED' && data) {
        const pid = data.participantId || senderId;
        if (!pid) return;
        const raised = Boolean(data.isRaised);
        setParticipants((prev) =>
          prev.map((p) => (p.id === pid ? { ...p, isHandRaised: raised } : p))
        );
        if (pid === myId) {
          setDeviceState((prev) => ({ ...prev, isHandRaised: raised }));
        } else if (raised && userRoleRef.current === 'teacher') {
          showToast(`${data.participantName || 'A student'} raised their hand`);
        }
      } else if (eventName === 'LOWER_ALL_HANDS') {
        setParticipants((prev) => prev.map((p) => ({ ...p, isHandRaised: false })));
        setDeviceState((prev) => ({ ...prev, isHandRaised: false }));
      } else if (eventName === 'MODULE_CHANGED' && data) {
        const pid = data.participantId || senderId;
        if (!pid || pid === myId || !data.currentModule) return;
        setParticipants((prev) =>
          prev.map((p) => (p.id === pid ? { ...p, currentModule: data.currentModule } : p))
        );
      } else if (eventName === 'CHAT_MESSAGE' && data?.text) {
        appendChatMessage({
          id: data.id || `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: data.senderId || senderId || 'peer',
          senderName: data.senderName || 'Participant',
          senderRole: data.senderRole === 'teacher' ? 'teacher' : 'student',
          text: data.text,
          timestamp: data.timestamp || Date.now(),
          isAnnouncement: Boolean(data.isAnnouncement),
        });
      } else if (eventName === 'CLASS_REACTION' && data?.reaction) {
        const pid = data.participantId || senderId;
        if (pid && pid !== myId) {
          applyReactionForPeer(pid, data.reaction);
        }
      } else if (eventName === 'TEACHER_MUTE_STUDENT' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) => (p.id === data.targetStudentId ? { ...p, isMuted: true } : p))
        );
        if (data.targetStudentId === myId) {
          stopMicrophone();
          showToast('Your microphone was muted by the instructor');
        }
      } else if (eventName === 'TEACHER_STOP_CAMERA' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) => (p.id === data.targetStudentId ? { ...p, isVideoOff: true } : p))
        );
        if (data.targetStudentId === myId) {
          stopCamera();
          showToast('Your camera was turned off by the instructor');
        }
      } else if (eventName === 'TEACHER_BLOCK_STUDENT_MIC' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === data.targetStudentId ? { ...p, isMuted: true, micBlockedByHost: true } : p
          )
        );
        if (data.targetStudentId === myId) {
          isMyMicBlockedRef.current = true;
          setIsMyMicBlocked(true);
          stopMicrophone();
          showToast('Your microphone was blocked by the instructor');
        }
      } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_MIC' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === data.targetStudentId ? { ...p, micBlockedByHost: false } : p
          )
        );
        if (data.targetStudentId === myId) {
          isMyMicBlockedRef.current = false;
          setIsMyMicBlocked(false);
          showToast('Your microphone was unblocked by the instructor');
        }
      } else if (eventName === 'TEACHER_BLOCK_STUDENT_CAMERA' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === data.targetStudentId ? { ...p, isVideoOff: true, cameraBlockedByHost: true } : p
          )
        );
        if (data.targetStudentId === myId) {
          isMyCameraBlockedRef.current = true;
          setIsMyCameraBlocked(true);
          stopCamera();
          showToast('Your camera was blocked by the instructor');
        }
      } else if (eventName === 'TEACHER_UNBLOCK_STUDENT_CAMERA' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) =>
            p.id === data.targetStudentId ? { ...p, cameraBlockedByHost: false } : p
          )
        );
        if (data.targetStudentId === myId) {
          isMyCameraBlockedRef.current = false;
          setIsMyCameraBlocked(false);
          showToast('Your camera was unblocked by the instructor');
        }
      } else if (eventName === 'STUDENT_REMOVED_BY_HOST' || (eventName === 'TEACHER_REMOVE_STUDENT' && data?.targetStudentId === myId)) {
        if (data?.targetStudentId === myId && userRoleRef.current === 'student') {
          setBlockedByHost(true);
          leaveCall(false).catch(() => {});
        } else if (data?.targetStudentId && data.targetStudentId !== myId) {
          setParticipants((prev) => prev.filter((p) => p.id !== data.targetStudentId));
        }
      } else if (eventName === 'TEACHER_REQUEST_UNMUTE' && data?.targetStudentId === myId) {
        if (isMyMicBlockedRef.current || !session.permissions.allowStudentMicrophone) {
          return;
        }
        setPendingMediaRequest({
          type: 'unmute',
          targetStudentId: myId,
          targetStudentName: 'You',
          status: 'pending',
          timestamp: Date.now(),
        });
      } else if (eventName === 'TEACHER_REQUEST_CAMERA' && data?.targetStudentId === myId) {
        if (isMyCameraBlockedRef.current || !session.permissions.allowStudentCamera) {
          return;
        }
        setPendingMediaRequest({
          type: 'camera',
          targetStudentId: myId,
          targetStudentName: 'You',
          status: 'pending',
          timestamp: Date.now(),
        });
      } else if (eventName === 'TEACHER_MUTE_ALL' && userRoleRef.current === 'student') {
        stopMicrophone();
        setParticipants((prev) => prev.map((p) => (p.role === 'student' ? { ...p, isMuted: true } : p)));
        showToast('All student microphones were muted by the instructor');
      } else if (eventName === 'TEACHER_STOP_ALL_CAMERAS' && userRoleRef.current === 'student') {
        stopCamera();
        setParticipants((prev) => prev.map((p) => (p.role === 'student' ? { ...p, isVideoOff: true } : p)));
        showToast('All student cameras were turned off by the instructor');
      } else if (eventName === 'PERMISSIONS_UPDATED' && data) {
        setSession((prev) => ({
          ...prev,
          permissions: {
            ...prev.permissions,
            ...(data.allowStudentMicrophone !== undefined ? { allowStudentMicrophone: data.allowStudentMicrophone } : {}),
            ...(data.allowStudentCamera !== undefined ? { allowStudentCamera: data.allowStudentCamera } : {}),
            ...(data.allowStudentChat !== undefined ? { allowStudentChat: data.allowStudentChat } : {}),
            ...(data.allowStudentScreenShare !== undefined ? { allowStudentScreenShare: data.allowStudentScreenShare } : {}),
          },
        }));
      } else if (eventName === 'MEDIA_REQUEST_RESPONSE' && data?.targetStudentId) {
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.id !== data.targetStudentId) return p;
            if (data.type === 'unmute') {
              return {
                ...p,
                isMuted: data.accepted ? false : p.isMuted,
                unmuteRequestStatus: data.accepted ? 'accepted' : 'declined',
              };
            }
            return {
              ...p,
              isVideoOff: data.accepted ? false : p.isVideoOff,
              cameraRequestStatus: data.accepted ? 'accepted' : 'declined',
            };
          })
        );
      } else if (eventName === 'TEACHER_END_SESSION') {
        setSessionEndedByHost(true);
        leaveCall(false).catch(() => {});
      }
    },
    [appendChatMessage, applyReactionForPeer, leaveCall, rebuildPeerMediaMaps, session.permissions.allowStudentCamera, session.permissions.allowStudentMicrophone, showToast, stopCamera, stopMicrophone]
  );

  // Cross-tab BroadcastChannel listener
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('cortex_classroom_control');
      channel.onmessage = (event: MessageEvent<any>) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object' || !msg.type) return;
        handleClassroomControlEvent(msg.type, msg.payload);
      };
    } catch {}
    return () => {
      try {
        channel?.close();
      } catch {}
    };
  }, [handleClassroomControlEvent]);

  // Real-time WebSocket Signaling Lifecycle (runs only once authenticated & user has clicked Join Call)
  useEffect(() => {
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    const allowConnect =
      (!isTest || (typeof window !== 'undefined' && Boolean((window as any).__ENABLE_TEST_WS__))) &&
      authStatus === 'authenticated' &&
      hasJoinedCall;

    if (!allowConnect) return;

    let isCancelled = false;
    const targetRoom = (classroomId || session.id || 'default').toUpperCase().trim();
    const client = new WebSocketClient({
      autoReconnect: !isTest,
      maxReconnectAttempts: isTest ? 1 : 10,
    });

    signalingClientRef.current = client;
    setSignalingClient(client);

    const unsubState = client.onStateChange((state) => {
      if (state === 'connected') {
        setConnectionStatus('connected');
      } else if (state === 'reconnecting' || state === 'connecting') {
        setConnectionStatus('reconnecting');
      } else {
        setConnectionStatus('disconnected');
      }
    });

    const unsubMessage = client.onMessage((envelope) => {
      const myId = currentUserIdRef.current;

      if (envelope.type === 'JOIN_REJECTED') {
        const rej = envelope.payload as any;
        if (rej?.code === 'BLOCKED_BY_HOST') {
          setBlockedByHost(true);
          leaveCall(false).catch(() => {});
        } else if (rej?.reason) {
          showToast(rej.reason);
        }
        return;
      }

      if (envelope.type === 'JOIN_ACCEPTED') {
        const payload = envelope.payload as JoinAcceptedPayload;
        const activeList = Array.isArray(payload?.activeParticipants) ? payload.activeParticipants : [];
        const peerIds: string[] = [];

        setParticipants(() => {
          const nextMap = new Map<string, Participant>();
          nextMap.set(myId, {
            id: myId,
            name: currentUserNameRef.current,
            email: currentUserEmail,
            role: userRoleRef.current,
            isMuted: deviceStateRef.current.isMuted,
            isVideoOff: deviceStateRef.current.isVideoOff,
            isScreenSharing: deviceStateRef.current.isScreenSharing,
            isHandRaised: deviceStateRef.current.isHandRaised,
            currentModule: activeModuleRef.current,
            connectionStatus: 'connected',
          });

          activeList.forEach((ap) => {
            if (!ap.id || ap.id === myId) return;
            peerIds.push(ap.id);
            if (ap.isScreenSharing) {
              peerScreenMetaRef.current.set(ap.id, { isScreenSharing: true });
            }
            nextMap.set(ap.id, {
              id: ap.id,
              name: ap.name,
              email: '',
              role: ap.role,
              isMuted: ap.isMuted ?? true,
              isVideoOff: ap.isVideoOff ?? true,
              isScreenSharing: ap.isScreenSharing ?? false,
              isHandRaised: ap.isHandRaised ?? false,
              currentModule: ap.currentModule || 'meeting',
              connectionStatus: 'connected',
            });
          });

          return Array.from(nextMap.values());
        });

        ensurePeersForActiveRoster(peerIds);
      } else if (envelope.type === 'SESSION_HYDRATION_SNAPSHOT') {
        const snap = envelope.payload as any;
        if (snap?.presence?.activeParticipants && Array.isArray(snap.presence.activeParticipants)) {
          const peerIds: string[] = [];
          setParticipants((prev) => {
            const map = new Map(prev.map((p) => [p.id, p]));
            snap.presence.activeParticipants.forEach((ap: any) => {
              const pid = ap.userId || ap.id;
              if (!pid || pid === myId) return;
              peerIds.push(pid);
              if (ap.isScreenSharing) {
                peerScreenMetaRef.current.set(pid, { isScreenSharing: true });
              }
              map.set(pid, {
                id: pid,
                name: ap.name,
                email: '',
                role: (ap.role === 'teacher' || ap.role === 'admin' ? 'teacher' : 'student') as UserRole,
                isMuted: ap.isMuted ?? true,
                isVideoOff: ap.isVideoOff ?? true,
                isScreenSharing: ap.isScreenSharing ?? false,
                isHandRaised: ap.isHandRaised ?? false,
                currentModule: (ap.currentModule || 'meeting') as ClassroomModule,
                connectionStatus: 'connected',
              });
            });
            return Array.from(map.values());
          });
          ensurePeersForActiveRoster(peerIds);
        }
        if (snap?.permissions) {
          setSession((prev) => ({
            ...prev,
            permissions: { ...prev.permissions, ...snap.permissions },
          }));
        }
        if (Array.isArray(snap?.blockedMicUserIds)) {
          const blockedMicSet = new Set<string>(snap.blockedMicUserIds);
          if (myId && blockedMicSet.has(myId) && userRoleRef.current === 'student') {
            isMyMicBlockedRef.current = true;
            setIsMyMicBlocked(true);
            stopMicrophone();
          }
          setParticipants((prev) =>
            prev.map((p) => ({ ...p, micBlockedByHost: blockedMicSet.has(p.id) }))
          );
        }
        if (Array.isArray(snap?.blockedCameraUserIds)) {
          const blockedCamSet = new Set<string>(snap.blockedCameraUserIds);
          if (myId && blockedCamSet.has(myId) && userRoleRef.current === 'student') {
            isMyCameraBlockedRef.current = true;
            setIsMyCameraBlocked(true);
            stopCamera();
          }
          setParticipants((prev) =>
            prev.map((p) => ({ ...p, cameraBlockedByHost: blockedCamSet.has(p.id) }))
          );
        }
        if (Array.isArray(snap?.chatMessages) && snap.chatMessages.length > 0) {
          setChatMessages((prev) => {
            const existing = new Set(prev.map((m) => m.id));
            const merged = [...prev];
            snap.chatMessages.forEach((m: ChatMessage) => {
              if (!existing.has(m.id)) merged.push(m);
            });
            return merged;
          });
        }
      } else if (envelope.type === 'PARTICIPANT_JOINED') {
        const p = (envelope.payload as ParticipantJoinedPayload)?.participant;
        if (p && p.id && p.id !== myId) {
          if (p.isScreenSharing) {
            peerScreenMetaRef.current.set(p.id, { isScreenSharing: true });
          }
          setParticipants((prev) => {
            const nextEntry: Participant = {
              id: p.id,
              name: p.name,
              email: '',
              role: p.role,
              isMuted: p.isMuted ?? true,
              isVideoOff: p.isVideoOff ?? true,
              isScreenSharing: p.isScreenSharing ?? false,
              isHandRaised: p.isHandRaised ?? false,
              currentModule: p.currentModule || 'meeting',
              connectionStatus: 'connected',
            };
            const idx = prev.findIndex((x) => x.id === p.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...nextEntry };
              return copy;
            }
            return [...prev, nextEntry];
          });
          ensurePeersForActiveRoster([p.id]);
        }
      } else if (envelope.type === 'PARTICIPANT_LEFT') {
        const leftId = (envelope.payload as ParticipantLeftPayload)?.participantId;
        if (leftId && leftId !== myId) {
          setParticipants((prev) => prev.filter((x) => x.id !== leftId));
          const pc = peerConnectionsRef.current.get(leftId);
          if (pc) {
            try {
              pc.close();
            } catch {}
            peerConnectionsRef.current.delete(leftId);
          }
          audioSendersRef.current.delete(leftId);
          cameraSendersRef.current.delete(leftId);
          screenVideoSendersRef.current.delete(leftId);
          screenAudioSendersRef.current.delete(leftId);
          peerTracksRef.current.delete(leftId);
          peerScreenMetaRef.current.delete(leftId);
          rebuildPeerMediaMaps(leftId);
        }
      } else if (envelope.type === 'CLASSROOM_EVENT') {
        const eventPayload = envelope.payload as ClassroomEventPayload | undefined;
        const eventName = eventPayload?.eventName || '';
        const data = eventPayload?.data;
        setLastNetworkEvent({
          eventName,
          payload: data,
          timestamp: envelope.timestamp,
          senderId: envelope.senderId,
        });

        // WebRTC Perfect Negotiation
        if (eventName === 'WEBRTC_OFFER' && data?.targetUserId === myId && data?.sdp) {
          const senderId = envelope.senderId || data.senderId;
          if (!senderId || senderId === myId) return;
          const pc = getOrCreatePeerConnection(senderId, false);
          const isPolite = myId.localeCompare(senderId) > 0;
          const isMakingOffer = Boolean(makingOfferRef.current.get(senderId));
          const offerCollision = isMakingOffer || pc.signalingState !== 'stable';

          const ignoreOffer = !isPolite && offerCollision;
          ignoreOfferRef.current.set(senderId, ignoreOffer);
          if (ignoreOffer) return;

          (async () => {
            try {
              if (offerCollision && pc.signalingState !== 'stable') {
                await pc.setLocalDescription({ type: 'rollback' });
              }
              await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: data.sdp }));
              await drainIceCandidates(senderId, pc);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              signalingClientRef.current?.emitClassroomEvent('WEBRTC_ANSWER', {
                targetUserId: senderId,
                sdp: answer.sdp,
                type: answer.type,
                senderId: myId,
              });
            } catch (e) {
              console.warn('[WebRTC] Error handling offer:', e);
            }
          })();
          return;
        }

        if (eventName === 'WEBRTC_ANSWER' && data?.targetUserId === myId && data?.sdp) {
          const senderId = envelope.senderId || data.senderId;
          const pc = peerConnectionsRef.current.get(senderId);
          if (pc && pc.signalingState === 'have-local-offer') {
            (async () => {
              try {
                await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: data.sdp }));
                await drainIceCandidates(senderId, pc);
              } catch (e) {
                console.warn('[WebRTC] Error setting answer:', e);
              }
            })();
          }
          return;
        }

        if (eventName === 'WEBRTC_ICE_CANDIDATE' && data?.targetUserId === myId && data?.candidate) {
          const senderId = envelope.senderId || data.senderId;
          const pc = peerConnectionsRef.current.get(senderId);
          if (pc && pc.remoteDescription && pc.remoteDescription.type) {
            pc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(() => {});
          } else {
            const q = iceCandidateQueueRef.current.get(senderId) || [];
            q.push(data.candidate);
            iceCandidateQueueRef.current.set(senderId, q);
          }
          return;
        }

        handleClassroomControlEvent(eventName, data, envelope.senderId);
      }
    });

    const connectToSignaling = async () => {
      if (typeof window === 'undefined' || !window.location) return;
      const isLocal =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const tokenQuery = liveSessionToken ? `?token=${encodeURIComponent(liveSessionToken)}` : '';

      let resolvedWsUrl = `${protocol}//${window.location.host}/api/v1/classrooms/${targetRoom}/ws${tokenQuery}`;
      if (isLocal) {
        resolvedWsUrl = `${protocol}//${window.location.hostname}:3002/api/v1/classrooms/${targetRoom}/ws${tokenQuery}`;
        try {
          const probe = await fetch(`/api/v1/classrooms/${targetRoom}/ws${tokenQuery}`);
          if (probe.ok) {
            const info = await probe.json().catch(() => null);
            const wsPort = info?.port || 3002;
            resolvedWsUrl = `${protocol}//${window.location.hostname}:${wsPort}/api/v1/classrooms/${targetRoom}/ws${tokenQuery}`;
          }
        } catch {}
      }

      if (isCancelled) return;
      client.setUrl(resolvedWsUrl);
      client.connect();
      client.joinClassroom(targetRoom, {
        requestedRole: userRoleRef.current,
        participantName: currentUserNameRef.current,
        joinToken: liveSessionToken || undefined,
        isMuted: deviceStateRef.current.isMuted,
        isVideoOff: deviceStateRef.current.isVideoOff,
        isScreenSharing: deviceStateRef.current.isScreenSharing,
        isHandRaised: deviceStateRef.current.isHandRaised,
        currentModule: activeModuleRef.current,
      });
    };

    connectToSignaling();

    return () => {
      isCancelled = true;
      unsubState();
      unsubMessage();
      client.disconnect();
      signalingClientRef.current = null;
      peerConnectionsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {}
      });
      peerConnectionsRef.current.clear();
    };
  }, [
    classroomId,
    session.id,
    authStatus,
    liveSessionToken,
    hasJoinedCall,
    currentUserEmail,
    ensurePeersForActiveRoster,
    getOrCreatePeerConnection,
    drainIceCandidates,
    rebuildPeerMediaMaps,
    handleClassroomControlEvent,
  ]);

  // Hardware device discovery
  useEffect(() => {
    refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      const handleDeviceChange = () => refreshDevices();
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, [refreshDevices]);

  // Complete cleanup on unmount
  useEffect(() => {
    return () => {
      localVideoStreamRef.current?.getTracks().forEach((t) => t.stop());
      localAudioStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenShareStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (analyserLoopIdRef.current) cancelAnimationFrame(analyserLoopIdRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
      reactionTimersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  return (
    <ClassroomContext.Provider
      value={{
        classroomId,
        session,
        userRole,
        setUserRole,
        activeModule,
        setActiveModule,
        connectionStatus,
        setConnectionStatus,
        deviceState,
        toggleMicrophone,
        toggleCamera,
        toggleScreenShare,
        toggleHandRaise,
        lowerHand,
        setAudioDevice,
        setVideoDevice,
        setAudioOutputDevice,
        participants,
        muteAllStudents,
        lowerAllHands,
        currentUserId,
        isChatOpen,
        setIsChatOpen,
        isParticipantsOpen,
        setIsParticipantsOpen,
        isSettingsOpen,
        setIsSettingsOpen,
        toastMessage,
        showToast,
        localVideoStream,
        localAudioStream,
        screenShareStream,
        availableAudioInputs,
        availableVideoInputs,
        availableAudioOutputs,
        refreshDevices,
        startCamera,
        stopCamera,
        startMicrophone,
        stopMicrophone,
        startScreenShare,
        stopScreenShare,
        muteStudent,
        requestStudentUnmute,
        turnOffStudentCamera,
        requestStudentCamera,
        blockStudentMic,
        blockStudentCamera,
        removeAndBlockStudent,
        turnOffAllStudentCameras,
        toggleStudentMicrophoneLock,
        toggleStudentCameraLock,
        toggleStudentChatLock,
        toggleStudentScreenShareLock,
        pendingMediaRequest,
        respondToMediaRequest,
        signalingClient,
        lastNetworkEvent,
        sendNetworkTestEvent,
        authStatus,
        authErrorMessage,
        liveSessionToken,
        remoteStreams,
        remoteScreenStreams,
        remoteAudioLevels,
        activeSpeakerId,
        streamRevision,
        isAuthoritativeTeacher,
        currentUserName,
        currentUserEmail,
        hasJoinedCall,
        joinCall,
        leaveCall,
        sessionEndedByHost,
        blockedByHost,
        isMyMicBlocked,
        isMyCameraBlocked,
        callJoinedAt,
        pinnedParticipantId,
        setPinnedParticipantId,
        chatMessages,
        unreadChatCount,
        sendChatMessage,
        markChatRead,
        activeReactionByPeer,
        sendReaction,
        isImmersive,
        isFullscreen,
        toggleFullscreen,
        requestFullscreen,
        exitFullscreen,
      }}
    >
      {children}
    </ClassroomContext.Provider>
  );
};

export const useClassroom = () => {
  const context = useContext(ClassroomContext);
  if (!context) {
    throw new Error('useClassroom must be used within ClassroomProvider');
  }
  return context;
};
