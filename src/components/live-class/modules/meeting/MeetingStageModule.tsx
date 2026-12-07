'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { ParticipantVideoTile } from './ParticipantVideoTile';
import { Participant } from '@/types/classroom';
import { copyTextSafely } from '@/lib/classroom/clipboard';
import {
  Grid,
  Layout,
  AlertCircle,
  X,
  PinOff,
  Copy,
  Check,
  MonitorUp,
  Hand,
  Wifi,
} from 'lucide-react';

export const MeetingStageModule: React.FC = () => {
  const {
    classroomId,
    session,
    participants,
    currentUserId,
    userRole,
    deviceState,
    setIsSettingsOpen,
    localVideoStream,
    screenShareStream,
    stopScreenShare,
    muteStudent,
    turnOffStudentCamera,
    requestStudentUnmute,
    blockStudentMic,
    blockStudentCamera,
    removeAndBlockStudent,
    currentUserName,
    currentUserEmail,
    remoteStreams,
    remoteScreenStreams,
    remoteAudioLevels,
    activeSpeakerId: contextActiveSpeakerId,
    pinnedParticipantId,
    setPinnedParticipantId,
    activeReactionByPeer,
    isDataSaverMode,
    toggleDataSaverMode,
    mediaStats,
    autoDegradedVideo,
    isPushToTalkActive,
    showToast,
  } = useClassroom();

  const [viewMode, setViewMode] = useState<'auto' | 'grid' | 'spotlight'>('auto');
  const [gridPage, setGridPage] = useState(0);
  const GRID_PAGE_SIZE = 12;
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const safeParticipants = Array.isArray(participants) ? participants : [];

  const selfParticipant: Participant = useMemo(
    () => ({
      id: currentUserId || 'local-self',
      name: currentUserName || (userRole === 'teacher' ? 'Instructor' : 'You'),
      email: currentUserEmail || '',
      role: userRole,
      isMuted: deviceState.isMuted,
      isVideoOff: deviceState.isVideoOff,
      isScreenSharing: deviceState.isScreenSharing,
      isHandRaised: deviceState.isHandRaised,
      currentModule: 'meeting',
      connectionStatus: 'connected',
    }),
    [currentUserId, currentUserName, currentUserEmail, userRole, deviceState]
  );

  // Connected remote participants sorted with active speaker, raised hands, & instructor first
  const remoteParticipants = useMemo(() => {
    return safeParticipants
      .filter((p) => p.id !== currentUserId && p.connectionStatus !== 'disconnected')
      .sort((a, b) => {
        const aSpeaking = a.id === contextActiveSpeakerId;
        const bSpeaking = b.id === contextActiveSpeakerId;
        if (aSpeaking !== bSpeaking) return aSpeaking ? -1 : 1;
        if (a.isHandRaised !== b.isHandRaised) return a.isHandRaised ? -1 : 1;
        if (a.role !== b.role) return a.role === 'teacher' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [safeParticipants, currentUserId, contextActiveSpeakerId]);

  const allMeetingParticipants = useMemo(
    () => [selfParticipant, ...remoteParticipants],
    [selfParticipant, remoteParticipants]
  );

  const totalGridPages = Math.max(1, Math.ceil(allMeetingParticipants.length / GRID_PAGE_SIZE));
  const safeGridPage = Math.min(gridPage, totalGridPages - 1);
  const visibleGridParticipants = useMemo(() => {
    if (allMeetingParticipants.length <= GRID_PAGE_SIZE) return allMeetingParticipants;
    const start = safeGridPage * GRID_PAGE_SIZE;
    return allMeetingParticipants.slice(start, start + GRID_PAGE_SIZE);
  }, [allMeetingParticipants, safeGridPage]);

  // Identify active screen presentation (local or remote peer)
  const activeRemotePresenter = useMemo(() => {
    for (const [peerId, sStream] of remoteScreenStreams.entries()) {
      const hasLiveTrack = sStream.getVideoTracks().some((t) => t.readyState === 'live');
      if (hasLiveTrack) {
        const peer = remoteParticipants.find((p) => p.id === peerId);
        if (peer) return { participant: peer, stream: sStream };
      }
    }
    return null;
  }, [remoteScreenStreams, remoteParticipants]);

  const isPresenting = Boolean(
    (deviceState.isScreenSharing && screenShareStream) || activeRemotePresenter
  );

  const useStageLayout =
    isPresenting ||
    Boolean(pinnedParticipantId) ||
    viewMode === 'spotlight';

  const spotlightParticipant = useMemo(() => {
    if (pinnedParticipantId) {
      return (
        allMeetingParticipants.find((p) => p.id === pinnedParticipantId) ||
        selfParticipant
      );
    }
    if (contextActiveSpeakerId) {
      const speaker = allMeetingParticipants.find((p) => p.id === contextActiveSpeakerId);
      if (speaker) return speaker;
    }
    return remoteParticipants.find((p) => p.role === 'teacher') || remoteParticipants[0] || selfParticipant;
  }, [
    pinnedParticipantId,
    allMeetingParticipants,
    contextActiveSpeakerId,
    remoteParticipants,
    selfParticipant,
  ]);

  const activeError =
    deviceState.cameraError || deviceState.microphoneError || deviceState.screenShareError;
  const showErrorBanner = Boolean(activeError && activeError !== dismissedError);

  const totalTileCount = allMeetingParticipants.length + (isPresenting ? 1 : 0);

  const gridLayoutClass = useMemo(() => {
    const count = visibleGridParticipants.length;
    if (count <= 1) return 'grid-cols-1 max-w-4xl';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2 max-w-6xl';
    if (count <= 4) return 'grid-cols-1 sm:grid-cols-2 max-w-5xl';
    if (count <= 6) return 'grid-cols-2 lg:grid-cols-3 max-w-6xl';
    if (count <= 9) return 'grid-cols-2 md:grid-cols-3 max-w-6xl';
    return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 max-w-7xl';
  }, [visibleGridParticipants.length]);

  const raisedHandCount = allMeetingParticipants.filter((p) => p.isHandRaised).length;

  const handleCopyInvite = async () => {
    const roomCode = classroomId || session.id || 'session';
    const inviteUrl = `${window.location.origin}/classroom/${encodeURIComponent(roomCode)}/live/session_main`;
    const ok = await copyTextSafely(inviteUrl);
    if (ok) {
      setCopiedLink(true);
      showToast('Joining link copied to clipboard');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } else {
      showToast('Failed to copy link');
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#090A0D] p-3 sm:p-4 overflow-hidden select-none relative">
      {/* Compact Top Floating Controls (Zero heavy header bar) */}
      <div className="absolute top-5 right-5 z-20 flex items-center space-x-2">
        {isPushToTalkActive && (
          <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-medium backdrop-blur-md">
            <span>Push-to-Talk</span>
          </div>
        )}

        {(isDataSaverMode || autoDegradedVideo || mediaStats?.quality === 'poor') && (
          <button
            type="button"
            onClick={toggleDataSaverMode}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-medium backdrop-blur-md hover:bg-amber-400/25 transition cursor-pointer"
            title="Click to toggle remote camera video saving"
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>
              {autoDegradedVideo
                ? 'Audio-Only (Poor Wi-Fi)'
                : isDataSaverMode
                ? 'Data Saver'
                : `Weak Signal (${mediaStats?.rttMs ?? '--'}ms)`}
            </span>
          </button>
        )}

        {raisedHandCount > 0 && (
          <div className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-xs font-medium backdrop-blur-md">
            <Hand className="w-3.5 h-3.5" />
            <span>{raisedHandCount} raised</span>
          </div>
        )}

        {pinnedParticipantId && (
          <button
            type="button"
            onClick={() => setPinnedParticipantId(null)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/10 text-amber-300 text-xs font-medium backdrop-blur-md transition cursor-pointer"
          >
            <PinOff className="w-3.5 h-3.5" />
            <span>Unpin</span>
          </button>
        )}

        <div className="inline-flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/10">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              !useStageLayout
                ? 'bg-white/[0.14] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Gallery Grid"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grid ({allMeetingParticipants.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'spotlight' ? 'auto' : 'spotlight')}
            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              useStageLayout
                ? 'bg-white/[0.14] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Speaker / Presentation Stage"
          >
            <Layout className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Stage</span>
          </button>
        </div>
      </div>

      {/* Hardware Error Alert */}
      {showErrorBanner && (
        <div
          role="alert"
          className="mb-3 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between text-xs text-red-200 shrink-0"
        >
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{activeError}</span>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-white font-medium text-xs transition cursor-pointer"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => setDismissedError(activeError || null)}
              className="p-1 text-red-300 hover:text-white cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Google Meet Canvas */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {useStageLayout ? (
          <div className="flex-1 flex flex-col lg:flex-row gap-3.5 h-full overflow-hidden">
            {/* Primary Focus / Screen Share Stage */}
            <div className="flex-1 flex flex-col h-full rounded-2xl overflow-hidden bg-[#111216] border border-white/[0.08] relative">
              {deviceState.isScreenSharing && screenShareStream ? (
                <>
                  <ParticipantVideoTile
                    participant={selfParticipant}
                    stream={screenShareStream}
                    isLocal={true}
                    isScreenShare={true}
                    className="w-full h-full border-none rounded-none"
                  />
                  <div className="absolute top-4 left-4 z-20 inline-flex items-center space-x-2.5 bg-black/75 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-xs text-white">
                    <MonitorUp className="w-3.5 h-3.5 text-sky-400" />
                    <span>You are presenting your screen</span>
                    <button
                      type="button"
                      onClick={stopScreenShare}
                      className="px-2.5 py-0.5 rounded-full bg-red-500 hover:bg-red-400 text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      Stop
                    </button>
                  </div>
                </>
              ) : activeRemotePresenter ? (
                <>
                  <ParticipantVideoTile
                    participant={activeRemotePresenter.participant}
                    stream={activeRemotePresenter.stream}
                    isLocal={false}
                    isScreenShare={true}
                    className="w-full h-full border-none rounded-none"
                  />
                  <div className="absolute top-4 left-4 z-20 inline-flex items-center space-x-2 bg-black/75 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-xs text-white">
                    <MonitorUp className="w-3.5 h-3.5 text-sky-400" />
                    <span>{activeRemotePresenter.participant.name} is presenting</span>
                  </div>
                </>
              ) : (
                <ParticipantVideoTile
                  participant={spotlightParticipant}
                  stream={
                    spotlightParticipant.id === selfParticipant.id
                      ? localVideoStream
                      : remoteStreams.get(spotlightParticipant.id) || null
                  }
                  isLocal={spotlightParticipant.id === selfParticipant.id}
                  audioLevel={
                    spotlightParticipant.id === selfParticipant.id
                      ? deviceState.audioLevel
                      : remoteAudioLevels.get(spotlightParticipant.id) || 0
                  }
                  isSpeaking={
                    spotlightParticipant.id === selfParticipant.id
                      ? !deviceState.isMuted && deviceState.audioLevel > 15
                      : (remoteAudioLevels.get(spotlightParticipant.id) || 0) > 15
                  }
                  isPinned={pinnedParticipantId === spotlightParticipant.id}
                  reaction={activeReactionByPeer.get(spotlightParticipant.id) || null}
                  onTogglePin={() =>
                    setPinnedParticipantId(
                      pinnedParticipantId === spotlightParticipant.id ? null : spotlightParticipant.id
                    )
                  }
                  isTeacherModerator={userRole === 'teacher'}
                  onMuteStudent={() => muteStudent(spotlightParticipant.id)}
                  onRequestUnmute={() => requestStudentUnmute(spotlightParticipant.id)}
                  onStopStudentCamera={() => turnOffStudentCamera(spotlightParticipant.id)}
                  onBlockStudentMic={() =>
                    blockStudentMic(spotlightParticipant.id, !spotlightParticipant.micBlockedByHost)
                  }
                  onBlockStudentCamera={() =>
                    blockStudentCamera(spotlightParticipant.id, !spotlightParticipant.cameraBlockedByHost)
                  }
                  onRemoveStudent={() => removeAndBlockStudent(spotlightParticipant.id)}
                  className="w-full h-full border-none rounded-none"
                />
              )}
            </div>

            {/* Right Filmstrip Rail (Desktop vertical, Mobile horizontal) */}
            {(isPresenting || allMeetingParticipants.length > 1) && (
              <div className="lg:w-72 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto shrink-0 pb-1 lg:pb-0">
                {allMeetingParticipants.map((p) => {
                  const isSelf = p.id === selfParticipant.id;
                  if (!isPresenting && p.id === spotlightParticipant.id) return null;

                  const stream = isSelf ? localVideoStream : remoteStreams.get(p.id) || null;
                  const level = isSelf ? deviceState.audioLevel : remoteAudioLevels.get(p.id) || 0;
                  const speaking = isSelf ? !deviceState.isMuted && level > 15 : level > 15;

                  return (
                    <ParticipantVideoTile
                      key={p.id}
                      participant={p}
                      stream={stream}
                      isLocal={isSelf}
                      audioLevel={level}
                      isSpeaking={speaking}
                      isPinned={pinnedParticipantId === p.id}
                      reaction={activeReactionByPeer.get(p.id) || null}
                      onTogglePin={() =>
                        setPinnedParticipantId(pinnedParticipantId === p.id ? null : p.id)
                      }
                      isTeacherModerator={userRole === 'teacher'}
                      onMuteStudent={() => muteStudent(p.id)}
                      onRequestUnmute={() => requestStudentUnmute(p.id)}
                      onStopStudentCamera={() => turnOffStudentCamera(p.id)}
                      onBlockStudentMic={() => blockStudentMic(p.id, !p.micBlockedByHost)}
                      onBlockStudentCamera={() => blockStudentCamera(p.id, !p.cameraBlockedByHost)}
                      onRemoveStudent={() => removeAndBlockStudent(p.id)}
                      compact={true}
                      className="h-32 w-52 lg:w-full lg:h-40 shrink-0"
                    />
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Adaptive Google Meet Grid (paginated for >12 participants) */
          <div className="flex-1 w-full h-full overflow-y-auto flex flex-col items-center justify-center p-1 sm:p-3 gap-3">
            <div className={`w-full grid gap-3.5 auto-rows-fr ${gridLayoutClass}`}>
              {visibleGridParticipants.map((p) => {
                const isSelf = p.id === selfParticipant.id;
                const stream = isSelf ? localVideoStream : remoteStreams.get(p.id) || null;
                const level = isSelf ? deviceState.audioLevel : remoteAudioLevels.get(p.id) || 0;
                const speaking = isSelf ? !deviceState.isMuted && level > 15 : level > 15;

                return (
                  <div key={p.id} className="aspect-video w-full">
                    <ParticipantVideoTile
                      participant={p}
                      stream={stream}
                      isLocal={isSelf}
                      audioLevel={level}
                      isSpeaking={speaking}
                      isPinned={pinnedParticipantId === p.id}
                      reaction={activeReactionByPeer.get(p.id) || null}
                      onTogglePin={() =>
                        setPinnedParticipantId(pinnedParticipantId === p.id ? null : p.id)
                      }
                      isTeacherModerator={userRole === 'teacher'}
                      onMuteStudent={() => muteStudent(p.id)}
                      onRequestUnmute={() => requestStudentUnmute(p.id)}
                      onStopStudentCamera={() => turnOffStudentCamera(p.id)}
                      onBlockStudentMic={() => blockStudentMic(p.id, !p.micBlockedByHost)}
                      onBlockStudentCamera={() => blockStudentCamera(p.id, !p.cameraBlockedByHost)}
                      onRemoveStudent={() => removeAndBlockStudent(p.id)}
                      className="w-full h-full"
                    />
                  </div>
                );
              })}
            </div>
            {totalGridPages > 1 && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/70 border border-white/10 text-xs text-zinc-300">
                <button
                  type="button"
                  onClick={() => setGridPage((prev) => Math.max(0, prev - 1))}
                  disabled={safeGridPage === 0}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="tabular-nums">
                  Page {safeGridPage + 1} / {totalGridPages}
                </span>
                <button
                  type="button"
                  onClick={() => setGridPage((prev) => Math.min(totalGridPages - 1, prev + 1))}
                  disabled={safeGridPage >= totalGridPages - 1}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Google Meet style Solo Invite Corner Pill when alone */}
      {totalTileCount <= 1 && (
        <div className="absolute bottom-5 left-5 z-20 max-w-xs rounded-2xl bg-[#141519]/95 backdrop-blur-md border border-white/[0.1] p-4 shadow-2xl space-y-2.5">
          <div>
            <p className="text-sm font-medium text-white">
              {userRole === 'teacher' ? 'Your live class is ready' : 'Waiting for class to begin'}
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {userRole === 'teacher'
                ? 'Share this session link so students or co-instructors can join.'
                : 'You are connected and following your instructor automatically.'}
            </p>
          </div>
          {userRole === 'teacher' && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="w-full inline-flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold transition cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy joining link</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
