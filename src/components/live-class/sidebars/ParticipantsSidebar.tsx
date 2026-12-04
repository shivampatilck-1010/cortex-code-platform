'use client';

import React, { useState } from 'react';
import { useClassroom, formatInitials } from '@/context/ClassroomContext';
import {
  X,
  Users,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Hand,
  MonitorUp,
  VolumeX,
  Pin,
  PinOff,
  Shield,
  Lock,
  Unlock,
  Copy,
  Check,
} from 'lucide-react';

export const ParticipantsSidebar: React.FC = () => {
  const {
    classroomId,
    isParticipantsOpen,
    setIsParticipantsOpen,
    participants,
    currentUserId,
    userRole,
    session,
    pinnedParticipantId,
    setPinnedParticipantId,
    muteAllStudents,
    lowerAllHands,
    lowerHand,
    toggleStudentMicrophoneLock,
    toggleStudentCameraLock,
    toggleStudentScreenShareLock,
    muteStudent,
    turnOffStudentCamera,
    requestStudentUnmute,
    requestStudentCamera,
    showToast,
  } = useClassroom();

  const [copiedInvite, setCopiedInvite] = useState(false);

  if (!isParticipantsOpen) return null;

  const safeParticipants = (Array.isArray(participants) ? participants : []).filter(
    (p) => p.connectionStatus !== 'disconnected'
  );
  const raisedHands = safeParticipants.filter((p) => p.isHandRaised);
  const sortedParticipants = [...safeParticipants].sort((a, b) => {
    if (a.isHandRaised !== b.isHandRaised) return a.isHandRaised ? -1 : 1;
    if (a.role !== b.role) return a.role === 'teacher' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const handleCopyInvite = async () => {
    try {
      const code = classroomId || session.id || 'session';
      await navigator.clipboard.writeText(
        `${window.location.origin}/classroom/${encodeURIComponent(code)}/live/session_main`
      );
      setCopiedInvite(true);
      showToast('Invite link copied');
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      showToast('Failed to copy link');
    }
  };

  return (
    <aside
      className="w-80 md:w-96 border-l border-white/[0.08] bg-[#0B0C0E] flex flex-col h-full z-20 select-none shrink-0"
      aria-label="People in this call"
    >
      {/* Header */}
      <div className="h-12 border-b border-white/[0.08] px-4 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Users className="w-4 h-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-white">
            People ({safeParticipants.length})
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setIsParticipantsOpen(false)}
          className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
          aria-label="Close People list"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Add / Invite Action */}
      <div className="p-3 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={handleCopyInvite}
          className="w-full inline-flex items-center justify-center space-x-2 py-2 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 transition cursor-pointer"
        >
          {copiedInvite ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">Invite link copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
              <span>Copy joining link</span>
            </>
          )}
        </button>
      </div>

      {/* Host Moderation Strip (Instructor Only) */}
      {userRole === 'teacher' && (
        <div className="p-3 border-b border-white/[0.06] space-y-2">
          <p className="text-[11px] font-medium text-zinc-400">Host controls</p>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={muteAllStudents}
              className="flex-1 inline-flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 text-[11px] font-medium transition cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5 text-red-400" />
              <span>Mute all</span>
            </button>
            <button
              type="button"
              onClick={lowerAllHands}
              disabled={raisedHands.length === 0}
              className="flex-1 inline-flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] disabled:opacity-40 text-zinc-200 text-[11px] font-medium transition cursor-pointer"
            >
              <Hand className="w-3.5 h-3.5 text-amber-400" />
              <span>Lower hands</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px]">
            <button
              type="button"
              onClick={toggleStudentMicrophoneLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentMicrophone
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
            >
              {session.permissions.allowStudentMicrophone ? (
                <Unlock className="w-3 h-3 text-emerald-400" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>Mic</span>
            </button>

            <button
              type="button"
              onClick={toggleStudentCameraLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentCamera
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
            >
              {session.permissions.allowStudentCamera ? (
                <Unlock className="w-3 h-3 text-emerald-400" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>Cam</span>
            </button>

            <button
              type="button"
              onClick={toggleStudentScreenShareLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentScreenShare
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
            >
              {session.permissions.allowStudentScreenShare ? (
                <Unlock className="w-3 h-3 text-emerald-400" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>Share</span>
            </button>
          </div>
        </div>
      )}

      {/* Raised Hands Queue */}
      {raisedHands.length > 0 && (
        <div className="p-3 border-b border-white/[0.06] bg-amber-400/[0.04] space-y-2">
          <p className="text-[11px] font-medium text-amber-300">
            Raised hands ({raisedHands.length})
          </p>
          <div className="space-y-1.5">
            {raisedHands.map((p) => (
              <div key={`hand-${p.id}`} className="flex items-center justify-between text-xs">
                <span className="text-zinc-200 truncate">{p.name}</span>
                {userRole === 'teacher' && (
                  <button
                    type="button"
                    onClick={() => lowerHand(p.id)}
                    className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                  >
                    Lower
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Participant List */}
      <div className="flex-1 overflow-y-auto p-3 divide-y divide-white/[0.05]">
        {sortedParticipants.map((p) => {
          const isSelf = p.id === currentUserId;
          const isPinned = pinnedParticipantId === p.id;
          return (
            <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                    p.role === 'teacher'
                      ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                      : 'bg-white/[0.08] text-zinc-200'
                  }`}
                >
                  {formatInitials(p.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-100 truncate">
                    {p.name}
                    {isSelf ? ' (You)' : ''}
                  </p>
                  <p className="text-[11px] text-zinc-500 flex items-center space-x-1">
                    {p.role === 'teacher' && <Shield className="w-3 h-3 text-amber-400" />}
                    <span>{p.role === 'teacher' ? 'Meeting host' : 'Participant'}</span>
                    {p.isScreenSharing && <span className="text-sky-400">· Presenting</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1 shrink-0">
                {p.isHandRaised && <Hand className="w-3.5 h-3.5 text-amber-400 mr-0.5" />}
                {p.isScreenSharing && <MonitorUp className="w-3.5 h-3.5 text-sky-400 mr-0.5" />}

                {userRole === 'teacher' && !isSelf && p.role === 'student' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => (p.isMuted ? requestStudentUnmute(p.id) : muteStudent(p.id))}
                      className="p-1.5 rounded-full hover:bg-white/[0.08] transition cursor-pointer"
                      title={p.isMuted ? `Ask ${p.name} to unmute` : `Mute ${p.name}`}
                    >
                      {p.isMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        p.isVideoOff ? requestStudentCamera(p.id) : turnOffStudentCamera(p.id)
                      }
                      className="p-1.5 rounded-full hover:bg-white/[0.08] transition cursor-pointer"
                      title={p.isVideoOff ? `Ask ${p.name} for camera` : `Stop ${p.name}'s camera`}
                    >
                      {p.isVideoOff ? (
                        <VideoOff className="w-3.5 h-3.5 text-zinc-500" />
                      ) : (
                        <Video className="w-3.5 h-3.5 text-zinc-200" />
                      )}
                    </button>
                  </>
                ) : (
                  <span className="p-1">
                    {p.isMuted ? (
                      <MicOff className="w-3.5 h-3.5 text-red-400" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setPinnedParticipantId(isPinned ? null : p.id)}
                  className={`p-1.5 rounded-full hover:bg-white/[0.08] transition cursor-pointer ${
                    isPinned ? 'text-amber-400' : 'text-zinc-500 hover:text-white'
                  }`}
                  title={isPinned ? 'Unpin' : 'Pin to stage'}
                >
                  {isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
};
