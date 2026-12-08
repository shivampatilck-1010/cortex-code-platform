'use client';

import React, { useRef, useEffect, useState } from 'react';
import { Participant, ParticipantReaction } from '@/types/classroom';
import { formatInitials } from '@/context/ClassroomContext';
import {
  Mic,
  MicOff,
  Pin,
  PinOff,
  Monitor,
  MonitorOff,
  Hand,
  Shield,
  ThumbsUp,
  Smile,
  HelpCircle,
  CheckCircle2,
  Video,
  VideoOff,
  UserX,
  Lock,
  PictureInPicture2,
} from 'lucide-react';

interface ParticipantVideoTileProps {
  participant: Participant;
  stream: MediaStream | null;
  isLocal: boolean;
  isScreenShare?: boolean;
  mirrorLocalVideo?: boolean;
  audioLevel?: number;
  isSpeaking?: boolean;
  isPinned?: boolean;
  pinLabel?: string;
  reaction?: ParticipantReaction | null;
  onTogglePin?: () => void;
  onMuteStudent?: () => void;
  onRequestUnmute?: () => void;
  onStopStudentCamera?: () => void;
  onStopStudentScreenShare?: () => void;
  onBlockStudentMic?: () => void;
  onBlockStudentCamera?: () => void;
  onRemoveStudent?: () => void;
  isTeacherModerator?: boolean;
  compact?: boolean;
  className?: string;
}

const ReactionBadgeIcon: React.FC<{ type: ParticipantReaction['type'] }> = ({ type }) => {
  if (type === 'approve') return <ThumbsUp className="w-3.5 h-3.5 text-amber-300" />;
  if (type === 'celebrate') return <Smile className="w-3.5 h-3.5 text-amber-300" />;
  if (type === 'question') return <HelpCircle className="w-3.5 h-3.5 text-sky-300" />;
  return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />;
};

const ParticipantVideoTileComponent: React.FC<ParticipantVideoTileProps> = ({
  participant,
  stream,
  isLocal,
  isScreenShare = false,
  mirrorLocalVideo = true,
  audioLevel = 0,
  isSpeaking = false,
  isPinned = false,
  pinLabel,
  reaction = null,
  onTogglePin,
  onMuteStudent,
  onRequestUnmute,
  onStopStudentCamera,
  onStopStudentScreenShare,
  onBlockStudentMic,
  onBlockStudentCamera,
  onRemoveStudent,
  isTeacherModerator = false,
  compact = false,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPipActive, setIsPipActive] = useState(false);

  const liveVideoTrack = stream
    ?.getVideoTracks()
    .find((t) => t.readyState === 'live' && t.enabled);

  const hasVideoTrack = Boolean(
    liveVideoTrack && (isScreenShare || !participant.isVideoOff)
  );

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const onEnterPip = () => setIsPipActive(true);
    const onLeavePip = () => setIsPipActive(false);
    videoEl.addEventListener('enterpictureinpicture', onEnterPip);
    videoEl.addEventListener('leavepictureinpicture', onLeavePip);
    return () => {
      videoEl.removeEventListener('enterpictureinpicture', onEnterPip);
      videoEl.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, []);

  const togglePictureInPicture = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || typeof document === 'undefined' || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement === videoEl) {
        await document.exitPictureInPicture();
      } else {
        await videoEl.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP gesture or browser policy rejections cleanly
    }
  };

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;

    if (stream && hasVideoTrack) {
      let didAttach = false;
      if (videoEl.srcObject !== stream) {
        videoEl.srcObject = stream;
        didAttach = true;
      }
      if ('disableRemotePlayback' in videoEl) {
        videoEl.disableRemotePlayback = true;
      }
      if (didAttach || videoEl.paused) {
        videoEl.play().catch(() => {});
      }
    } else if (videoEl.srcObject !== null) {
      videoEl.srcObject = null;
    }
  }, [stream, hasVideoTrack]);

  const showActivePulse = !isScreenShare && (isSpeaking || (audioLevel > 15 && !participant.isMuted));

  return (
    <div
      className={`relative rounded-2xl overflow-hidden bg-[#141519] border transition-all duration-200 select-none group flex flex-col items-center justify-center ${
        showActivePulse
          ? 'border-emerald-400/80 ring-1 ring-emerald-400/35'
          : isPinned
          ? 'border-amber-400/70 ring-1 ring-amber-400/35'
          : 'border-white/[0.08] hover:border-white/[0.16]'
      } ${className}`}
    >
      {/* Video Stream Element */}
      {hasVideoTrack ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full transition-opacity duration-200 ${
            isScreenShare
              ? 'object-contain bg-[#090A0D]'
              : `object-cover ${isLocal && mirrorLocalVideo ? '-scale-x-100' : ''}`
          }`}
        />
      ) : (
        /* Clean Avatar Placeholder (Google Meet Style) */
        <div className="flex flex-col items-center justify-center p-4 text-center space-y-2.5">
          <div
            className={`${
              compact ? 'w-11 h-11 text-sm' : 'w-16 h-16 sm:w-20 sm:h-20 text-xl'
            } rounded-full flex items-center justify-center font-semibold tracking-tight ${
              participant.role === 'teacher'
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                : 'bg-white/[0.07] text-zinc-100 border border-white/[0.1]'
            }`}
          >
            {formatInitials(participant.name)}
          </div>
          {!compact && (
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-zinc-200 truncate max-w-[160px]">
                {participant.name}
                {isLocal ? ' (You)' : ''}
              </p>
              <p className="text-[11px] text-zinc-500">
                {participant.role === 'teacher' ? 'Instructor' : 'Participant'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Top-Left Badges: Raised Hand & Live Reactions */}
      {(participant.isHandRaised || reaction) && (
        <div className="absolute top-3 left-3 z-10 flex items-center space-x-1.5">
          {participant.isHandRaised && !isScreenShare && (
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-400 text-black text-[11px] font-semibold shadow-lg">
              <Hand className="w-3.5 h-3.5" />
              {!compact && <span>Hand raised</span>}
            </div>
          )}
          {reaction && !isScreenShare && (
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-zinc-900/90 backdrop-blur-md border border-white/15 text-zinc-100 text-[11px] font-medium shadow-lg animate-fadeIn">
              <ReactionBadgeIcon type={reaction.type} />
              <span>{reaction.label}</span>
            </div>
          )}
        </div>
      )}

      {/* Top-Right Hover Toolbar (Pin & Host Quick Controls) */}
      <div
        className={`absolute top-3 right-3 flex items-center space-x-1.5 transition-opacity z-10 ${
          isPinned
            ? 'opacity-100'
            : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100'
        }`}
      >
        {isTeacherModerator && !isLocal && participant.role === 'student' && (isScreenShare || participant.isScreenSharing) && onStopStudentScreenShare && (
          <button
            type="button"
            onClick={onStopStudentScreenShare}
            className={`inline-flex items-center gap-1 rounded-full bg-red-600/90 hover:bg-red-500 border border-red-400/50 text-white transition cursor-pointer ${
              isScreenShare ? 'px-2.5 py-1 text-[11px] font-medium' : 'p-1.5'
            }`}
            title={`Stop ${participant.name}'s screen share`}
            aria-label={`Stop ${participant.name}'s screen share`}
          >
            <MonitorOff className="w-3.5 h-3.5" />
            {isScreenShare && <span>Stop Share</span>}
          </button>
        )}
        {isTeacherModerator && !isLocal && !isScreenShare && participant.role === 'student' && (
          <>
            {!participant.isMuted && onMuteStudent ? (
              <button
                type="button"
                onClick={onMuteStudent}
                className="p-1.5 rounded-full bg-black/70 hover:bg-red-500/80 border border-white/10 text-white transition cursor-pointer"
                title={`Mute ${participant.name}`}
              >
                <MicOff className="w-3.5 h-3.5" />
              </button>
            ) : participant.isMuted && onRequestUnmute ? (
              <button
                type="button"
                onClick={onRequestUnmute}
                className="p-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/10 text-zinc-200 hover:text-white transition cursor-pointer"
                title={`Ask ${participant.name} to unmute`}
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
            ) : null}

            {!participant.isVideoOff && onStopStudentCamera && (
              <button
                type="button"
                onClick={onStopStudentCamera}
                className="p-1.5 rounded-full bg-black/70 hover:bg-red-500/80 border border-white/10 text-white transition cursor-pointer"
                title={`Turn off ${participant.name}'s camera`}
              >
                <VideoOff className="w-3.5 h-3.5" />
              </button>
            )}

            {onBlockStudentMic && (
              <button
                type="button"
                onClick={onBlockStudentMic}
                className={`p-1.5 rounded-full border transition cursor-pointer ${
                  participant.micBlockedByHost
                    ? 'bg-red-500/80 border-red-400 text-white'
                    : 'bg-black/70 hover:bg-amber-500/80 border-white/10 text-zinc-200 hover:text-black'
                }`}
                title={participant.micBlockedByHost ? `Allow ${participant.name}'s mic` : `Block ${participant.name}'s mic`}
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}

            {onBlockStudentCamera && (
              <button
                type="button"
                onClick={onBlockStudentCamera}
                className={`p-1.5 rounded-full border transition cursor-pointer ${
                  participant.cameraBlockedByHost
                    ? 'bg-red-500/80 border-red-400 text-white'
                    : 'bg-black/70 hover:bg-amber-500/80 border-white/10 text-zinc-200 hover:text-black'
                }`}
                title={participant.cameraBlockedByHost ? `Allow ${participant.name}'s camera` : `Block ${participant.name}'s camera`}
              >
                <VideoOff className="w-3.5 h-3.5" />
              </button>
            )}

            {onRemoveStudent && (
              <button
                type="button"
                onClick={onRemoveStudent}
                className="p-1.5 rounded-full bg-black/70 hover:bg-red-600 border border-white/10 text-red-300 hover:text-white transition cursor-pointer"
                title={`Block & remove ${participant.name} from live class`}
              >
                <UserX className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}

        {hasVideoTrack && !isLocal && typeof document !== 'undefined' && document.pictureInPictureEnabled && (
          <button
            type="button"
            onClick={togglePictureInPicture}
            className={`p-1.5 rounded-full backdrop-blur-md border transition cursor-pointer ${
              isPipActive
                ? 'bg-sky-400 border-sky-300 text-black'
                : 'bg-black/70 hover:bg-black/90 border-white/10 text-white'
            }`}
            title={isPipActive ? 'Exit Picture-in-Picture' : 'Pop out Picture-in-Picture'}
            aria-label={isPipActive ? 'Exit Picture-in-Picture' : 'Pop out Picture-in-Picture'}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
        )}

        {onTogglePin && (
          <button
            type="button"
            onClick={onTogglePin}
            className={`p-1.5 rounded-full backdrop-blur-md border transition cursor-pointer ${
              isPinned
                ? 'bg-amber-400 border-amber-300 text-black'
                : 'bg-black/70 hover:bg-black/90 border-white/10 text-white'
            }`}
            title={isPinned ? `Unpin${pinLabel ? ` ${pinLabel}` : ''}` : `Pin ${pinLabel || 'to stage'}`}
          >
            {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Bottom Nameplate & Audio State */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none z-10">
        <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-white/[0.08] text-zinc-100 text-xs font-medium max-w-[85%]">
          {isScreenShare ? (
            <Monitor className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          ) : participant.role === 'teacher' ? (
            <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          ) : null}
          <span className="truncate">
            {isScreenShare ? `${participant.name} (Presenting)` : participant.name}
            {isLocal && !isScreenShare ? ' (You)' : ''}
          </span>
        </div>

        {!isScreenShare && (
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md border ${
              participant.isMuted
                ? 'bg-red-500/20 border-red-500/35 text-red-300'
                : showActivePulse
                ? 'bg-emerald-500/25 border-emerald-400/45 text-emerald-300'
                : 'bg-black/60 border-white/[0.08] text-zinc-300'
            }`}
            title={
              participant.micBlockedByHost
                ? 'Microphone blocked by host'
                : participant.isMuted
                ? 'Muted'
                : 'Microphone on'
            }
          >
            {participant.micBlockedByHost ? (
              <Lock className="w-3 h-3" />
            ) : participant.isMuted ? (
              <MicOff className="w-3.5 h-3.5" />
            ) : showActivePulse ? (
              <span className="flex items-end space-x-0.5 h-3">
                <span className="w-0.5 h-2 bg-emerald-300 rounded-full" />
                <span className="w-0.5 h-3 bg-emerald-300 rounded-full" />
                <span className="w-0.5 h-1.5 bg-emerald-300 rounded-full" />
              </span>
            ) : (
              <Mic className="w-3.5 h-3.5" />
            )}
          </div>
        )}
      </div>

      {!hasVideoTrack && !participant.isVideoOff && !isScreenShare && (
        <span className="sr-only">
          <Video className="w-3 h-3" />
        </span>
      )}
    </div>
  );
};

export const ParticipantVideoTile = React.memo(ParticipantVideoTileComponent);
