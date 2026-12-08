'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { ParticipantVideoTile } from './ParticipantVideoTile';
import { resolveStageFocus, StagePresentationEntry } from './stage-utils';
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
  MonitorOff,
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
    stopStudentScreenShare,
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
    pinnedTarget,
    setPinnedTarget,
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

  const stageResolution = useMemo(
    () =>
      resolveStageFocus({
        selfParticipant,
        remoteParticipants,
        allParticipants: allMeetingParticipants,
        deviceState,
        localCameraStream: localVideoStream,
        localScreenStream: screenShareStream,
        remoteCameraStreams: remoteStreams,
        remoteScreenStreams,
        pinnedTarget,
        pinnedParticipantId,
        activeSpeakerId: contextActiveSpeakerId,
        viewMode,
      }),
    [
      selfParticipant,
      remoteParticipants,
      allMeetingParticipants,
      deviceState,
      localVideoStream,
      screenShareStream,
      remoteStreams,
      remoteScreenStreams,
      pinnedTarget,
      pinnedParticipantId,
      contextActiveSpeakerId,
      viewMode,
    ]
  );

  const prevPresentationCountRef = useRef(0);
  useEffect(() => {
    const count = stageResolution.presentations.length;
    if (prevPresentationCountRef.current === 0 && count > 0 && viewMode === 'grid') {
      setViewMode('auto');
    }
    prevPresentationCountRef.current = count;
  }, [stageResolution.presentations.length, viewMode]);

  useEffect(() => {
    if (stageResolution.pinnedIsStale && (pinnedTarget || pinnedParticipantId)) {
      setPinnedTarget(null);
    }
  }, [stageResolution.pinnedIsStale, pinnedTarget, pinnedParticipantId, setPinnedTarget]);

  const presentations = stageResolution.presentations;
  const primaryFocus = stageResolution.primary;
  const isPresenting = presentations.length > 0;
  const useStageLayout = stageResolution.useStageLayout;

  type GridTileItem =
    | { kind: 'screen'; entry: StagePresentationEntry }
    | { kind: 'camera'; participant: Participant };

  const allGridItems: GridTileItem[] = useMemo(() => {
    const screenTiles: GridTileItem[] = presentations.map((entry) => ({ kind: 'screen', entry }));
    const cameraTiles: GridTileItem[] = allMeetingParticipants.map((participant) => ({
      kind: 'camera',
      participant,
    }));
    return [...screenTiles, ...cameraTiles];
  }, [presentations, allMeetingParticipants]);

  const totalGridPages = Math.max(1, Math.ceil(allGridItems.length / GRID_PAGE_SIZE));
  const safeGridPage = Math.min(gridPage, totalGridPages - 1);
  const visibleGridItems = useMemo(() => {
    if (allGridItems.length <= GRID_PAGE_SIZE) return allGridItems;
    const start = safeGridPage * GRID_PAGE_SIZE;
    return allGridItems.slice(start, start + GRID_PAGE_SIZE);
  }, [allGridItems, safeGridPage]);

  const activeError =
    deviceState.cameraError || deviceState.microphoneError || deviceState.screenShareError;
  const showErrorBanner = Boolean(activeError && activeError !== dismissedError);

  const totalTileCount = allMeetingParticipants.length + presentations.length;

  const gridLayoutClass = useMemo(() => {
    const count = visibleGridItems.length;
    if (count <= 1) return 'grid-cols-1 max-w-4xl';
    if (count === 2) return 'grid-cols-1 md:grid-cols-2 max-w-6xl';
    if (count <= 4) return 'grid-cols-1 sm:grid-cols-2 max-w-5xl';
    if (count <= 6) return 'grid-cols-2 lg:grid-cols-3 max-w-6xl';
    if (count <= 9) return 'grid-cols-2 md:grid-cols-3 max-w-6xl';
    return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4 max-w-7xl';
  }, [visibleGridItems.length]);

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

        {(pinnedTarget || pinnedParticipantId) && (
          <button
            type="button"
            onClick={() => setPinnedTarget(null)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/10 text-amber-300 text-xs font-medium backdrop-blur-md transition cursor-pointer"
          >
            <PinOff className="w-3.5 h-3.5" />
            <span>Unpin</span>
          </button>
        )}

        <div className="inline-flex items-center p-0.5 rounded-full bg-black/65 backdrop-blur-md border border-white/10">
          <button
            type="button"
            onClick={() => {
              setPinnedTarget(null);
              setViewMode('grid');
            }}
            className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              !useStageLayout
                ? 'bg-white/[0.14] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
            title="Gallery Grid"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Grid ({allGridItems.length})</span>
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

      {/* Multi-Presenter Switcher Strip (lets anyone switch/pin among concurrent screen shares without stopping theirs) */}
      {presentations.length > 0 && (
        <div className="mb-2.5 flex items-center gap-2 overflow-x-auto pb-0.5 pr-44 sm:pr-56 shrink-0 z-10">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-[11px] font-semibold text-sky-300 shrink-0">
            <MonitorUp className="w-3.5 h-3.5" />
            <span>
              {presentations.length} {presentations.length === 1 ? 'Screen' : 'Screens'} Active
            </span>
          </span>
          {presentations.map((entry) => {
            const isActivePrimary = primaryFocus.key === entry.key && useStageLayout;
            return (
              <div
                key={entry.key}
                className={`inline-flex items-center rounded-full border text-xs transition shrink-0 ${
                  isActivePrimary
                    ? 'bg-sky-500/20 border-sky-400/60 text-white font-semibold'
                    : 'bg-black/65 border-white/10 text-zinc-300 hover:text-white hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPinnedTarget({ participantId: entry.participant.id, media: 'screen' });
                    if (viewMode === 'grid') setViewMode('auto');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 cursor-pointer"
                  title={`Focus and pin ${entry.participant.name}'s screen`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isActivePrimary ? 'bg-sky-400' : 'bg-zinc-500'
                    }`}
                  />
                  <span className="max-w-[160px] truncate">
                    {entry.isLocal ? 'Your Screen' : `${entry.participant.name}'s Screen`}
                  </span>
                </button>
                {userRole === 'teacher' && !entry.isLocal && entry.participant.role === 'student' && (
                  <button
                    type="button"
                    onClick={() => stopStudentScreenShare(entry.participant.id)}
                    className="pr-2.5 pl-1 py-1 text-red-400 hover:text-red-300 cursor-pointer"
                    title={`Stop ${entry.participant.name}'s screen share`}
                    aria-label={`Stop ${entry.participant.name}'s screen share`}
                  >
                    <MonitorOff className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Main Google Meet Canvas */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {useStageLayout ? (
          <div className="flex-1 flex flex-col lg:flex-row gap-3.5 h-full overflow-hidden">
            {/* Primary Focus / Screen Share Stage */}
            <div className="flex-1 flex flex-col h-full rounded-2xl overflow-hidden bg-[#111216] border border-white/[0.08] relative">
              {primaryFocus.isScreenShare ? (
                <>
                  <ParticipantVideoTile
                    participant={primaryFocus.participant}
                    stream={primaryFocus.stream}
                    isLocal={primaryFocus.isLocal}
                    isScreenShare={true}
                    isPinned={primaryFocus.reason === 'pinned-screen'}
                    pinLabel="screen"
                    onTogglePin={() =>
                      setPinnedTarget(
                        primaryFocus.reason === 'pinned-screen'
                          ? null
                          : { participantId: primaryFocus.participant.id, media: 'screen' }
                      )
                    }
                    isTeacherModerator={userRole === 'teacher'}
                    onStopStudentScreenShare={
                      !primaryFocus.isLocal && primaryFocus.participant.role === 'student'
                        ? () => stopStudentScreenShare(primaryFocus.participant.id)
                        : undefined
                    }
                    className="w-full h-full border-none rounded-none"
                  />
                  <div className="absolute top-4 left-4 z-20 inline-flex items-center space-x-2.5 bg-black/75 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-xs text-white">
                    <MonitorUp className="w-3.5 h-3.5 text-sky-400" />
                    <span>
                      {primaryFocus.isLocal
                        ? 'You are presenting your screen'
                        : `${primaryFocus.participant.name} is presenting`}
                    </span>
                    {primaryFocus.isLocal && (
                      <button
                        type="button"
                        onClick={stopScreenShare}
                        className="px-2.5 py-0.5 rounded-full bg-red-500 hover:bg-red-400 text-white text-[11px] font-semibold transition cursor-pointer"
                      >
                        Stop
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <ParticipantVideoTile
                  participant={primaryFocus.participant}
                  stream={primaryFocus.stream}
                  isLocal={primaryFocus.isLocal}
                  mirrorLocalVideo={deviceState.mirrorSelfView ?? true}
                  audioLevel={
                    primaryFocus.isLocal
                      ? deviceState.audioLevel
                      : remoteAudioLevels.get(primaryFocus.participant.id) || 0
                  }
                  isSpeaking={
                    primaryFocus.isLocal
                      ? !deviceState.isMuted && deviceState.audioLevel > 15
                      : (remoteAudioLevels.get(primaryFocus.participant.id) || 0) > 15
                  }
                  isPinned={primaryFocus.reason === 'pinned-camera'}
                  pinLabel="camera"
                  reaction={activeReactionByPeer.get(primaryFocus.participant.id) || null}
                  onTogglePin={() =>
                    setPinnedTarget(
                      primaryFocus.reason === 'pinned-camera'
                        ? null
                        : { participantId: primaryFocus.participant.id, media: 'camera' }
                    )
                  }
                  isTeacherModerator={userRole === 'teacher'}
                  onMuteStudent={() => muteStudent(primaryFocus.participant.id)}
                  onRequestUnmute={() => requestStudentUnmute(primaryFocus.participant.id)}
                  onStopStudentCamera={() => turnOffStudentCamera(primaryFocus.participant.id)}
                  onStopStudentScreenShare={() => stopStudentScreenShare(primaryFocus.participant.id)}
                  onBlockStudentMic={() =>
                    blockStudentMic(primaryFocus.participant.id, !primaryFocus.participant.micBlockedByHost)
                  }
                  onBlockStudentCamera={() =>
                    blockStudentCamera(primaryFocus.participant.id, !primaryFocus.participant.cameraBlockedByHost)
                  }
                  onRemoveStudent={() => removeAndBlockStudent(primaryFocus.participant.id)}
                  className="w-full h-full border-none rounded-none"
                />
              )}
            </div>

            {/* Right Filmstrip Rail (Other Screen Shares + Participant Cameras) */}
            {(isPresenting || allMeetingParticipants.length > 1) && (
              <div className="lg:w-72 flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto shrink-0 pb-1 lg:pb-0">
                {presentations
                  .filter((entry) => entry.key !== primaryFocus.key)
                  .map((entry) => (
                    <ParticipantVideoTile
                      key={entry.key}
                      participant={entry.participant}
                      stream={entry.stream}
                      isLocal={entry.isLocal}
                      isScreenShare={true}
                      isPinned={
                        pinnedTarget?.participantId === entry.participant.id &&
                        pinnedTarget?.media === 'screen'
                      }
                      pinLabel="screen"
                      onTogglePin={() => {
                        setPinnedTarget({ participantId: entry.participant.id, media: 'screen' });
                        if (viewMode === 'grid') setViewMode('auto');
                      }}
                      isTeacherModerator={userRole === 'teacher'}
                      onStopStudentScreenShare={
                        !entry.isLocal && entry.participant.role === 'student'
                          ? () => stopStudentScreenShare(entry.participant.id)
                          : undefined
                      }
                      compact={true}
                      className="h-32 w-56 lg:w-full lg:h-40 shrink-0"
                    />
                  ))}

                {allMeetingParticipants.map((p) => {
                  const isSelf = p.id === selfParticipant.id;
                  if (primaryFocus.key === `${p.id}:camera`) return null;

                  const stream = isSelf ? localVideoStream : remoteStreams.get(p.id) || null;
                  const level = isSelf ? deviceState.audioLevel : remoteAudioLevels.get(p.id) || 0;
                  const speaking = isSelf ? !deviceState.isMuted && level > 15 : level > 15;
                  const isCamPinned =
                    pinnedTarget?.participantId === p.id && pinnedTarget?.media === 'camera';

                  return (
                    <ParticipantVideoTile
                      key={p.id}
                      participant={p}
                      stream={stream}
                      isLocal={isSelf}
                      mirrorLocalVideo={deviceState.mirrorSelfView ?? true}
                      audioLevel={level}
                      isSpeaking={speaking}
                      isPinned={isCamPinned}
                      pinLabel="camera"
                      reaction={activeReactionByPeer.get(p.id) || null}
                      onTogglePin={() => {
                        setPinnedTarget(isCamPinned ? null : { participantId: p.id, media: 'camera' });
                        if (!isCamPinned && viewMode === 'grid') setViewMode('auto');
                      }}
                      isTeacherModerator={userRole === 'teacher'}
                      onMuteStudent={() => muteStudent(p.id)}
                      onRequestUnmute={() => requestStudentUnmute(p.id)}
                      onStopStudentCamera={() => turnOffStudentCamera(p.id)}
                      onStopStudentScreenShare={() => stopStudentScreenShare(p.id)}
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
          /* Adaptive Google Meet Grid (all active screen shares + participant cameras, paginated) */
          <div className="flex-1 w-full h-full overflow-y-auto flex flex-col items-center justify-center p-1 sm:p-3 gap-3">
            <div className={`w-full grid gap-3.5 auto-rows-fr ${gridLayoutClass}`}>
              {visibleGridItems.map((item) => {
                if (item.kind === 'screen') {
                  const entry = item.entry;
                  return (
                    <div key={entry.key} className="aspect-video w-full">
                      <ParticipantVideoTile
                        participant={entry.participant}
                        stream={entry.stream}
                        isLocal={entry.isLocal}
                        isScreenShare={true}
                        isPinned={
                          pinnedTarget?.participantId === entry.participant.id &&
                          pinnedTarget?.media === 'screen'
                        }
                        pinLabel="screen"
                        onTogglePin={() => {
                          setPinnedTarget({ participantId: entry.participant.id, media: 'screen' });
                          setViewMode('auto');
                        }}
                        isTeacherModerator={userRole === 'teacher'}
                        onStopStudentScreenShare={
                          !entry.isLocal && entry.participant.role === 'student'
                            ? () => stopStudentScreenShare(entry.participant.id)
                            : undefined
                        }
                        className="w-full h-full"
                      />
                    </div>
                  );
                }

                const p = item.participant;
                const isSelf = p.id === selfParticipant.id;
                const stream = isSelf ? localVideoStream : remoteStreams.get(p.id) || null;
                const level = isSelf ? deviceState.audioLevel : remoteAudioLevels.get(p.id) || 0;
                const speaking = isSelf ? !deviceState.isMuted && level > 15 : level > 15;
                const isCamPinned =
                  pinnedTarget?.participantId === p.id && pinnedTarget?.media === 'camera';

                return (
                  <div key={p.id} className="aspect-video w-full">
                    <ParticipantVideoTile
                      participant={p}
                      stream={stream}
                      isLocal={isSelf}
                      mirrorLocalVideo={deviceState.mirrorSelfView ?? true}
                      audioLevel={level}
                      isSpeaking={speaking}
                      isPinned={isCamPinned}
                      pinLabel="camera"
                      reaction={activeReactionByPeer.get(p.id) || null}
                      onTogglePin={() => {
                        setPinnedTarget(isCamPinned ? null : { participantId: p.id, media: 'camera' });
                        setViewMode('auto');
                      }}
                      isTeacherModerator={userRole === 'teacher'}
                      onMuteStudent={() => muteStudent(p.id)}
                      onRequestUnmute={() => requestStudentUnmute(p.id)}
                      onStopStudentCamera={() => turnOffStudentCamera(p.id)}
                      onStopStudentScreenShare={() => stopStudentScreenShare(p.id)}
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
