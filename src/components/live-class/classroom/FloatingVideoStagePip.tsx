'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { ParticipantVideoTile } from '../modules/meeting/ParticipantVideoTile';
import { resolveStageFocus } from '../modules/meeting/stage-utils';
import { Participant } from '@/types/classroom';
import { Maximize2, Minimize2, MonitorUp, PinOff, Video } from 'lucide-react';

/**
 * Floating Picture-in-Picture video pod shown when working inside
 * Code Studio, Whiteboard, Slides, Labs, or Files during a live class.
 */
export const FloatingVideoStagePip: React.FC = () => {
  const {
    hasJoinedCall,
    activeModule,
    setActiveModule,
    participants,
    currentUserId,
    currentUserName,
    currentUserEmail,
    userRole,
    deviceState,
    localVideoStream,
    screenShareStream,
    remoteStreams,
    remoteScreenStreams,
    remoteAudioLevels,
    activeSpeakerId,
    pinnedParticipantId,
    pinnedTarget,
    setPinnedTarget,
    isChatOpen,
    isParticipantsOpen,
  } = useClassroom();

  const [isMinimized, setIsMinimized] = useState(false);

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
      currentModule: activeModule,
      connectionStatus: 'connected',
    }),
    [currentUserId, currentUserName, currentUserEmail, userRole, deviceState, activeModule]
  );

  const stageFocus = useMemo(
    () =>
      resolveStageFocus({
        selfParticipant,
        remoteParticipants: safeParticipants.filter((p) => p.id !== selfParticipant.id),
        allParticipants: safeParticipants,
        deviceState,
        localCameraStream: localVideoStream,
        localScreenStream: screenShareStream,
        remoteCameraStreams: remoteStreams,
        remoteScreenStreams,
        pinnedTarget,
        pinnedParticipantId,
        activeSpeakerId,
        viewMode: 'auto',
        preferRemoteScreenOverLocal: true,
      }),
    [
      selfParticipant,
      safeParticipants,
      deviceState,
      localVideoStream,
      screenShareStream,
      remoteStreams,
      remoteScreenStreams,
      pinnedTarget,
      pinnedParticipantId,
      activeSpeakerId,
    ]
  );

  useEffect(() => {
    if (stageFocus.pinnedIsStale && (pinnedTarget || pinnedParticipantId)) {
      setPinnedTarget(null);
    }
  }, [stageFocus.pinnedIsStale, pinnedTarget, pinnedParticipantId, setPinnedTarget]);

  const focusEntry = stageFocus.primary;

  const activePresenterIndex = useMemo(() => {
    if (stageFocus.presentations.length === 0) return -1;
    return stageFocus.presentations.findIndex((p) => p.key === focusEntry.key);
  }, [stageFocus.presentations, focusEntry.key]);

  const cyclePresenter = () => {
    if (stageFocus.presentations.length <= 1) return;
    const nextIdx =
      activePresenterIndex >= 0
        ? (activePresenterIndex + 1) % stageFocus.presentations.length
        : 0;
    const next = stageFocus.presentations[nextIdx];
    setPinnedTarget({ participantId: next.participant.id, media: 'screen' });
  };

  if (!hasJoinedCall || activeModule === 'meeting') return null;

  const hasSidebar = isChatOpen || isParticipantsOpen;
  const rightOffsetClass = hasSidebar ? 'right-4 md:right-[25rem]' : 'right-4';

  if (isMinimized) {
    return (
      <div className={`fixed bottom-24 ${rightOffsetClass} z-30 flex items-center space-x-2`}>
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-full bg-[#141519]/95 hover:bg-[#1C1E24] border border-white/[0.12] text-xs font-medium text-zinc-200 shadow-2xl backdrop-blur-md transition cursor-pointer"
        >
          <Video className="w-3.5 h-3.5 text-emerald-400" />
          <span>{focusEntry.participant.name}</span>
          <Maximize2 className="w-3 h-3 text-zinc-400" />
        </button>
      </div>
    );
  }

  const audioLevel = focusEntry.isLocal
    ? deviceState.audioLevel
    : remoteAudioLevels.get(focusEntry.participant.id) || 0;

  return (
    <div
      className={`fixed bottom-24 ${rightOffsetClass} z-30 w-56 sm:w-64 aspect-video rounded-2xl overflow-hidden shadow-2xl border border-white/[0.12] bg-[#141519] group transition-all`}
    >
      <ParticipantVideoTile
        participant={focusEntry.participant}
        stream={focusEntry.stream}
        isLocal={focusEntry.isLocal}
        isScreenShare={focusEntry.isScreenShare}
        audioLevel={audioLevel}
        isSpeaking={!focusEntry.participant.isMuted && audioLevel > 15}
        isPinned={focusEntry.reason === 'pinned-screen' || focusEntry.reason === 'pinned-camera'}
        mirrorLocalVideo={deviceState.mirrorSelfView ?? true}
        compact={true}
        className="w-full h-full border-none rounded-none"
      />

      {(stageFocus.presentations.length > 1 || focusEntry.reason === 'pinned-screen' || focusEntry.reason === 'pinned-camera') && (
        <div className="absolute top-2 left-2 z-20 flex items-center gap-1">
          {stageFocus.presentations.length > 1 && (
            <button
              type="button"
              onClick={cyclePresenter}
              className="flex items-center gap-1 px-2 py-1 rounded-full bg-indigo-600/85 hover:bg-indigo-500 text-[10px] font-semibold text-white border border-white/15 transition cursor-pointer"
              title="Switch active screen share"
            >
              <MonitorUp className="w-3 h-3" />
              <span>
                {activePresenterIndex >= 0 ? activePresenterIndex + 1 : 1}/{stageFocus.presentations.length}
              </span>
            </button>
          )}
          {(focusEntry.reason === 'pinned-screen' || focusEntry.reason === 'pinned-camera') && (
            <button
              type="button"
              onClick={() => setPinnedTarget(null)}
              className="p-1 rounded-full bg-amber-500/85 hover:bg-amber-400 text-black border border-white/10 transition cursor-pointer"
              title="Unpin feed"
              aria-label="Unpin feed"
            >
              <PinOff className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      <div className="absolute top-2 right-2 z-20 flex items-center space-x-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => setActiveModule('meeting')}
          className="px-2 py-1 rounded-full bg-black/75 hover:bg-black text-[11px] font-medium text-white border border-white/10 transition cursor-pointer"
          title="Return to Stage & Video"
        >
          Expand Stage
        </button>
        <button
          type="button"
          onClick={() => setIsMinimized(true)}
          className="p-1 rounded-full bg-black/75 hover:bg-black text-zinc-300 hover:text-white border border-white/10 transition cursor-pointer"
          title="Minimize video"
          aria-label="Minimize video"
        >
          <Minimize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
