export interface PeerTrackDescriptor {
  track: MediaStreamTrack;
  streamId: string;
}

export interface PeerScreenMetadata {
  isScreenSharing: boolean;
  streamId?: string;
  trackId?: string;
}

export interface ClassifiedPeerTracks {
  regularTracks: MediaStreamTrack[];
  screenTracks: MediaStreamTrack[];
  discoveredScreenTrackIds: string[];
  discoveredScreenStreamIds: string[];
}

export function stopAndReleaseMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.onended = null;
        track.onmute = null;
        track.onunmute = null;
      } catch {}
      try {
        track.enabled = false;
      } catch {}
      try {
        track.stop();
      } catch {}
    });
  } catch {}
}

export function buildTrackSignature(tracks: MediaStreamTrack[]): string {
  if (!tracks || tracks.length === 0) return '';
  return tracks
    .map((t) => `${t.kind}:${t.id}`)
    .sort()
    .join('|');
}

export function classifyPeerTracks(
  entries: Iterable<PeerTrackDescriptor>,
  screenMeta: PeerScreenMetadata | undefined,
  knownScreenTrackIds: Set<string>,
  knownScreenStreamIds: Set<string>
): ClassifiedPeerTracks {
  const regularTracks: MediaStreamTrack[] = [];
  const screenTracks: MediaStreamTrack[] = [];
  const discoveredScreenTrackIds: string[] = [];
  const discoveredScreenStreamIds: string[] = [];

  if (screenMeta?.trackId) {
    knownScreenTrackIds.add(screenMeta.trackId);
    discoveredScreenTrackIds.push(screenMeta.trackId);
  }
  if (screenMeta?.streamId) {
    knownScreenStreamIds.add(screenMeta.streamId);
    discoveredScreenStreamIds.push(screenMeta.streamId);
  }

  for (const entry of entries) {
    if (!entry?.track || entry.track.readyState === 'ended') continue;

    const isKnownScreenTrack =
      knownScreenTrackIds.has(entry.track.id) ||
      Boolean(entry.streamId && knownScreenStreamIds.has(entry.streamId));

    const matchesCurrentScreenMeta =
      Boolean(screenMeta?.isScreenSharing) &&
      (Boolean(screenMeta?.trackId && entry.track.id === screenMeta.trackId) ||
        Boolean(screenMeta?.streamId && entry.streamId === screenMeta.streamId));

    if (matchesCurrentScreenMeta) {
      knownScreenTrackIds.add(entry.track.id);
      if (entry.streamId) knownScreenStreamIds.add(entry.streamId);
      screenTracks.push(entry.track);
    } else if (isKnownScreenTrack) {
      // If screen sharing is active, keep previously-classified screen tracks on screen stream;
      // if screen sharing is inactive, discard stale screen tracks instead of leaking them into camera stream.
      if (screenMeta?.isScreenSharing) {
        screenTracks.push(entry.track);
      }
    } else {
      regularTracks.push(entry.track);
    }
  }

  // Fallback classification only when remote peer signaled isScreenSharing before track/stream IDs arrived
  if (screenMeta?.isScreenSharing && screenTracks.length === 0) {
    const videoTracks = regularTracks.filter((t) => t.kind === 'video');
    if (videoTracks.length > 0) {
      const picked = videoTracks[videoTracks.length - 1];
      screenTracks.push(picked);
      knownScreenTrackIds.add(picked.id);
      discoveredScreenTrackIds.push(picked.id);
      for (const entry of entries) {
        if (entry?.track?.id === picked.id && entry.streamId) {
          knownScreenStreamIds.add(entry.streamId);
          discoveredScreenStreamIds.push(entry.streamId);
        }
      }
      const idx = regularTracks.indexOf(picked);
      if (idx >= 0) regularTracks.splice(idx, 1);
    }
  }

  return {
    regularTracks,
    screenTracks,
    discoveredScreenTrackIds,
    discoveredScreenStreamIds,
  };
}

export interface AdaptiveVideoParamsInput {
  isScreenShare: boolean;
  peerCount: number;
  isInstructor: boolean;
  isActiveSpeakerOrSelf: boolean;
  hasActiveSpeaker: boolean;
}

export interface AdaptiveVideoTargetParams {
  scaleResolutionDownBy: number;
  maxBitrate: number;
  maxFramerate: number;
  degradationPreference: 'maintain-framerate' | 'maintain-resolution' | 'balanced';
}

export function computeAdaptiveVideoParams(input: AdaptiveVideoParamsInput): AdaptiveVideoTargetParams {
  if (input.isScreenShare) {
    return {
      scaleResolutionDownBy: 1.0,
      maxBitrate: 4_500_000,
      maxFramerate: 60,
      degradationPreference: 'maintain-resolution',
    };
  }

  // Keep full resolution and high frame rate for small classrooms, instructors,
  // active speakers, or when no single speaker is locking focus.
  if (
    input.peerCount <= 4 ||
    input.isInstructor ||
    !input.hasActiveSpeaker ||
    input.isActiveSpeakerOrSelf
  ) {
    return {
      scaleResolutionDownBy: 1.0,
      maxBitrate: input.peerCount <= 3 ? 2_500_000 : 1_800_000,
      maxFramerate: 30,
      degradationPreference: 'maintain-framerate',
    };
  }

  // Medium classrooms (5-6 peers): maintain native resolution with moderated bitrate.
  if (input.peerCount <= 6) {
    return {
      scaleResolutionDownBy: 1.0,
      maxBitrate: 1_000_000,
      maxFramerate: 30,
      degradationPreference: 'maintain-framerate',
    };
  }

  return {
    scaleResolutionDownBy: 1.5,
    maxBitrate: 650_000,
    maxFramerate: 24,
    degradationPreference: 'maintain-framerate',
  };
}

export function applyVideoSenderEncodingParams(
  sender: RTCRtpSender | undefined,
  target: AdaptiveVideoTargetParams
): void {
  if (!sender || typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') {
    return;
  }
  try {
    const params = sender.getParameters();
    if (!params) return;
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    const enc = params.encodings[0];
    const currentDeg = (params as any).degradationPreference;
    const desiredPriority = target.scaleResolutionDownBy <= 1.0 ? 'high' : 'medium';
    const currentPriority = (enc as any).networkPriority || (enc as any).priority;
    const changed =
      enc.scaleResolutionDownBy !== target.scaleResolutionDownBy ||
      enc.maxBitrate !== target.maxBitrate ||
      enc.maxFramerate !== target.maxFramerate ||
      currentDeg !== target.degradationPreference ||
      currentPriority !== desiredPriority;

    if (!changed) return;

    enc.scaleResolutionDownBy = target.scaleResolutionDownBy;
    enc.maxBitrate = target.maxBitrate;
    enc.maxFramerate = target.maxFramerate;
    (enc as any).priority = desiredPriority;
    (enc as any).networkPriority = desiredPriority;
    (params as any).degradationPreference = target.degradationPreference;
    sender.setParameters(params).catch(() => {
      // Retry without networkPriority/priority in case a browser rejects those optional fields
      try {
        const fallback = sender.getParameters();
        if (!fallback.encodings || fallback.encodings.length === 0) fallback.encodings = [{}];
        fallback.encodings[0].scaleResolutionDownBy = target.scaleResolutionDownBy;
        fallback.encodings[0].maxBitrate = target.maxBitrate;
        fallback.encodings[0].maxFramerate = target.maxFramerate;
        (fallback as any).degradationPreference = target.degradationPreference;
        sender.setParameters(fallback).catch(() => {});
      } catch {}
    });
  } catch {}
}

/**
 * Reorders negotiated video codec preferences on an RTCRtpTransceiver to prefer
 * sharp modern codecs (VP9/AV1 for detailed screen-share text, H264/VP9 for fluid camera).
 */
export function applyPreferredVideoCodec(
  pc: RTCPeerConnection | undefined,
  sender: RTCRtpSender | undefined,
  isScreenShare: boolean
): void {
  if (!pc || !sender || typeof pc.getTransceivers !== 'function') return;
  try {
    const transceiver = pc.getTransceivers().find((t) => t.sender === sender);
    if (!transceiver || typeof (transceiver as any).setCodecPreferences !== 'function') return;
    if (typeof RTCRtpSender === 'undefined' || typeof RTCRtpSender.getCapabilities !== 'function') return;

    const capabilities = RTCRtpSender.getCapabilities('video');
    if (!capabilities?.codecs?.length) return;

    const preferredOrder = isScreenShare
      ? ['video/vp9', 'video/av1', 'video/h264', 'video/vp8']
      : ['video/h264', 'video/vp9', 'video/av1', 'video/vp8'];

    const rankCodec = (mimeType: string): number => {
      const idx = preferredOrder.indexOf(mimeType.toLowerCase());
      return idx === -1 ? preferredOrder.length : idx;
    };

    const sorted = [...capabilities.codecs].sort((a, b) => rankCodec(a.mimeType) - rankCodec(b.mimeType));
    (transceiver as any).setCodecPreferences(sorted);
  } catch {}
}
