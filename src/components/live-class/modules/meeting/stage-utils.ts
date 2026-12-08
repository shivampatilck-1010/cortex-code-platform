import type { DeviceState, Participant, PinnedTarget } from '../../types/classroom';

export type StageViewMode = 'auto' | 'grid' | 'spotlight';

export interface StagePresentationEntry {
  key: string;
  participant: Participant;
  stream: MediaStream;
  isLocal: boolean;
  isScreenShare: true;
}

export interface StageFeedSelection {
  key: string;
  participant: Participant;
  stream: MediaStream | null;
  isLocal: boolean;
  isScreenShare: boolean;
  reason:
    | 'pinned-screen'
    | 'pinned-camera'
    | 'local-screen'
    | 'remote-screen'
    | 'remote-camera'
    | 'local-camera';
}

export interface ResolveStageFocusInput {
  selfParticipant: Participant;
  remoteParticipants: Participant[];
  allParticipants?: Participant[];
  deviceState: Pick<DeviceState, 'isScreenSharing'>;
  localCameraStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  remoteCameraStreams: Map<string, MediaStream>;
  remoteScreenStreams: Map<string, MediaStream>;
  pinnedTarget?: PinnedTarget | null;
  pinnedParticipantId?: string | null;
  activeSpeakerId?: string | null;
  viewMode?: StageViewMode;
  preferRemoteScreenOverLocal?: boolean;
}

export interface ResolvedStageFocus {
  presentations: StagePresentationEntry[];
  primary: StageFeedSelection;
  useStageLayout: boolean;
  pinnedIsStale: boolean;
}

export function hasLiveVideoTrack(stream?: MediaStream | null): boolean {
  if (!stream || typeof stream.getVideoTracks !== 'function') return false;
  return stream.getVideoTracks().some((track) => track.readyState === 'live');
}

export function collectPresentations(params: {
  selfParticipant: Participant;
  remoteParticipants: Participant[];
  deviceState: Pick<DeviceState, 'isScreenSharing'>;
  localScreenStream: MediaStream | null;
  remoteScreenStreams: Map<string, MediaStream>;
  preferRemoteScreenOverLocal?: boolean;
}): StagePresentationEntry[] {
  const {
    selfParticipant,
    remoteParticipants,
    deviceState,
    localScreenStream,
    remoteScreenStreams,
    preferRemoteScreenOverLocal = false,
  } = params;

  const remoteEntries: StagePresentationEntry[] = [];
  const seenRemote = new Set<string>();

  for (const peer of remoteParticipants) {
    const sStream = remoteScreenStreams.get(peer.id);
    if (sStream && hasLiveVideoTrack(sStream)) {
      seenRemote.add(peer.id);
      remoteEntries.push({
        key: `${peer.id}:screen`,
        participant: peer,
        stream: sStream,
        isLocal: false,
        isScreenShare: true,
      });
    }
  }

  for (const [peerId, sStream] of remoteScreenStreams.entries()) {
    if (seenRemote.has(peerId) || !hasLiveVideoTrack(sStream)) continue;
    const peer = remoteParticipants.find((p) => p.id === peerId);
    if (!peer) continue;
    seenRemote.add(peerId);
    remoteEntries.push({
      key: `${peer.id}:screen`,
      participant: peer,
      stream: sStream,
      isLocal: false,
      isScreenShare: true,
    });
  }

  const localEntry: StagePresentationEntry | null =
    deviceState.isScreenSharing && localScreenStream && hasLiveVideoTrack(localScreenStream)
      ? {
          key: `${selfParticipant.id}:screen`,
          participant: { ...selfParticipant, isScreenSharing: true },
          stream: localScreenStream,
          isLocal: true,
          isScreenShare: true,
        }
      : null;

  if (!localEntry) return remoteEntries;
  return preferRemoteScreenOverLocal ? [...remoteEntries, localEntry] : [localEntry, ...remoteEntries];
}

export function resolveStageFocus(input: ResolveStageFocusInput): ResolvedStageFocus {
  const {
    selfParticipant,
    remoteParticipants,
    allParticipants = [selfParticipant, ...remoteParticipants],
    deviceState,
    localCameraStream,
    localScreenStream,
    remoteCameraStreams,
    remoteScreenStreams,
    pinnedTarget = null,
    pinnedParticipantId = null,
    activeSpeakerId = null,
    viewMode = 'auto',
    preferRemoteScreenOverLocal = false,
  } = input;

  const presentations = collectPresentations({
    selfParticipant,
    remoteParticipants,
    deviceState,
    localScreenStream,
    remoteScreenStreams,
    preferRemoteScreenOverLocal,
  });

  const effectivePin: PinnedTarget | null = pinnedTarget
    ? pinnedTarget
    : pinnedParticipantId
      ? { participantId: pinnedParticipantId, media: 'auto' }
      : null;

  let pinnedIsStale = false;
  let primary: StageFeedSelection | null = null;

  if (effectivePin) {
    const pinnedPeer =
      effectivePin.participantId === selfParticipant.id
        ? selfParticipant
        : remoteParticipants.find((p) => p.id === effectivePin.participantId) ?? null;

    if (!pinnedPeer) {
      pinnedIsStale = true;
    } else if (effectivePin.media === 'screen') {
      const matchingPresentation = presentations.find(
        (entry) => entry.participant.id === pinnedPeer.id
      );
      if (matchingPresentation) {
        primary = {
          key: matchingPresentation.key,
          participant: matchingPresentation.participant,
          stream: matchingPresentation.stream,
          isLocal: matchingPresentation.isLocal,
          isScreenShare: true,
          reason: 'pinned-screen',
        };
      } else {
        pinnedIsStale = true;
      }
    } else if (effectivePin.media === 'camera') {
      const isLocal = pinnedPeer.id === selfParticipant.id;
      primary = {
        key: `${pinnedPeer.id}:camera`,
        participant: pinnedPeer,
        stream: isLocal ? localCameraStream : remoteCameraStreams.get(pinnedPeer.id) || null,
        isLocal,
        isScreenShare: false,
        reason: 'pinned-camera',
      };
    } else {
      const matchingPresentation = presentations.find(
        (entry) => entry.participant.id === pinnedPeer.id
      );
      if (matchingPresentation) {
        primary = {
          key: matchingPresentation.key,
          participant: matchingPresentation.participant,
          stream: matchingPresentation.stream,
          isLocal: matchingPresentation.isLocal,
          isScreenShare: true,
          reason: 'pinned-screen',
        };
      } else {
        const isLocal = pinnedPeer.id === selfParticipant.id;
        primary = {
          key: `${pinnedPeer.id}:camera`,
          participant: pinnedPeer,
          stream: isLocal ? localCameraStream : remoteCameraStreams.get(pinnedPeer.id) || null,
          isLocal,
          isScreenShare: false,
          reason: 'pinned-camera',
        };
      }
    }
  }

  if (!primary && presentations.length > 0) {
    const first = presentations[0];
    primary = {
      key: first.key,
      participant: first.participant,
      stream: first.stream,
      isLocal: first.isLocal,
      isScreenShare: true,
      reason: first.isLocal ? 'local-screen' : 'remote-screen',
    };
  }

  if (!primary) {
    const speaker = activeSpeakerId
      ? allParticipants.find((p) => p.id === activeSpeakerId) ?? null
      : null;
    const activeCameraPeer =
      speaker ||
      remoteParticipants.find((p) => remoteCameraStreams.has(p.id) && !p.isVideoOff) ||
      remoteParticipants[0] ||
      selfParticipant;

    const isLocal = activeCameraPeer.id === selfParticipant.id;
    primary = {
      key: `${activeCameraPeer.id}:camera`,
      participant: activeCameraPeer,
      stream: isLocal ? localCameraStream : remoteCameraStreams.get(activeCameraPeer.id) || null,
      isLocal,
      isScreenShare: false,
      reason: isLocal ? 'local-camera' : 'remote-camera',
    };
  }

  const hasPinnedFocus = Boolean(effectivePin && !pinnedIsStale);
  const useStageLayout =
    viewMode === 'spotlight' ||
    (viewMode !== 'grid' && (presentations.length > 0 || hasPinnedFocus));

  return {
    presentations,
    primary,
    useStageLayout,
    pinnedIsStale,
  };
}
