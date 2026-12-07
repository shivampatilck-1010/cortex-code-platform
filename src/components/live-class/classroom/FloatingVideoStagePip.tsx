'use client';

import React, { useMemo, useState } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { ParticipantVideoTile } from '../modules/meeting/ParticipantVideoTile';
import { Participant } from '@/types/classroom';
import { Maximize2, Minimize2, Video } from 'lucide-react';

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

  const focusEntry = useMemo(() => {
    for (const [peerId, sStream] of remoteScreenStreams.entries()) {
      if (sStream.getVideoTracks().some((t) => t.readyState === 'live')) {
        const peer = safeParticipants.find((p) => p.id === peerId);
        if (peer) {
          return { participant: peer, stream: sStream, isLocal: false, isScreenShare: true };
        }
      }
    }

    if (deviceState.isScreenSharing && screenShareStream) {
      return {
        participant: selfParticipant,
        stream: screenShareStream,
        isLocal: true,
        isScreenShare: true,
      };
    }

    if (activeSpeakerId && activeSpeakerId !== currentUserId) {
      const speaker = safeParticipants.find((p) => p.id === activeSpeakerId);
      if (speaker) {
        return {
          participant: speaker,
          stream: remoteStreams.get(speaker.id) || null,
          isLocal: false,
          isScreenShare: false,
        };
      }
    }

    const remoteInstructor = safeParticipants.find(
      (p) => p.id !== currentUserId && p.role === 'teacher'
    );
    const firstRemote = remoteInstructor || safeParticipants.find((p) => p.id !== currentUserId);
    if (firstRemote) {
      return {
        participant: firstRemote,
        stream: remoteStreams.get(firstRemote.id) || null,
        isLocal: false,
        isScreenShare: false,
      };
    }

    return {
      participant: selfParticipant,
      stream: localVideoStream,
      isLocal: true,
      isScreenShare: false,
    };
  }, [
    remoteScreenStreams,
    safeParticipants,
    deviceState.isScreenSharing,
    screenShareStream,
    selfParticipant,
    activeSpeakerId,
    currentUserId,
    remoteStreams,
    localVideoStream,
  ]);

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
        compact={true}
        className="w-full h-full border-none rounded-none"
      />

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
