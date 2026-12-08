'use client';

import type {
  JoinAcceptedPayload,
  ParticipantJoinedPayload,
  ParticipantLeftPayload,
  ClassroomEventPayload,
  ChatMessage,
  LivePoll,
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
  ClassroomPermissions,
  CameraQualityPreset,
  PinnedTarget,
  MediaDeviceOption,
  StudentMediaRequest,
} from '@/types/classroom';
import { WebSocketClient } from '@/services/realtime/WebSocketClient';
import { useClassroomFullscreen } from '@/lib/classroom/useClassroomFullscreen';
import {
  applyPreferredVideoCodec,
  applyVideoSenderEncodingParams,
  buildTrackSignature,
  classifyPeerTracks,
  computeAdaptiveVideoParams,
  stopAndReleaseMediaStream,
  type PeerScreenMetadata,
} from './media-utils';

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
  updateAudioProcessing: (patch: { echoCancellation?: boolean; noiseSuppression?: boolean; autoGainControl?: boolean }) => void;
  setVideoQuality: (quality: CameraQualityPreset) => void;
  setMirrorSelfView: (mirror: boolean) => void;
  setPushToTalkEnabled: (enabled: boolean) => void;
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
  pinnedTarget: PinnedTarget | null;
  setPinnedTarget: (target: PinnedTarget | null) => void;

  // Live Chat, Q&A Upvotes, Live Polls & Reactions
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  sendChatMessage: (text: string, isQuestion?: boolean, isAnnouncement?: boolean) => void;
  upvoteQuestion: (messageId: string) => void;
  markChatRead: () => void;
  activePoll: LivePoll | null;
  startPoll: (question: string, options: string[]) => void;
  votePoll: (pollId: string, optionId: string) => void;
  closePoll: (pollId: string) => void;
  dismissPoll: () => void;
  activeReactionByPeer: Map<string, ParticipantReaction>;
  sendReaction: (type: ParticipantReaction['type'], label: string) => void;
  mediaStats: {
    rttMs: number | null;
    packetLossPct: number | null;
    bitrateKbps: number | null;
    quality: 'excellent' | 'fair' | 'poor' | 'idle';
  };
  autoDegradedVideo: boolean;
  isPushToTalkActive: boolean;
  transportInfo: {
    recommendedTopology: 'mesh' | 'sfu';
    sfuConfigured: boolean;
    provider: string;
    meshMaxPeers: number;
    isTurnConfigured: boolean;
  } | null;
  getAttendanceSnapshot: () => Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    joinedAt: number;
    lastSeenAt: number;
  }>;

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
  isDataSaverMode: boolean;
  toggleDataSaverMode: () => void;
  isSoundAlertsEnabled: boolean;
  toggleSoundAlerts: () => void;

  // Teacher AV Moderation & Permissions Controls
  muteStudent: (studentId: string) => void;
  requestStudentUnmute: (studentId: string) => void;
  turnOffStudentCamera: (studentId: string) => void;
  requestStudentCamera: (studentId: string) => void;
  stopStudentScreenShare: (studentId: string) => void;
  blockStudentMic: (studentId: string, blocked: boolean) => void;
  blockStudentCamera: (studentId: string, blocked: boolean) => void;
  removeAndBlockStudent: (studentId: string) => void;
  turnOffAllStudentCameras: () => void;
  toggleStudentMicrophoneLock: () => void;
  toggleStudentCameraLock: () => void;
  toggleStudentChatLock: () => void;
  toggleStudentScreenShareLock: () => void;
  toggleMultipleScreenSharesLock: () => void;
  toggleStudentWhiteboardLock: () => void;
  toggleIndependentModeLock: () => void;
  updateClassroomPermissions: (patch: Partial<ClassroomPermissions>) => void;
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

const CLASSROOM_MEDIA_PREFS_KEY = 'cortex_live_classroom_prefs_v1';

interface PersistedMediaPrefs {
  audioDeviceId?: string;
  videoDeviceId?: string;
  audioOutputDeviceId?: string;
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
  pushToTalkEnabled?: boolean;
  mirrorSelfView?: boolean;
  videoQuality?: CameraQualityPreset;
}

function loadPersistedMediaPrefs(): PersistedMediaPrefs {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(CLASSROOM_MEDIA_PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function savePersistedMediaPrefs(state: DeviceState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const prefs: PersistedMediaPrefs = {
      audioDeviceId: state.audioDeviceId,
      videoDeviceId: state.videoDeviceId,
      audioOutputDeviceId: state.audioOutputDeviceId,
      echoCancellation: state.echoCancellation,
      noiseSuppression: state.noiseSuppression,
      autoGainControl: state.autoGainControl,
      pushToTalkEnabled: state.pushToTalkEnabled,
      mirrorSelfView: state.mirrorSelfView,
      videoQuality: state.videoQuality,
    };
    window.localStorage.setItem(CLASSROOM_MEDIA_PREFS_KEY, JSON.stringify(prefs));
  } catch {}
}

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
    allowMultipleScreenShares: true,
    allowStudentWhiteboard: false,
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
  const [pinnedTarget, setPinnedTargetState] = useState<PinnedTarget | null>(null);
  const pinnedParticipantId = pinnedTarget?.participantId ?? null;
  const setPinnedTarget = useCallback((target: PinnedTarget | null) => {
    setPinnedTargetState(target);
  }, []);
  const setPinnedParticipantId = useCallback((id: string | null) => {
    setPinnedTargetState(id ? { participantId: id, media: 'auto' } : null);
  }, []);
  const stopScreenShareRef = useRef<() => void>(() => {});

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
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    pushToTalkEnabled: true,
    mirrorSelfView: true,
    videoQuality: 'hd',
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
  const currentUserEmailRef = useRef(currentUserEmail);
  currentUserEmailRef.current = currentUserEmail;
  const userRoleRef = useRef(userRole);
  userRoleRef.current = userRole;
  const participantsRef = useRef(participants);
  participantsRef.current = participants;
  const activeModuleRef = useRef(activeModule);
  activeModuleRef.current = activeModule;
  const sessionPermissionsRef = useRef(session.permissions);
  sessionPermissionsRef.current = session.permissions;
  const isUnmountedRef = useRef(false);
  const micRequestGenRef = useRef(0);
  const camRequestGenRef = useRef(0);
  const screenRequestGenRef = useRef(0);

  // Chat & Reactions
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activePoll, setActivePoll] = useState<LivePoll | null>(null);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [mediaStats, setMediaStats] = useState<{
    rttMs: number | null;
    packetLossPct: number | null;
    bitrateKbps: number | null;
    quality: 'excellent' | 'fair' | 'poor' | 'idle';
  }>({ rttMs: null, packetLossPct: null, bitrateKbps: null, quality: 'idle' });
  const prevBytesSampleRef = useRef<{ bytes: number; timestamp: number } | null>(null);
  const poorQualityStreakRef = useRef(0);
  const excellentQualityStreakRef = useRef(0);
  const [autoDegradedVideo, setAutoDegradedVideo] = useState(false);
  const autoDegradedVideoRef = useRef(false);
  const [isPushToTalkActive, setIsPushToTalkActive] = useState(false);
  const isPushToTalkActiveRef = useRef(false);
  const [transportInfo, setTransportInfo] = useState<{
    recommendedTopology: 'mesh' | 'sfu';
    sfuConfigured: boolean;
    provider: string;
    meshMaxPeers: number;
    isTurnConfigured: boolean;
  } | null>(null);
  const hasJoinedCallRef = useRef(hasJoinedCall);
  hasJoinedCallRef.current = hasJoinedCall;
  const attendanceLogRef = useRef<
    Map<string, { id: string; name: string; email: string; role: string; joinedAt: number; lastSeenAt: number }>
  >(new Map());

  useEffect(() => {
    const now = Date.now();
    participants.forEach((p) => {
      if (!p.id) return;
      const existing = attendanceLogRef.current.get(p.id);
      if (existing) {
        existing.name = p.name || existing.name;
        existing.email = p.email || existing.email;
        existing.role = p.role || existing.role;
        existing.lastSeenAt = now;
      } else {
        attendanceLogRef.current.set(p.id, {
          id: p.id,
          name: p.name || 'Participant',
          email: p.email || '',
          role: p.role || 'student',
          joinedAt: now,
          lastSeenAt: now,
        });
      }
    });
  }, [participants]);

  const getAttendanceSnapshot = useCallback(() => {
    const now = Date.now();
    return Array.from(attendanceLogRef.current.values()).map((entry) => ({
      ...entry,
      lastSeenAt: participantsRef.current.some((p) => p.id === entry.id) ? now : entry.lastSeenAt,
    }));
  }, []);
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
  const [isDataSaverMode, setIsDataSaverMode] = useState(false);
  const isDataSaverRef = useRef(false);
  const [isSoundAlertsEnabled, setIsSoundAlertsEnabled] = useState(true);
  const isSoundAlertsRef = useRef(true);

  const playNotificationChime = useCallback(() => {
    if (!isSoundAlertsRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 300);
    } catch {
      // Ignore Web Audio policy errors cleanly
    }
  }, []);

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
  const pendingNegotiationRef = useRef<Map<string, boolean>>(new Map());
  const iceCandidateQueueRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  // Per-peer senders by track kind/purpose
  const audioSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const cameraSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const screenVideoSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());
  const screenAudioSendersRef = useRef<Map<string, RTCRtpSender>>(new Map());

  // Remote incoming tracks stored reliably per peer & mapped cleanly to Camera/Audio vs Screen Share
  const peerTracksRef = useRef<Map<string, Map<string, PeerTrackEntry>>>(new Map());
  const peerScreenMetaRef = useRef<Map<string, PeerScreenMetadata>>(new Map());
  const knownScreenTrackIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const knownScreenStreamIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const regularStreamSigRef = useRef<Map<string, string>>(new Map());
  const screenStreamSigRef = useRef<Map<string, string>>(new Map());
  const remoteRegularStreamsRef = useRef<Map<string, MediaStream>>(new Map());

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
      const hadReg = regularStreamSigRef.current.has(peerId);
      const hadScreen = screenStreamSigRef.current.has(peerId);
      regularStreamSigRef.current.delete(peerId);
      screenStreamSigRef.current.delete(peerId);

      if (hadReg) {
        setRemoteStreams((prev) => {
          if (!prev.has(peerId)) return prev;
          const next = new Map(prev);
          next.delete(peerId);
          remoteRegularStreamsRef.current = next;
          return next;
        });
      }
      if (hadScreen) {
        setRemoteScreenStreams((prev) => {
          if (!prev.has(peerId)) return prev;
          const next = new Map(prev);
          next.delete(peerId);
          return next;
        });
      }
      if (hadReg || hadScreen) {
        setStreamRevision((n) => n + 1);
      }
      return;
    }

    let knownTrackIds = knownScreenTrackIdsRef.current.get(peerId);
    if (!knownTrackIds) {
      knownTrackIds = new Set<string>();
      knownScreenTrackIdsRef.current.set(peerId, knownTrackIds);
    }
    let knownStreamIds = knownScreenStreamIdsRef.current.get(peerId);
    if (!knownStreamIds) {
      knownStreamIds = new Set<string>();
      knownScreenStreamIdsRef.current.set(peerId, knownStreamIds);
    }

    let { regularTracks, screenTracks } = classifyPeerTracks(
      trackMap.values(),
      screenMeta,
      knownTrackIds,
      knownStreamIds
    );

    // Recovery when a late joiner received a null-replaced transceiver before re-sharing with camera off
    if (screenMeta?.isScreenSharing && screenTracks.length === 0) {
      const peer = participantsRef.current.find((p) => p.id === peerId);
      const regVideoTracks = regularTracks.filter((t) => t.kind === 'video' && t.readyState === 'live');
      if (peer?.isVideoOff && regVideoTracks.length > 0) {
        const recoveredScreen = regVideoTracks[regVideoTracks.length - 1];
        knownTrackIds.add(recoveredScreen.id);
        screenTracks = [...screenTracks, recoveredScreen];
        regularTracks = regularTracks.filter((t) => t.id !== recoveredScreen.id);
      }
    }

    const nextRegularSig = buildTrackSignature(regularTracks);
    const prevRegularSig = regularStreamSigRef.current.get(peerId) || '';
    const regularChanged = nextRegularSig !== prevRegularSig;

    const showScreen = Boolean(screenMeta?.isScreenSharing ?? true) && screenTracks.length > 0;
    const nextScreenSig = showScreen ? buildTrackSignature(screenTracks) : '';
    const prevScreenSig = screenStreamSigRef.current.get(peerId) || '';
    const screenChanged = nextScreenSig !== prevScreenSig;

    if (!regularChanged && !screenChanged) {
      return;
    }

    if (regularChanged) {
      if (nextRegularSig) {
        regularStreamSigRef.current.set(peerId, nextRegularSig);
      } else {
        regularStreamSigRef.current.delete(peerId);
      }
      setRemoteStreams((prev) => {
        const next = new Map(prev);
        if (regularTracks.length > 0) {
          if (isDataSaverRef.current) {
            regularTracks.forEach((t) => {
              if (t.kind === 'video') t.enabled = false;
            });
          }
          next.set(peerId, new MediaStream(regularTracks));
        } else {
          next.delete(peerId);
        }
        remoteRegularStreamsRef.current = next;
        return next;
      });
    }

    if (screenChanged) {
      if (nextScreenSig) {
        screenStreamSigRef.current.set(peerId, nextScreenSig);
      } else {
        screenStreamSigRef.current.delete(peerId);
      }
      setRemoteScreenStreams((prev) => {
        const next = new Map(prev);
        if (showScreen) {
          next.set(peerId, new MediaStream(screenTracks));
        } else {
          next.delete(peerId);
        }
        return next;
      });
    }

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
        signalingClientRef.current?.updateInitialMediaState(payload);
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
        signalingClientRef.current?.updateInitialMediaState({ currentModule: mod });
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
    const peerCount = Math.max(1, peerConnectionsRef.current.size);
    const isInstructor = userRoleRef.current === 'teacher';
    const currentSpeaker = activeSpeakerIdRef.current;
    const myId = currentUserIdRef.current;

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
      let camSender = cameraSendersRef.current.get(peerId);
      if (camSender) {
        camSender.replaceTrack(camTrack).catch(() => {});
      } else {
        try {
          camSender = pc.addTrack(camTrack, localVideoStreamRef.current);
          cameraSendersRef.current.set(peerId, camSender);
        } catch {}
      }
      applyPreferredVideoCodec(pc, camSender, false);
      applyVideoSenderEncodingParams(
        camSender,
        computeAdaptiveVideoParams({
          isScreenShare: false,
          peerCount,
          isInstructor,
          isActiveSpeakerOrSelf: currentSpeaker === myId || currentSpeaker === peerId,
          hasActiveSpeaker: currentSpeaker !== null,
        })
      );
    }

    const screenVideo = screenShareStreamRef.current?.getVideoTracks().find((t) => t.readyState === 'live');
    if (screenVideo && screenShareStreamRef.current) {
      let screenSender = screenVideoSendersRef.current.get(peerId);
      if (screenSender) {
        screenSender.replaceTrack(screenVideo).catch(() => {});
      } else {
        try {
          screenSender = pc.addTrack(screenVideo, screenShareStreamRef.current);
          screenVideoSendersRef.current.set(peerId, screenSender);
        } catch {}
      }
      applyPreferredVideoCodec(pc, screenSender, true);
      applyVideoSenderEncodingParams(
        screenSender,
        computeAdaptiveVideoParams({
          isScreenShare: true,
          peerCount,
          isInstructor,
          isActiveSpeakerOrSelf: true,
          hasActiveSpeaker: true,
        })
      );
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
    (peerId: string, initiateControlChannel: boolean = false, deferAttachLocalTracks: boolean = false) => {
      let pc = peerConnectionsRef.current.get(peerId);
      if (!pc || pc.signalingState === 'closed') {
        pc = new RTCPeerConnection({
          iceServers: iceServersRef.current,
          bundlePolicy: 'max-bundle',
          rtcpMuxPolicy: 'require',
          iceCandidatePoolSize: 4,
        });

        pc.onnegotiationneeded = async () => {
          if (pc!.signalingState === 'closed') return;
          if (pc!.signalingState !== 'stable' || makingOfferRef.current.get(peerId)) {
            pendingNegotiationRef.current.set(peerId, true);
            return;
          }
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

        const applySettledVideoEncodings = () => {
          const peerCount = Math.max(1, peerConnectionsRef.current.size);
          const isInstructor = userRoleRef.current === 'teacher';
          const currentSpeaker = activeSpeakerIdRef.current;
          const myId = currentUserIdRef.current;
          const camSender = cameraSendersRef.current.get(peerId);
          if (camSender) {
            applyVideoSenderEncodingParams(
              camSender,
              computeAdaptiveVideoParams({
                isScreenShare: false,
                peerCount,
                isInstructor,
                isActiveSpeakerOrSelf: currentSpeaker === myId || currentSpeaker === peerId,
                hasActiveSpeaker: currentSpeaker !== null,
              })
            );
          }
          const screenSender = screenVideoSendersRef.current.get(peerId);
          if (screenSender) {
            applyVideoSenderEncodingParams(
              screenSender,
              computeAdaptiveVideoParams({
                isScreenShare: true,
                peerCount,
                isInstructor,
                isActiveSpeakerOrSelf: true,
                hasActiveSpeaker: true,
              })
            );
          }
        };

        pc.onsignalingstatechange = () => {
          if (pc!.signalingState === 'stable') {
            applySettledVideoEncodings();
            if (pendingNegotiationRef.current.get(peerId)) {
              pendingNegotiationRef.current.delete(peerId);
              queueMicrotask(() => {
                if (pc && pc.signalingState === 'stable') {
                  pc.onnegotiationneeded?.(new Event('negotiationneeded'));
                }
              });
            }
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

          track.onended = () => {
            map.delete(track.id);
            rebuildPeerMediaMaps(peerId);
          };
          track.onmute = () => {
            rebuildPeerMediaMaps(peerId);
          };
          track.onunmute = () => {
            rebuildPeerMediaMaps(peerId);
          };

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
          if (pc!.iceConnectionState === 'connected' || pc!.iceConnectionState === 'completed') {
            applySettledVideoEncodings();
          } else if (pc!.iceConnectionState === 'failed') {
            try {
              (pc as any).restartIce?.();
            } catch {}
          }
        };

        pc.onconnectionstatechange = () => {
          if (pc!.connectionState === 'connected') {
            applySettledVideoEncodings();
          } else if (pc!.connectionState === 'failed') {
            try {
              (pc as any).restartIce?.();
            } catch {}
          }
        };

        peerConnectionsRef.current.set(peerId, pc);

        if (!deferAttachLocalTracks) {
          attachCurrentTracksToPeer(peerId, pc);
        }

        // Open a lightweight signaling DataChannel from the deterministic initiator so ICE/DTLS pre-warms even while muted
        if (initiateControlChannel && pc.getSenders().length === 0) {
          try {
            pc.createDataChannel('meet-sync');
          } catch {}
        }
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
        const shouldInitiateWarmup = myId.localeCompare(peerId) < 0;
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

  // Adaptive Video Bitrates for active speaker (never downscales screen share or small rooms)
  const updateAdaptiveVideoBitrates = useCallback((currentSpeakerId: string | null) => {
    const myId = currentUserIdRef.current;
    const peerCount = Math.max(1, peerConnectionsRef.current.size);
    const isInstructor = userRoleRef.current === 'teacher';
    const hasActiveSpeaker = currentSpeakerId !== null;

    peerConnectionsRef.current.forEach((_pc, peerId) => {
      const camSender = cameraSendersRef.current.get(peerId);
      if (camSender) {
        applyVideoSenderEncodingParams(
          camSender,
          computeAdaptiveVideoParams({
            isScreenShare: false,
            peerCount,
            isInstructor,
            isActiveSpeakerOrSelf: currentSpeakerId === myId || currentSpeakerId === peerId,
            hasActiveSpeaker,
          })
        );
      }
      const screenSender = screenVideoSendersRef.current.get(peerId);
      if (screenSender) {
        applyVideoSenderEncodingParams(
          screenSender,
          computeAdaptiveVideoParams({
            isScreenShare: true,
            peerCount,
            isInstructor,
            isActiveSpeakerOrSelf: true,
            hasActiveSpeaker: true,
          })
        );
      }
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
      const currentRemoteStreams = remoteRegularStreamsRef.current;

      const hasLocalLiveAudio = Boolean(
        !deviceStateRef.current.isMuted &&
          localAudioStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live')
      );
      const activeStreamIds = new Set<string>();
      if (hasLocalLiveAudio && localAudioStreamRef.current && myId) {
        activeStreamIds.add(`${myId}:${localAudioStreamRef.current.id}`);
      }
      currentRemoteStreams.forEach((stream, peerId) => {
        if (stream.getAudioTracks().some((t) => t.readyState === 'live')) {
          activeStreamIds.add(`${peerId}:${stream.id}`);
        }
      });

      // Prune stale analyser nodes when streams/peers stop
      audioAnalysersRef.current.forEach((entry, key) => {
        if (!activeStreamIds.has(`${key}:${entry.streamId}`)) {
          try {
            entry.source.disconnect();
            entry.analyser.disconnect();
          } catch {}
          audioAnalysersRef.current.delete(key);
        }
      });

      if (activeStreamIds.size === 0) {
        if (deviceStateRef.current.audioLevel !== 0) {
          setDeviceState((prev) => (prev.audioLevel === 0 ? prev : { ...prev, audioLevel: 0 }));
        }
        if (audioContextRef.current && audioContextRef.current.state === 'running') {
          audioContextRef.current.suspend().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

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

      if (hasLocalLiveAudio && localAudioStreamRef.current && myId) {
        const stream = localAudioStreamRef.current;
        let entry = audioAnalysersRef.current.get(myId);
        if (!entry || entry.streamId !== stream.id) {
          try {
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            analyser.smoothingTimeConstant = 0.4;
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
          if (Math.abs(deviceStateRef.current.audioLevel - normalized) >= 4 || (normalized === 0 && deviceStateRef.current.audioLevel !== 0)) {
            setDeviceState((prev) => (prev.audioLevel === normalized ? prev : { ...prev, audioLevel: normalized }));
          }
          if (normalized > 15 && normalized > maxLevel) {
            maxLevel = normalized;
            loudestSpeakerId = myId;
          }
        }
      } else if (deviceStateRef.current.audioLevel !== 0) {
        setDeviceState((prev) => (prev.audioLevel === 0 ? prev : { ...prev, audioLevel: 0 }));
      }

      currentRemoteStreams.forEach((stream, peerId) => {
        const participant = participantsRef.current.find((p) => p.id === peerId);
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0 && audioTracks[0].readyState === 'live' && !participant?.isMuted) {
          let entry = audioAnalysersRef.current.get(peerId);
          if (!entry || entry.streamId !== stream.id) {
            try {
              const source = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              analyser.smoothingTimeConstant = 0.4;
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
  }, [updateAdaptiveVideoBitrates]);

  // Periodic WebRTC getStats() Connection Quality Telemetry
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setInterval(async () => {
      if (peerConnectionsRef.current.size === 0) {
        poorQualityStreakRef.current = 0;
        excellentQualityStreakRef.current = 0;
        setMediaStats((prev) => (prev.quality === 'idle' ? prev : { rttMs: null, packetLossPct: null, bitrateKbps: null, quality: 'idle' }));
        prevBytesSampleRef.current = null;
        return;
      }
      let bestRtt: number | null = null;
      let totalLost = 0;
      let totalRecv = 0;
      let totalBytesSent = 0;
      let sampleTs = Date.now();

      for (const pc of peerConnectionsRef.current.values()) {
        if (pc.connectionState === 'closed' || typeof pc.getStats !== 'function') continue;
        try {
          const stats = await pc.getStats();
          stats.forEach((report: any) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded' && typeof report.currentRoundTripTime === 'number') {
              const rtt = Math.round(report.currentRoundTripTime * 1000);
              if (bestRtt === null || rtt > bestRtt) bestRtt = rtt;
            }
            if (report.type === 'outbound-rtp' && typeof report.bytesSent === 'number') {
              totalBytesSent += report.bytesSent;
              if (typeof report.timestamp === 'number') sampleTs = report.timestamp;
            }
            if (report.type === 'inbound-rtp') {
              if (typeof report.packetsLost === 'number') totalLost += Math.max(0, report.packetsLost);
              if (typeof report.packetsReceived === 'number') totalRecv += Math.max(0, report.packetsReceived);
            }
          });
        } catch {}
      }

      let bitrateKbps: number | null = null;
      if (prevBytesSampleRef.current && totalBytesSent >= prevBytesSampleRef.current.bytes) {
        const dtSec = Math.max(0.5, (sampleTs - prevBytesSampleRef.current.timestamp) / 1000);
        bitrateKbps = Math.round(((totalBytesSent - prevBytesSampleRef.current.bytes) * 8) / (dtSec * 1000));
      }
      prevBytesSampleRef.current = { bytes: totalBytesSent, timestamp: sampleTs };

      const packetLossPct = totalRecv > 0 ? Number(((totalLost / (totalRecv + totalLost)) * 100).toFixed(1)) : 0;
      const quality: 'excellent' | 'fair' | 'poor' =
        (bestRtt !== null && bestRtt > 350) || packetLossPct > 5
          ? 'poor'
          : (bestRtt !== null && bestRtt > 150) || packetLossPct > 1.5
          ? 'fair'
          : 'excellent';

      setMediaStats({ rttMs: bestRtt, packetLossPct, bitrateKbps, quality });

      // Sustained poor network auto-degrade to preserve clear classroom audio
      if (quality === 'poor') {
        excellentQualityStreakRef.current = 0;
        poorQualityStreakRef.current += 1;
        if (poorQualityStreakRef.current >= 2 && !isDataSaverRef.current) {
          isDataSaverRef.current = true;
          autoDegradedVideoRef.current = true;
          setIsDataSaverMode(true);
          setAutoDegradedVideo(true);
          remoteRegularStreamsRef.current.forEach((stream) => {
            stream.getVideoTracks().forEach((track) => {
              track.enabled = false;
            });
          });
          setDeviceState((prev) => ({
            ...prev,
            screenShareError: prev.screenShareError,
          }));
        }
      } else if (quality === 'excellent') {
        poorQualityStreakRef.current = 0;
        if (autoDegradedVideoRef.current) {
          excellentQualityStreakRef.current += 1;
          if (excellentQualityStreakRef.current >= 2) {
            autoDegradedVideoRef.current = false;
            isDataSaverRef.current = false;
            setAutoDegradedVideo(false);
            setIsDataSaverMode(false);
            remoteRegularStreamsRef.current.forEach((stream) => {
              stream.getVideoTracks().forEach((track) => {
                track.enabled = true;
              });
            });
            excellentQualityStreakRef.current = 0;
          }
        }
      } else {
        poorQualityStreakRef.current = 0;
        excellentQualityStreakRef.current = 0;
      }
    }, 4000);
    return () => clearInterval(timer);
  }, []);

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
        if (data.transport || typeof data.isTurnConfigured === 'boolean') {
          setTransportInfo({
            recommendedTopology: data.transport?.recommendedTopology === 'sfu' ? 'sfu' : 'mesh',
            sfuConfigured: Boolean(data.transport?.sfuConfigured),
            provider: String(data.transport?.provider || 'none'),
            meshMaxPeers: Number(data.transport?.meshMaxPeers || 6),
            isTurnConfigured: Boolean(data.isTurnConfigured),
          });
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

  // Audio Analyser wake helper (local & remote RMS levels are measured in the shared 100ms audio loop)
  const setupAudioAnalyser = useCallback((_stream: MediaStream) => {
    try {
      const AudioCtx =
        typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
      if (!AudioCtx) return;

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new AudioCtx();
      }
      if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }
    } catch {}
  }, []);

  // Camera Controls
  const stopCamera = useCallback(() => {
    camRequestGenRef.current += 1;
    cameraSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });

    if (localVideoStreamRef.current) {
      const stream = localVideoStreamRef.current;
      localVideoStreamRef.current = null;
      stopAndReleaseMediaStream(stream);
    }
    setLocalVideoStream(null);
    setDeviceState((prev) => ({ ...prev, isVideoOff: true, isCameraLoading: false }));
    broadcastMediaPresence({ isVideoOff: true });
  }, [broadcastMediaPresence]);

  const startCamera = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && (!sessionPermissionsRef.current.allowStudentCamera || isMyCameraBlockedRef.current)) {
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

    const reqId = ++camRequestGenRef.current;
    setDeviceState((prev) => ({ ...prev, isCameraLoading: true, cameraError: null }));

    try {
      if (localVideoStreamRef.current) {
        stopAndReleaseMediaStream(localVideoStreamRef.current);
        localVideoStreamRef.current = null;
        setLocalVideoStream(null);
      }

      const devId = deviceStateRef.current.videoDeviceId;
      const quality = deviceStateRef.current.videoQuality ?? 'hd';
      const qualityProfile =
        quality === 'low'
          ? { width: { ideal: 640, max: 854 }, height: { ideal: 360, max: 480 }, frameRate: { ideal: 15, max: 24 } }
          : quality === 'sd'
          ? { width: { ideal: 1280, max: 1920 }, height: { ideal: 720, max: 1080 }, frameRate: { ideal: 24, max: 30 } }
          : { width: { ideal: 1920, min: 640 }, height: { ideal: 1080, min: 360 }, frameRate: { ideal: 30, max: 60 } };

      const constraints: MediaStreamConstraints = {
        video:
          devId && devId !== 'default'
            ? {
                deviceId: { exact: devId },
                ...qualityProfile,
              }
            : qualityProfile,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (isUnmountedRef.current || camRequestGenRef.current !== reqId) {
        stopAndReleaseMediaStream(stream);
        return false;
      }

      localVideoStreamRef.current = stream;
      setLocalVideoStream(stream);

      const newVideoTrack = stream.getVideoTracks()[0];
      if (newVideoTrack) {
        if ('contentHint' in newVideoTrack) {
          try {
            newVideoTrack.contentHint = 'motion';
          } catch {}
        }
        newVideoTrack.onended = () => {
          if (localVideoStreamRef.current === stream) {
            if (!isUnmountedRef.current && deviceStateRef.current.videoDeviceId !== 'default') {
              setDeviceState((prev) => ({ ...prev, videoDeviceId: 'default' }));
              deviceStateRef.current = { ...deviceStateRef.current, videoDeviceId: 'default' };
              showToast('Camera disconnected — switching to default camera');
              void startCamera();
            } else {
              stopCamera();
            }
          }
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
      if (isUnmountedRef.current || camRequestGenRef.current !== reqId) {
        return false;
      }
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
  }, [showToast, refreshDevices, stopCamera, syncAllConnectedPeersMedia, broadcastMediaPresence]);

  const toggleCamera = useCallback(() => {
    if (deviceStateRef.current.isVideoOff && !deviceStateRef.current.isCameraLoading) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [startCamera, stopCamera]);

  // Microphone Controls
  const stopMicrophone = useCallback(() => {
    micRequestGenRef.current += 1;

    // Update mutable ref synchronously so 100ms RMS loop, rapid toggles, or in-flight getUserMedia abort immediately
    deviceStateRef.current = {
      ...deviceStateRef.current,
      isMuted: true,
      isMicrophoneLoading: false,
      audioLevel: 0,
    };

    const screenAudioSet = new Set(screenAudioSendersRef.current.values());
    audioSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });
    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.getSenders().forEach((sender) => {
          if (sender.track?.kind === 'audio' && !screenAudioSet.has(sender)) {
            sender.replaceTrack(null).catch(() => {});
          }
        });
      } catch {}
    });

    if (analyserLoopIdRef.current) {
      cancelAnimationFrame(analyserLoopIdRef.current);
      analyserLoopIdRef.current = null;
    }
    analyserRef.current = null;

    const prevStream = localAudioStreamRef.current;
    const prevStreamId = prevStream?.id;
    const myId = currentUserIdRef.current;

    audioAnalysersRef.current.forEach((entry, key) => {
      if ((myId && key === myId) || (prevStreamId && entry.streamId === prevStreamId)) {
        try {
          entry.source.disconnect();
          entry.analyser.disconnect();
        } catch {}
        audioAnalysersRef.current.delete(key);
      }
    });

    if (prevStream) {
      localAudioStreamRef.current = null;
      stopAndReleaseMediaStream(prevStream);
    }

    // Suspend AudioContext immediately if no remote unmuted live audio streams remain active
    const hasRemoteLiveAudio = Array.from(remoteRegularStreamsRef.current.values()).some((s) =>
      s.getAudioTracks().some((t) => t.readyState === 'live')
    );
    if (!hasRemoteLiveAudio && audioContextRef.current && audioContextRef.current.state === 'running') {
      audioContextRef.current.suspend().catch(() => {});
    }

    setLocalAudioStream(null);
    setDeviceState((prev) => ({ ...prev, isMuted: true, isMicrophoneLoading: false, audioLevel: 0 }));
    broadcastMediaPresence({ isMuted: true });
  }, [broadcastMediaPresence]);

  const startMicrophone = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && (!sessionPermissionsRef.current.allowStudentMicrophone || isMyMicBlockedRef.current)) {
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

    const reqId = ++micRequestGenRef.current;
    deviceStateRef.current = { ...deviceStateRef.current, isMicrophoneLoading: true, microphoneError: null };
    setDeviceState((prev) => ({ ...prev, isMicrophoneLoading: true, microphoneError: null }));

    try {
      if (localAudioStreamRef.current) {
        stopAndReleaseMediaStream(localAudioStreamRef.current);
        localAudioStreamRef.current = null;
        setLocalAudioStream(null);
      }

      const devId = deviceStateRef.current.audioDeviceId;
      const echoCancellation = deviceStateRef.current.echoCancellation ?? true;
      const noiseSuppression = deviceStateRef.current.noiseSuppression ?? true;
      const autoGainControl = deviceStateRef.current.autoGainControl ?? true;
      const constraints: MediaStreamConstraints = {
        audio:
          devId && devId !== 'default'
            ? {
                deviceId: { exact: devId },
                echoCancellation,
                noiseSuppression,
                autoGainControl,
              }
            : { echoCancellation, noiseSuppression, autoGainControl },
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (isUnmountedRef.current || micRequestGenRef.current !== reqId) {
        stopAndReleaseMediaStream(stream);
        return false;
      }

      localAudioStreamRef.current = stream;
      setLocalAudioStream(stream);
      setupAudioAnalyser(stream);

      const newAudioTrack = stream.getAudioTracks()[0];
      if (newAudioTrack) {
        newAudioTrack.onended = () => {
          if (localAudioStreamRef.current === stream) {
            if (!isUnmountedRef.current && deviceStateRef.current.audioDeviceId !== 'default') {
              setDeviceState((prev) => ({ ...prev, audioDeviceId: 'default' }));
              deviceStateRef.current = { ...deviceStateRef.current, audioDeviceId: 'default' };
              showToast('Microphone disconnected — switching to default mic');
              void startMicrophone();
            } else {
              stopMicrophone();
            }
          }
        };
      }

      deviceStateRef.current = {
        ...deviceStateRef.current,
        isMuted: false,
        isMicrophoneLoading: false,
        microphoneError: null,
      };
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
      if (isUnmountedRef.current || micRequestGenRef.current !== reqId) {
        return false;
      }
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
  }, [showToast, refreshDevices, setupAudioAnalyser, stopMicrophone, syncAllConnectedPeersMedia, broadcastMediaPresence]);

  const toggleMicrophone = useCallback(() => {
    if (deviceStateRef.current.isMuted && !deviceStateRef.current.isMicrophoneLoading) {
      if (userRoleRef.current === 'student' && (!sessionPermissionsRef.current.allowStudentMicrophone || isMyMicBlockedRef.current)) {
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
      // Stop and release the hardware audio track so mic capture is completely off while muted
      stopMicrophone();
    }
  }, [startMicrophone, stopMicrophone, syncAllConnectedPeersMedia, broadcastMediaPresence, showToast]);

  // Screen Sharing (Real WebRTC track transmission + Screen Share signal metadata)
  const stopScreenShare = useCallback(() => {
    screenRequestGenRef.current += 1;
    const oldStreamId = screenShareStreamRef.current?.id;
    const oldTrackId = screenShareStreamRef.current?.getVideoTracks()[0]?.id;

    // Replace with null rather than removing the transceiver so re-sharing reuses the m-line without renegotiation gaps
    screenVideoSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });
    screenAudioSendersRef.current.forEach((sender) => {
      sender.replaceTrack(null).catch(() => {});
    });

    if (screenShareStreamRef.current) {
      const stream = screenShareStreamRef.current;
      screenShareStreamRef.current = null;
      stopAndReleaseMediaStream(stream);
    }
    setScreenShareStream(null);
    setDeviceState((prev) => ({ ...prev, isScreenSharing: false, isScreenSharingLoading: false }));

    const screenPayload = {
      participantId: currentUserIdRef.current,
      isScreenSharing: false,
      streamId: oldStreamId,
      trackId: oldTrackId,
    };
    setParticipants((prev) =>
      prev.map((p) => (p.id === currentUserIdRef.current ? { ...p, isScreenSharing: false } : p))
    );
    try {
      signalingClientRef.current?.updateInitialMediaState({ isScreenSharing: false });
      signalingClientRef.current?.emitClassroomEvent('SCREEN_SHARE_CHANGED', screenPayload);
    } catch {}
    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'SCREEN_SHARE_CHANGED', payload: screenPayload });
      ch.close();
    } catch {}
    showToast('Screen sharing stopped');
  }, [showToast]);
  stopScreenShareRef.current = stopScreenShare;

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    if (userRoleRef.current === 'student' && !sessionPermissionsRef.current.allowStudentScreenShare) {
      showToast('Screen sharing is currently restricted by the instructor');
      return false;
    }
    if (
      userRoleRef.current === 'student' &&
      sessionPermissionsRef.current.allowMultipleScreenShares === false &&
      participantsRef.current.some((p) => p.id !== currentUserIdRef.current && p.isScreenSharing)
    ) {
      showToast('Another participant is currently presenting (single-presenter mode)');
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

    const reqId = ++screenRequestGenRef.current;
    setDeviceState((prev) => ({ ...prev, isScreenSharingLoading: true, screenShareError: null }));

    try {
      if (screenShareStreamRef.current) {
        stopAndReleaseMediaStream(screenShareStreamRef.current);
        screenShareStreamRef.current = null;
        setScreenShareStream(null);
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 2560, max: 3840 },
          height: { ideal: 1440, max: 2160 },
          frameRate: { ideal: 30, max: 60 },
        },
        audio: true,
      });
      if (isUnmountedRef.current || screenRequestGenRef.current !== reqId) {
        stopAndReleaseMediaStream(stream);
        return false;
      }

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
          if (screenShareStreamRef.current === stream) {
            stopScreenShare();
          }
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
        signalingClientRef.current?.updateInitialMediaState({ isScreenSharing: true });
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
      if (isUnmountedRef.current || screenRequestGenRef.current !== reqId) {
        return false;
      }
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
  }, [showToast, stopScreenShare, syncAllConnectedPeersMedia]);

  const toggleScreenShare = useCallback(() => {
    if (deviceStateRef.current.isScreenSharing && !deviceStateRef.current.isScreenSharingLoading) {
      stopScreenShare();
    } else if (!deviceStateRef.current.isScreenSharingLoading) {
      startScreenShare();
    } else {
      stopScreenShare();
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
      signalingClientRef.current?.updateInitialMediaState({ isHandRaised: next });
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
      if (participantId === currentUserIdRef.current) {
        signalingClientRef.current?.updateInitialMediaState({ isHandRaised: false });
      }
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
      signalingClientRef.current?.updateInitialMediaState({ isHandRaised: false });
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
      if (userRoleRef.current === 'student' && !sessionPermissionsRef.current.allowStudentChat) {
        showToast('Chat is currently disabled by the instructor');
        return;
      }

      const finalText =
        isQuestion && !/^\[(Q|QUESTION)\]\s*/i.test(trimmed) ? `[Q] ${trimmed}` : trimmed;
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

  const toggleQuestionUpvoteLocally = useCallback((messageId: string, voterId: string) => {
    setChatMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const current = Array.isArray(m.upvoterIds) ? m.upvoterIds : [];
        const exists = current.includes(voterId);
        return {
          ...m,
          upvoterIds: exists ? current.filter((id) => id !== voterId) : [...current, voterId],
        };
      })
    );
  }, []);

  const upvoteQuestion = useCallback(
    (messageId: string) => {
      if (userRoleRef.current === 'student' && sessionPermissionsRef.current.allowStudentChat === false) {
        showToast('Q&A interactions are disabled while chat is turned off');
        return;
      }
      const voterId = currentUserIdRef.current;
      if (!voterId) {
        showToast('Joining classroom... try upvoting again in a moment');
        return;
      }
      toggleQuestionUpvoteLocally(messageId, voterId);
      try {
        signalingClientRef.current?.emitClassroomEvent('CHAT_UPVOTE', { messageId, voterId });
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'CHAT_UPVOTE', payload: { messageId, voterId } });
        ch.close();
      } catch {}
    },
    [showToast, toggleQuestionUpvoteLocally]
  );

  const applyPollVoteLocally = useCallback((pollId: string, optionId: string, voterId: string) => {
    setActivePoll((prev) => {
      if (!prev || prev.id !== pollId || !prev.isOpen) return prev;
      return {
        ...prev,
        options: prev.options.map((opt) => {
          const withoutVoter = opt.voterIds.filter((id) => id !== voterId);
          return opt.id === optionId ? { ...opt, voterIds: [...withoutVoter, voterId] } : { ...opt, voterIds: withoutVoter };
        }),
      };
    });
  }, []);

  const startPoll = useCallback(
    (question: string, optionLabels: string[]) => {
      if (userRoleRef.current !== 'teacher') return;
      const cleanOpts = optionLabels.map((o) => o.trim()).filter(Boolean).slice(0, 6);
      if (!question.trim() || cleanOpts.length < 2) return;
      const poll: LivePoll = {
        id: `poll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        question: question.trim(),
        options: cleanOpts.map((label, idx) => ({ id: `opt_${idx + 1}`, label, voterIds: [] })),
        createdBy: currentUserNameRef.current || 'Instructor',
        createdAt: Date.now(),
        isOpen: true,
      };
      setActivePoll(poll);
      try {
        signalingClientRef.current?.emitClassroomEvent('LIVE_POLL_STARTED', poll);
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'LIVE_POLL_STARTED', payload: poll });
        ch.close();
      } catch {}
      showToast('Live concept poll launched');
    },
    [showToast]
  );

  const votePoll = useCallback(
    (pollId: string, optionId: string) => {
      const voterId = currentUserIdRef.current;
      if (!voterId) {
        showToast('Joining classroom... please wait a moment before voting');
        return;
      }
      const alreadyVotedSame = activePoll?.id === pollId &&
        activePoll.options.some((opt) => opt.id === optionId && opt.voterIds.includes(voterId));
      if (alreadyVotedSame) return;

      applyPollVoteLocally(pollId, optionId, voterId);
      try {
        signalingClientRef.current?.emitClassroomEvent('LIVE_POLL_VOTE', { pollId, optionId, voterId });
      } catch {}
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'LIVE_POLL_VOTE', payload: { pollId, optionId, voterId } });
        ch.close();
      } catch {}
    },
    [activePoll, applyPollVoteLocally, showToast]
  );

  const closePoll = useCallback((pollId: string) => {
    if (userRoleRef.current !== 'teacher') return;
    setActivePoll((prev) => (prev && prev.id === pollId ? { ...prev, isOpen: false } : prev));
    try {
      signalingClientRef.current?.emitClassroomEvent('LIVE_POLL_CLOSED', { pollId }, true);
    } catch {}
    try {
      const ch = new BroadcastChannel('cortex_classroom_control');
      ch.postMessage({ type: 'LIVE_POLL_CLOSED', payload: { pollId } });
      ch.close();
    } catch {}
  }, []);

  const dismissPoll = useCallback(() => {
    setActivePoll(null);
  }, []);

  // Moderation actions
  const muteAllStudents = useCallback(() => {
    setParticipants((prev) =>
      prev.map((p) =>
        p.role === 'student' ? { ...p, isMuted: true, unmuteRequestStatus: 'idle' } : p
      )
    );

    if (userRoleRef.current === 'student') {
      stopMicrophone();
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
  }, [stopMicrophone, showToast]);

  const turnOffAllStudentCameras = useCallback(() => {
    setParticipants((prev) =>
      prev.map((p) =>
        p.role === 'student' ? { ...p, isVideoOff: true, cameraRequestStatus: 'idle' } : p
      )
    );

    if (userRoleRef.current === 'student') {
      stopCamera();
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
  }, [stopCamera, showToast]);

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

  const stopStudentScreenShare = useCallback(
    (studentId: string) => {
      const target = participantsRef.current.find((p) => p.id === studentId);
      setParticipants((prev) =>
        prev.map((p) => (p.id === studentId ? { ...p, isScreenSharing: false } : p))
      );
      const existingMeta = peerScreenMetaRef.current.get(studentId);
      peerScreenMetaRef.current.set(studentId, {
        isScreenSharing: false,
        streamId: existingMeta?.streamId,
        trackId: existingMeta?.trackId,
      });
      rebuildPeerMediaMaps(studentId);
      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'TEACHER_STOP_SCREEN_SHARE', payload: { targetStudentId: studentId } });
        ch.close();
      } catch {}
      try {
        signalingClientRef.current?.emitClassroomEvent(
          'TEACHER_STOP_SCREEN_SHARE',
          { targetStudentId: studentId },
          true
        );
      } catch {}
      showToast(`Stopped ${target?.name || 'participant'}'s screen share`);
    },
    [rebuildPeerMediaMaps, showToast]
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

  const updateClassroomPermissions = useCallback(
    (patch: Partial<ClassroomPermissions>, toastMessage?: string) => {
      const prevPerms = sessionPermissionsRef.current;
      const nextPerms: ClassroomPermissions = { ...prevPerms, ...patch };
      sessionPermissionsRef.current = nextPerms;
      setSession((prev) => ({ ...prev, permissions: nextPerms }));

      if (patch.allowStudentMicrophone === false && prevPerms.allowStudentMicrophone !== false) {
        muteAllStudents();
      }
      if (patch.allowStudentCamera === false && prevPerms.allowStudentCamera !== false) {
        turnOffAllStudentCameras();
      }
      if (patch.allowStudentScreenShare === false && prevPerms.allowStudentScreenShare !== false) {
        const sharingStudents = participantsRef.current.filter(
          (p) => p.id !== currentUserIdRef.current && p.role === 'student' && p.isScreenSharing
        );
        sharingStudents.forEach((student) => {
          stopStudentScreenShare(student.id);
        });
      }
      if (toastMessage) {
        showToast(toastMessage);
      }

      try {
        const ch = new BroadcastChannel('cortex_classroom_control');
        ch.postMessage({ type: 'PERMISSIONS_UPDATED', payload: patch });
        ch.close();
      } catch {}

      try {
        signalingClientRef.current?.emitClassroomEvent('PERMISSIONS_UPDATED', patch, true);
      } catch {}
    },
    [muteAllStudents, showToast, stopStudentScreenShare, turnOffAllStudentCameras]
  );

  const updatePermissionFlag = useCallback(
    (patch: Partial<ClassroomSession['permissions']>, labelOn: string, labelOff: string, key: keyof ClassroomSession['permissions']) => {
      const currentVal = Boolean(sessionPermissionsRef.current[key]);
      const nextVal = patch[key] !== undefined ? Boolean(patch[key]) : !currentVal;
      updateClassroomPermissions({ [key]: nextVal }, nextVal ? labelOn : labelOff);
    },
    [updateClassroomPermissions]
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

  const toggleMultipleScreenSharesLock = useCallback(() => {
    const nextVal = !(sessionPermissionsRef.current.allowMultipleScreenShares ?? true);
    updateClassroomPermissions(
      { allowMultipleScreenShares: nextVal },
      nextVal ? 'Multiple simultaneous screen shares enabled' : 'Single-presenter screen mode enabled'
    );
  }, [updateClassroomPermissions]);

  const toggleStudentWhiteboardLock = useCallback(() => {
    const nextVal = !(sessionPermissionsRef.current.allowStudentWhiteboard ?? false);
    updateClassroomPermissions(
      { allowStudentWhiteboard: nextVal },
      nextVal ? 'Collaborative student whiteboard enabled' : 'Student whiteboard editing disabled'
    );
  }, [updateClassroomPermissions]);

  const toggleIndependentModeLock = useCallback(() => {
    const nextVal = !Boolean(sessionPermissionsRef.current.allowIndependentMode);
    updateClassroomPermissions(
      { allowIndependentMode: nextVal },
      nextVal ? 'Students can browse surfaces independently' : 'Students locked to follow instructor view'
    );
  }, [updateClassroomPermissions]);

  const setAudioDevice = useCallback(
    (audioDeviceId: string) => {
      const next = { ...deviceStateRef.current, audioDeviceId };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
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
      const next = { ...deviceStateRef.current, videoDeviceId };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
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
      const next = { ...deviceStateRef.current, audioOutputDeviceId };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
      setDeviceState((prev) => ({ ...prev, audioOutputDeviceId }));
      showToast('Speaker output device updated');
    },
    [showToast]
  );

  const updateAudioProcessing = useCallback(
    (patch: { echoCancellation?: boolean; noiseSuppression?: boolean; autoGainControl?: boolean }) => {
      const nextState = {
        ...deviceStateRef.current,
        echoCancellation: patch.echoCancellation ?? deviceStateRef.current.echoCancellation ?? true,
        noiseSuppression: patch.noiseSuppression ?? deviceStateRef.current.noiseSuppression ?? true,
        autoGainControl: patch.autoGainControl ?? deviceStateRef.current.autoGainControl ?? true,
      };
      deviceStateRef.current = nextState;
      savePersistedMediaPrefs(nextState);
      setDeviceState((prev) => ({
        ...prev,
        echoCancellation: nextState.echoCancellation,
        noiseSuppression: nextState.noiseSuppression,
        autoGainControl: nextState.autoGainControl,
      }));
      const activeAudioTrack = localAudioStreamRef.current?.getAudioTracks().find((t) => t.readyState === 'live');
      if (activeAudioTrack && typeof activeAudioTrack.applyConstraints === 'function') {
        activeAudioTrack
          .applyConstraints({
            echoCancellation: nextState.echoCancellation,
            noiseSuppression: nextState.noiseSuppression,
            autoGainControl: nextState.autoGainControl,
          })
          .catch(() => {
            // Reacquire stream cleanly if browser disallows live constraint toggling
            if (!deviceStateRef.current.isMuted) {
              startMicrophone();
            }
          });
      }
    },
    [startMicrophone]
  );

  const setVideoQuality = useCallback(
    (videoQuality: CameraQualityPreset) => {
      const next = { ...deviceStateRef.current, videoQuality };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
      setDeviceState((prev) => ({ ...prev, videoQuality }));
      const label = videoQuality === 'hd' ? '1080p HD' : videoQuality === 'sd' ? '720p Standard' : '360p Saver';
      showToast(`Camera quality set to ${label}`);
      if (localVideoStreamRef.current) {
        startCamera();
      }
    },
    [showToast, startCamera]
  );

  const setMirrorSelfView = useCallback(
    (mirrorSelfView: boolean) => {
      const next = { ...deviceStateRef.current, mirrorSelfView };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
      setDeviceState((prev) => ({ ...prev, mirrorSelfView }));
      showToast(mirrorSelfView ? 'Self-view mirroring enabled' : 'Self-view mirroring disabled');
    },
    [showToast]
  );

  const setPushToTalkEnabled = useCallback(
    (pushToTalkEnabled: boolean) => {
      const next = { ...deviceStateRef.current, pushToTalkEnabled };
      deviceStateRef.current = next;
      savePersistedMediaPrefs(next);
      setDeviceState((prev) => ({ ...prev, pushToTalkEnabled }));
      showToast(pushToTalkEnabled ? 'Spacebar Push-to-Talk enabled' : 'Spacebar Push-to-Talk disabled');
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
      micRequestGenRef.current += 1;
      camRequestGenRef.current += 1;
      screenRequestGenRef.current += 1;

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
        stopAndReleaseMediaStream(screenShareStreamRef.current);
        screenShareStreamRef.current = null;
        setScreenShareStream(null);
      }
      if (localVideoStreamRef.current) {
        stopAndReleaseMediaStream(localVideoStreamRef.current);
        localVideoStreamRef.current = null;
        setLocalVideoStream(null);
      }
      if (localAudioStreamRef.current) {
        stopAndReleaseMediaStream(localAudioStreamRef.current);
        localAudioStreamRef.current = null;
        setLocalAudioStream(null);
      }

      audioAnalysersRef.current.forEach((entry) => {
        try {
          entry.source.disconnect();
          entry.analyser.disconnect();
        } catch {}
      });
      audioAnalysersRef.current.clear();

      peerConnectionsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {}
      });
      peerConnectionsRef.current.clear();
      audioSendersRef.current.clear();
      cameraSendersRef.current.clear();
      screenVideoSendersRef.current.clear();
      screenAudioSendersRef.current.clear();
      peerTracksRef.current.clear();
      peerScreenMetaRef.current.clear();
      knownScreenTrackIdsRef.current.clear();
      knownScreenStreamIdsRef.current.clear();
      regularStreamSigRef.current.clear();
      screenStreamSigRef.current.clear();
      makingOfferRef.current.clear();
      ignoreOfferRef.current.clear();
      pendingNegotiationRef.current.clear();
      iceCandidateQueueRef.current.clear();
      remoteRegularStreamsRef.current = new Map();
      setRemoteStreams(new Map());
      setRemoteScreenStreams(new Map());
      setDeviceState((prev) => ({
        ...prev,
        isMuted: true,
        isVideoOff: true,
        isScreenSharing: false,
        audioLevel: 0,
        isCameraLoading: false,
        isMicrophoneLoading: false,
        isScreenSharingLoading: false,
      }));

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
        const existingMeta = peerScreenMetaRef.current.get(pid);
        if (data.trackId) {
          let s = knownScreenTrackIdsRef.current.get(pid);
          if (!s) {
            s = new Set<string>();
            knownScreenTrackIdsRef.current.set(pid, s);
          }
          s.add(data.trackId);
        }
        if (data.streamId) {
          let s = knownScreenStreamIdsRef.current.get(pid);
          if (!s) {
            s = new Set<string>();
            knownScreenStreamIdsRef.current.set(pid, s);
          }
          s.add(data.streamId);
        }
        if (sharing) {
          peerScreenMetaRef.current.set(pid, {
            isScreenSharing: true,
            streamId: data.streamId || existingMeta?.streamId,
            trackId: data.trackId || existingMeta?.trackId,
          });
        } else {
          peerScreenMetaRef.current.set(pid, {
            isScreenSharing: false,
            streamId: data.streamId || existingMeta?.streamId,
            trackId: data.trackId || existingMeta?.trackId,
          });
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
          playNotificationChime();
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
          upvoterIds: Array.isArray(data.upvoterIds) ? data.upvoterIds : [],
        });
      } else if (eventName === 'CHAT_UPVOTE' && data?.messageId) {
        const isBroadcast = !senderId;
        const voter = isBroadcast ? data.voterId : senderId;
        if (voter && (!isBroadcast || voter !== myId ? true : false)) {
          if (senderId && senderId === myId) return;
          toggleQuestionUpvoteLocally(data.messageId, voter);
        }
      } else if (eventName === 'LIVE_POLL_STARTED' && data?.id && Array.isArray(data?.options)) {
        setActivePoll(data);
        if (userRoleRef.current !== 'teacher') {
          showToast(`New live poll: ${data.question}`);
        }
      } else if (eventName === 'LIVE_POLL_VOTE' && data?.pollId && data?.optionId) {
        if (senderId && senderId === myId) return;
        const voter = senderId || data.voterId;
        if (voter) {
          applyPollVoteLocally(data.pollId, data.optionId, voter);
        }
      } else if (eventName === 'LIVE_POLL_CLOSED' && data?.pollId) {
        setActivePoll((prev) => (prev && prev.id === data.pollId ? { ...prev, isOpen: false } : prev));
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
        if (isMyMicBlockedRef.current || !sessionPermissionsRef.current.allowStudentMicrophone) {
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
        if (isMyCameraBlockedRef.current || !sessionPermissionsRef.current.allowStudentCamera) {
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
      } else if (eventName === 'TEACHER_STOP_SCREEN_SHARE' && data?.targetStudentId) {
        const targetId = data.targetStudentId;
        if (targetId === myId) {
          stopScreenShareRef.current();
          showToast(
            data.reason === 'single_presenter_override'
              ? 'Your screen share stopped because the host started presenting in single-presenter mode'
              : 'Your screen share was stopped by the instructor'
          );
        } else {
          const existingMeta = peerScreenMetaRef.current.get(targetId);
          peerScreenMetaRef.current.set(targetId, {
            isScreenSharing: false,
            streamId: existingMeta?.streamId,
            trackId: existingMeta?.trackId,
          });
          setParticipants((prev) =>
            prev.map((p) => (p.id === targetId ? { ...p, isScreenSharing: false } : p))
          );
          rebuildPeerMediaMaps(targetId);
        }
      } else if (eventName === 'PERMISSIONS_UPDATED' && data) {
        const nextPerms = {
          ...sessionPermissionsRef.current,
          ...(data.allowStudentMicrophone !== undefined ? { allowStudentMicrophone: data.allowStudentMicrophone } : {}),
          ...(data.allowStudentCamera !== undefined ? { allowStudentCamera: data.allowStudentCamera } : {}),
          ...(data.allowStudentChat !== undefined ? { allowStudentChat: data.allowStudentChat } : {}),
          ...(data.allowStudentScreenShare !== undefined ? { allowStudentScreenShare: data.allowStudentScreenShare } : {}),
          ...(data.allowMultipleScreenShares !== undefined ? { allowMultipleScreenShares: data.allowMultipleScreenShares } : {}),
          ...(data.allowStudentWhiteboard !== undefined ? { allowStudentWhiteboard: data.allowStudentWhiteboard } : {}),
          ...(data.allowIndependentMode !== undefined ? { allowIndependentMode: data.allowIndependentMode } : {}),
        };
        sessionPermissionsRef.current = nextPerms;
        setSession((prev) => ({ ...prev, permissions: nextPerms }));
        if (data.allowStudentScreenShare === false) {
          if (userRoleRef.current === 'student' && deviceStateRef.current.isScreenSharing) {
            stopScreenShareRef.current();
            showToast('Screen sharing was disabled by the instructor');
          }
          setParticipants((prev) =>
            prev.map((p) => {
              if (p.role === 'student' && p.isScreenSharing) {
                const existingMeta = peerScreenMetaRef.current.get(p.id);
                peerScreenMetaRef.current.set(p.id, {
                  isScreenSharing: false,
                  streamId: existingMeta?.streamId,
                  trackId: existingMeta?.trackId,
                });
                rebuildPeerMediaMaps(p.id);
                return { ...p, isScreenSharing: false };
              }
              return p;
            })
          );
        }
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
    [appendChatMessage, applyReactionForPeer, leaveCall, rebuildPeerMediaMaps, showToast, stopCamera, stopMicrophone]
  );

  const handleClassroomControlEventRef = useRef(handleClassroomControlEvent);
  handleClassroomControlEventRef.current = handleClassroomControlEvent;
  const ensurePeersForActiveRosterRef = useRef(ensurePeersForActiveRoster);
  ensurePeersForActiveRosterRef.current = ensurePeersForActiveRoster;
  const getOrCreatePeerConnectionRef = useRef(getOrCreatePeerConnection);
  getOrCreatePeerConnectionRef.current = getOrCreatePeerConnection;
  const attachCurrentTracksToPeerRef = useRef(attachCurrentTracksToPeer);
  attachCurrentTracksToPeerRef.current = attachCurrentTracksToPeer;
  const drainIceCandidatesRef = useRef(drainIceCandidates);
  drainIceCandidatesRef.current = drainIceCandidates;
  const rebuildPeerMediaMapsRef = useRef(rebuildPeerMediaMaps);
  rebuildPeerMediaMapsRef.current = rebuildPeerMediaMaps;
  const stopMicrophoneRef = useRef(stopMicrophone);
  stopMicrophoneRef.current = stopMicrophone;
  const stopCameraRef = useRef(stopCamera);
  stopCameraRef.current = stopCamera;
  const leaveCallRef = useRef(leaveCall);
  leaveCallRef.current = leaveCall;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  // Cross-tab BroadcastChannel listener
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel('cortex_classroom_control');
      channel.onmessage = (event: MessageEvent<any>) => {
        const msg = event.data;
        if (!msg || typeof msg !== 'object' || !msg.type) return;
        handleClassroomControlEventRef.current(msg.type, msg.payload);
      };
    } catch {}
    return () => {
      try {
        channel?.close();
      } catch {}
    };
  }, []);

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

    const unsubError = client.onError((err) => {
      if (
        err?.message &&
        (err.code === 'CONNECT_TIMEOUT' ||
          err.code === 'RECONNECT_EXHAUSTED' ||
          err.code === 'SOCKET_CREATE_FAILED')
      ) {
        showToastRef.current(err.message);
      }
    });

    const unsubMessage = client.onMessage((envelope) => {
      const myId = currentUserIdRef.current;

      if (envelope.type === 'JOIN_REJECTED') {
        const rej = envelope.payload as any;
        if (rej?.code === 'BLOCKED_BY_HOST') {
          setBlockedByHost(true);
          leaveCallRef.current(false).catch(() => {});
        } else if (rej?.reason) {
          showToastRef.current(rej.reason);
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
            email: currentUserEmailRef.current,
            role: userRoleRef.current,
            isMuted: deviceStateRef.current.isMuted,
            isVideoOff: deviceStateRef.current.isVideoOff,
            isScreenSharing: deviceStateRef.current.isScreenSharing,
            isHandRaised: deviceStateRef.current.isHandRaised,
            currentModule: activeModuleRef.current,
            connectionStatus: 'connected',
          });

          activeList.forEach((ap: any) => {
            if (!ap.id || ap.id === myId) return;
            peerIds.push(ap.id);
            if (ap.isScreenSharing) {
              peerScreenMetaRef.current.set(ap.id, {
                isScreenSharing: true,
                streamId: ap.screenStreamId,
                trackId: ap.screenTrackId,
              });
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

        ensurePeersForActiveRosterRef.current(peerIds);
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
                peerScreenMetaRef.current.set(pid, {
                  isScreenSharing: true,
                  streamId: ap.screenStreamId,
                  trackId: ap.screenTrackId,
                });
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
          ensurePeersForActiveRosterRef.current(peerIds);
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
            stopMicrophoneRef.current();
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
            stopCameraRef.current();
          }
          setParticipants((prev) =>
            prev.map((p) => ({ ...p, cameraBlockedByHost: blockedCamSet.has(p.id) }))
          );
        }
        if (Array.isArray(snap?.chatMessages) && snap.chatMessages.length > 0) {
          setChatMessages((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            snap.chatMessages.forEach((m: ChatMessage) => {
              const incoming = {
                ...m,
                upvoterIds: Array.isArray(m.upvoterIds) ? m.upvoterIds : byId.get(m.id)?.upvoterIds || [],
              };
              byId.set(m.id, incoming);
            });
            return Array.from(byId.values()).sort((a, b) => a.timestamp - b.timestamp);
          });
        }
        if (snap?.activePoll && typeof snap.activePoll === 'object') {
          setActivePoll(snap.activePoll);
        }
      } else if (envelope.type === 'PARTICIPANT_JOINED') {
        const p = (envelope.payload as ParticipantJoinedPayload)?.participant as any;
        if (p && p.id && p.id !== myId) {
          if (p.isScreenSharing) {
            peerScreenMetaRef.current.set(p.id, {
              isScreenSharing: true,
              streamId: p.screenStreamId,
              trackId: p.screenTrackId,
            });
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
          ensurePeersForActiveRosterRef.current([p.id]);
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
          makingOfferRef.current.delete(leftId);
          ignoreOfferRef.current.delete(leftId);
          pendingNegotiationRef.current.delete(leftId);
          iceCandidateQueueRef.current.delete(leftId);
          peerTracksRef.current.delete(leftId);
          peerScreenMetaRef.current.delete(leftId);
          knownScreenTrackIdsRef.current.delete(leftId);
          knownScreenStreamIdsRef.current.delete(leftId);
          const analyserEntry = audioAnalysersRef.current.get(leftId);
          if (analyserEntry) {
            try {
              analyserEntry.source.disconnect();
              analyserEntry.analyser.disconnect();
            } catch {}
            audioAnalysersRef.current.delete(leftId);
          }
          rebuildPeerMediaMapsRef.current(leftId);
        }
      } else if (envelope.type === 'PROTOCOL_ERROR') {
        const errPayload = envelope.payload as any;
        if (errPayload?.code === 'SCREEN_SHARE_CONFLICT' && deviceStateRef.current.isScreenSharing) {
          stopScreenShareRef.current();
        }
        if (errPayload?.message) {
          showToastRef.current(errPayload.message);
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
          const pc = getOrCreatePeerConnectionRef.current(senderId, false, true);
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
              await drainIceCandidatesRef.current(senderId, pc);
              attachCurrentTracksToPeerRef.current(senderId, pc);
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
                await drainIceCandidatesRef.current(senderId, pc);
              } catch (e) {
                console.warn('[WebRTC] Error setting answer:', e);
              }
            })();
          }
          return;
        }

        if (eventName === 'WEBRTC_ICE_CANDIDATE' && data?.targetUserId === myId && data?.candidate) {
          const senderId = envelope.senderId || data.senderId;
          if (ignoreOfferRef.current.get(senderId)) return;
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

        handleClassroomControlEventRef.current(eventName, data, envelope.senderId);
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
      unsubError();
      unsubMessage();
      client.disconnect();
      signalingClientRef.current = null;
      peerConnectionsRef.current.forEach((pc) => {
        try {
          pc.close();
        } catch {}
      });
      peerConnectionsRef.current.clear();
      audioSendersRef.current.clear();
      cameraSendersRef.current.clear();
      screenVideoSendersRef.current.clear();
      screenAudioSendersRef.current.clear();
      makingOfferRef.current.clear();
      ignoreOfferRef.current.clear();
      pendingNegotiationRef.current.clear();
      iceCandidateQueueRef.current.clear();
    };
  }, [classroomId, session.id, authStatus, liveSessionToken, hasJoinedCall]);

  // Hardware device discovery + hot-swap fallback recovery when USB/Bluetooth audio/video unplugs
  useEffect(() => {
    refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      const handleDeviceChange = async () => {
        await refreshDevices();
        if (isUnmountedRef.current || !navigator.mediaDevices?.enumerateDevices) return;
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const audioIds = new Set(devices.filter((d) => d.kind === 'audioinput').map((d) => d.deviceId));
          const videoIds = new Set(devices.filter((d) => d.kind === 'videoinput').map((d) => d.deviceId));

          const curAudioId = deviceStateRef.current.audioDeviceId;
          if (!deviceStateRef.current.isMuted && curAudioId && curAudioId !== 'default' && !audioIds.has(curAudioId)) {
            setDeviceState((prev) => ({ ...prev, audioDeviceId: 'default' }));
            deviceStateRef.current = { ...deviceStateRef.current, audioDeviceId: 'default' };
            showToast('Audio device changed — falling back to default mic');
            void startMicrophone();
          }

          const curVideoId = deviceStateRef.current.videoDeviceId;
          if (!deviceStateRef.current.isVideoOff && curVideoId && curVideoId !== 'default' && !videoIds.has(curVideoId)) {
            setDeviceState((prev) => ({ ...prev, videoDeviceId: 'default' }));
            deviceStateRef.current = { ...deviceStateRef.current, videoDeviceId: 'default' };
            showToast('Camera device changed — falling back to default camera');
            void startCamera();
          }
        } catch {}
      };
      navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
      };
    }
  }, [refreshDevices, startMicrophone, startCamera, showToast]);

  // Hydrate persisted audio/video preferences safely on client mount
  useEffect(() => {
    const saved = loadPersistedMediaPrefs();
    if (!saved || Object.keys(saved).length === 0) return;
    const validQuality: CameraQualityPreset =
      saved.videoQuality === 'hd' || saved.videoQuality === 'sd' || saved.videoQuality === 'low'
        ? saved.videoQuality
        : deviceStateRef.current.videoQuality ?? 'hd';
    const nextState: DeviceState = {
      ...deviceStateRef.current,
      ...(typeof saved.audioDeviceId === 'string' ? { audioDeviceId: saved.audioDeviceId } : {}),
      ...(typeof saved.videoDeviceId === 'string' ? { videoDeviceId: saved.videoDeviceId } : {}),
      ...(typeof saved.audioOutputDeviceId === 'string' ? { audioOutputDeviceId: saved.audioOutputDeviceId } : {}),
      ...(typeof saved.echoCancellation === 'boolean' ? { echoCancellation: saved.echoCancellation } : {}),
      ...(typeof saved.noiseSuppression === 'boolean' ? { noiseSuppression: saved.noiseSuppression } : {}),
      ...(typeof saved.autoGainControl === 'boolean' ? { autoGainControl: saved.autoGainControl } : {}),
      ...(typeof saved.pushToTalkEnabled === 'boolean' ? { pushToTalkEnabled: saved.pushToTalkEnabled } : {}),
      ...(typeof saved.mirrorSelfView === 'boolean' ? { mirrorSelfView: saved.mirrorSelfView } : {}),
      videoQuality: validQuality,
    };
    deviceStateRef.current = nextState;
    setDeviceState(nextState);
  }, []);

  // Push-to-Talk: Hold Space while muted (outside text inputs/code editors) to temporarily speak
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isEditableElement = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button' || tag === 'a') return true;
      if (el.isContentEditable) return true;
      return Boolean(el.closest?.('.monaco-editor, [contenteditable="true"], [role="dialog"]'));
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (deviceStateRef.current.pushToTalkEnabled === false) return;
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!hasJoinedCallRef.current || isPushToTalkActiveRef.current) return;
      if (!deviceStateRef.current.isMuted || deviceStateRef.current.isMicrophoneLoading) return;
      if (isEditableElement(e.target)) return;
      if (userRoleRef.current === 'student' && (!sessionPermissionsRef.current.allowStudentMicrophone || isMyMicBlockedRef.current)) return;

      e.preventDefault();
      isPushToTalkActiveRef.current = true;
      setIsPushToTalkActive(true);
      void startMicrophone();
    };

    const releasePushToTalk = () => {
      if (!isPushToTalkActiveRef.current) return;
      isPushToTalkActiveRef.current = false;
      setIsPushToTalkActive(false);
      stopMicrophone();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        releasePushToTalk();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releasePushToTalk);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releasePushToTalk);
    };
  }, [startMicrophone, stopMicrophone]);

  // Complete cleanup on unmount
  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      micRequestGenRef.current += 1;
      camRequestGenRef.current += 1;
      screenRequestGenRef.current += 1;
      stopAndReleaseMediaStream(localVideoStreamRef.current);
      stopAndReleaseMediaStream(localAudioStreamRef.current);
      stopAndReleaseMediaStream(screenShareStreamRef.current);
      localVideoStreamRef.current = null;
      localAudioStreamRef.current = null;
      screenShareStreamRef.current = null;
      audioAnalysersRef.current.forEach((entry) => {
        try {
          entry.source.disconnect();
          entry.analyser.disconnect();
        } catch {}
      });
      audioAnalysersRef.current.clear();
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
        updateAudioProcessing,
        setVideoQuality,
        setMirrorSelfView,
        setPushToTalkEnabled,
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
        stopStudentScreenShare,
        blockStudentMic,
        blockStudentCamera,
        removeAndBlockStudent,
        turnOffAllStudentCameras,
        toggleStudentMicrophoneLock,
        toggleStudentCameraLock,
        toggleStudentChatLock,
        toggleStudentScreenShareLock,
        toggleMultipleScreenSharesLock,
        toggleStudentWhiteboardLock,
        toggleIndependentModeLock,
        updateClassroomPermissions,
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
        pinnedTarget,
        setPinnedTarget,
        chatMessages,
        unreadChatCount,
        sendChatMessage,
        upvoteQuestion,
        markChatRead,
        activePoll,
        startPoll,
        votePoll,
        closePoll,
        dismissPoll,
        activeReactionByPeer,
        sendReaction,
        mediaStats,
        autoDegradedVideo,
        isPushToTalkActive,
        transportInfo,
        getAttendanceSnapshot,
        isDataSaverMode,
        toggleDataSaverMode: () => {
          const next = !isDataSaverRef.current;
          isDataSaverRef.current = next;
          autoDegradedVideoRef.current = false;
          setAutoDegradedVideo(false);
          setIsDataSaverMode(next);
          remoteRegularStreamsRef.current.forEach((stream) => {
            stream.getVideoTracks().forEach((track) => {
              track.enabled = !next;
            });
          });
          showToast(
            next
              ? 'Data Saver ON: Remote cameras paused (audio & screen share active)'
              : 'Data Saver OFF: Remote cameras resumed'
          );
        },
        isSoundAlertsEnabled,
        toggleSoundAlerts: () => {
          const next = !isSoundAlertsRef.current;
          isSoundAlertsRef.current = next;
          setIsSoundAlertsEnabled(next);
          showToast(next ? 'Hand-raise sound chimes enabled' : 'Hand-raise sound chimes muted');
        },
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
