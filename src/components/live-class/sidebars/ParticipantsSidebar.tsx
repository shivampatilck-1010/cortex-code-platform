'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  MonitorOff,
  VolumeX,
  Pin,
  PinOff,
  Shield,
  Lock,
  Unlock,
  Copy,
  Check,
  UserX,
  MessageSquareOff,
  MessageSquare,
  Download,
  Search,
} from 'lucide-react';
import type { Participant } from '@/types/classroom';
import { copyTextSafely } from '@/lib/classroom/clipboard';
import { downloadCsvFile } from '@/lib/classroom/csv';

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
    pinnedTarget,
    setPinnedTarget,
    muteAllStudents,
    turnOffAllStudentCameras,
    lowerAllHands,
    lowerHand,
    toggleStudentMicrophoneLock,
    toggleStudentCameraLock,
    toggleStudentChatLock,
    toggleStudentScreenShareLock,
    toggleMultipleScreenSharesLock,
    muteStudent,
    turnOffStudentCamera,
    stopStudentScreenShare,
    requestStudentUnmute,
    requestStudentCamera,
    blockStudentMic,
    blockStudentCamera,
    removeAndBlockStudent,
    getAttendanceSnapshot,
    showToast,
  } = useClassroom();

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [confirmRemoveTarget, setConfirmRemoveTarget] = useState<Participant | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const copiedInviteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copiedInviteTimerRef.current) clearTimeout(copiedInviteTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!confirmRemoveTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmRemoveTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmRemoveTarget]);

  if (!isParticipantsOpen) return null;

  const safeParticipants = (Array.isArray(participants) ? participants : []).filter(
    (p) => p.connectionStatus !== 'disconnected'
  );
  const raisedHands = safeParticipants.filter((p) => p.isHandRaised);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const sortedParticipants = [...safeParticipants]
    .filter((p) =>
      !normalizedSearch
        ? true
        : p.name.toLowerCase().includes(normalizedSearch) ||
          (p.email && p.email.toLowerCase().includes(normalizedSearch))
    )
    .sort((a, b) => {
      if (a.isHandRaised !== b.isHandRaised) return a.isHandRaised ? -1 : 1;
      if (a.role !== b.role) return a.role === 'teacher' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  const handleCopyInvite = async () => {
    const code = classroomId || session.id || 'session';
    const url = `${window.location.origin}/classroom/${encodeURIComponent(code)}/live/session_main`;
    const ok = await copyTextSafely(url);
    if (ok) {
      setCopiedInvite(true);
      showToast('Invite link copied');
      if (copiedInviteTimerRef.current) clearTimeout(copiedInviteTimerRef.current);
      copiedInviteTimerRef.current = setTimeout(() => setCopiedInvite(false), 2000);
    } else {
      showToast('Failed to copy link');
    }
  };

  const handleExportAttendanceCsv = () => {
    const records = getAttendanceSnapshot();
    if (records.length === 0) {
      showToast('No attendance records captured yet');
      return;
    }
    const header = ['Name', 'Email', 'Role', 'Joined At', 'Last Seen At', 'Duration (mins)'];
    const rows = records.map((r) => [
      r.name,
      r.email || '',
      r.role,
      new Date(r.joinedAt).toISOString(),
      new Date(r.lastSeenAt).toISOString(),
      Math.max(1, Math.round((r.lastSeenAt - r.joinedAt) / 60000)),
    ]);
    const code = (classroomId || session.courseCode || 'session').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadCsvFile(`attendance_${code}_${new Date().toISOString().slice(0, 10)}.csv`, header, rows);
    showToast(`Exported attendance for ${records.length} participant${records.length === 1 ? '' : 's'}`);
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

      {/* Add / Invite & Attendance Export (Instructor Only) */}
      {userRole === 'teacher' && (
        <div className="p-3 border-b border-white/[0.06] flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="flex-1 inline-flex items-center justify-center space-x-1.5 py-2 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-200 transition cursor-pointer"
          >
            {copiedInvite ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copied link</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                <span>Copy link</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportAttendanceCsv}
            className="inline-flex items-center justify-center space-x-1.5 py-2 px-3 rounded-full bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/25 text-xs font-medium text-amber-200 transition cursor-pointer"
            title="Download live attendance CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Attendance</span>
          </button>
        </div>
      )}

      {/* Search Filter for Larger Classes */}
      {safeParticipants.length >= 4 && (
        <div className="px-3 pt-2.5 pb-1">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter participants..."
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-0.5 rounded-full text-zinc-500 hover:text-zinc-200 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Clear participant filter"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Host Moderation Strip (Instructor Only) */}
      {userRole === 'teacher' && (
        <div className="p-3 border-b border-white/[0.06] space-y-2">
          <p className="text-[11px] font-medium text-zinc-400">Host controls</p>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={muteAllStudents}
              className="inline-flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 text-[11px] font-medium transition cursor-pointer"
              title="Mute all students"
            >
              <VolumeX className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="truncate">Mute all</span>
            </button>
            <button
              type="button"
              onClick={turnOffAllStudentCameras}
              className="inline-flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 text-[11px] font-medium transition cursor-pointer"
              title="Stop all student cameras"
            >
              <VideoOff className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="truncate">Stop cams</span>
            </button>
            <button
              type="button"
              onClick={lowerAllHands}
              disabled={raisedHands.length === 0}
              className="inline-flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] disabled:opacity-40 text-zinc-200 text-[11px] font-medium transition cursor-pointer"
              title="Lower all raised hands"
            >
              <Hand className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Lower</span>
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 pt-1 text-[11px]">
            <button
              type="button"
              onClick={toggleStudentMicrophoneLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-1.5 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentMicrophone
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
              title={session.permissions.allowStudentMicrophone ? 'Lock all student mics' : 'Unlock student mics'}
            >
              {session.permissions.allowStudentMicrophone ? (
                <Unlock className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-3 h-3 shrink-0" />
              )}
              <span>Mic</span>
            </button>

            <button
              type="button"
              onClick={toggleStudentCameraLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-1.5 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentCamera
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
              title={session.permissions.allowStudentCamera ? 'Lock all student cameras' : 'Unlock student cameras'}
            >
              {session.permissions.allowStudentCamera ? (
                <Unlock className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-3 h-3 shrink-0" />
              )}
              <span>Cam</span>
            </button>

            <button
              type="button"
              onClick={toggleStudentScreenShareLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-1.5 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentScreenShare
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
              title={session.permissions.allowStudentScreenShare ? 'Disable student screen sharing' : 'Allow student screen sharing'}
            >
              {session.permissions.allowStudentScreenShare ? (
                <Unlock className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <Lock className="w-3 h-3 shrink-0" />
              )}
              <span>Share</span>
            </button>

            <button
              type="button"
              onClick={toggleStudentChatLock}
              className={`flex items-center justify-center space-x-1 py-1.5 px-1.5 rounded-lg border transition cursor-pointer ${
                session.permissions.allowStudentChat
                  ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                  : 'border-red-500/35 bg-red-500/10 text-red-300'
              }`}
              title={session.permissions.allowStudentChat ? 'Disable student chat' : 'Allow student chat'}
            >
              {session.permissions.allowStudentChat ? (
                <MessageSquare className="w-3 h-3 text-emerald-400 shrink-0" />
              ) : (
                <MessageSquareOff className="w-3 h-3 shrink-0" />
              )}
              <span>Chat</span>
            </button>
          </div>
          {session.permissions.allowStudentScreenShare && (
            <button
              type="button"
              onClick={toggleMultipleScreenSharesLock}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                (session.permissions.allowMultipleScreenShares ?? true)
                  ? 'border-sky-500/30 bg-sky-500/10 text-sky-200'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              }`}
              title="Control whether multiple participants can screencast at the same time"
            >
              <span>Multi-Screen Mode</span>
              <span className="font-semibold">
                {(session.permissions.allowMultipleScreenShares ?? true) ? 'Allowed' : 'Single Presenter'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Inline Block Confirmation Banner */}
      {userRole === 'teacher' && confirmRemoveTarget && (
        <div
          role="alertdialog"
          aria-label="Confirm remove and block participant"
          className="p-3 border-b border-red-500/25 bg-red-500/10 space-y-2 text-xs"
        >
          <p className="text-red-200 leading-relaxed">
            Remove and block <strong className="text-white">{confirmRemoveTarget.name}</strong> from rejoining this live class?
          </p>
          <div className="flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={() => setConfirmRemoveTarget(null)}
              className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-zinc-200 text-[11px] font-medium transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                removeAndBlockStudent(confirmRemoveTarget.id);
                setConfirmRemoveTarget(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold transition cursor-pointer"
            >
              Block from class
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
        {sortedParticipants.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
            <Users className="w-6 h-6 text-zinc-700 mb-2" />
            <p className="text-xs font-medium text-zinc-300">
              {normalizedSearch ? 'No matching participants' : 'No participants yet'}
            </p>
            {normalizedSearch && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2 text-[11px] text-amber-400 hover:underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </div>
        ) : sortedParticipants.map((p) => {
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
                  <p className="text-[11px] text-zinc-500 flex items-center space-x-1 flex-wrap">
                    {p.role === 'teacher' && <Shield className="w-3 h-3 text-amber-400" />}
                    <span>{p.role === 'teacher' ? 'Meeting host' : 'Participant'}</span>
                    {p.isScreenSharing && <span className="text-sky-400">· Presenting</span>}
                    {p.micBlockedByHost && <span className="text-red-400">· Mic blocked</span>}
                    {p.cameraBlockedByHost && <span className="text-red-400">· Cam blocked</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-0.5 shrink-0">
                {p.isHandRaised && <Hand className="w-3.5 h-3.5 text-amber-400 mr-0.5" />}
                {p.isScreenSharing && (
                  <button
                    type="button"
                    onClick={() =>
                      setPinnedTarget(
                        pinnedTarget?.participantId === p.id && pinnedTarget?.media === 'screen'
                          ? null
                          : { participantId: p.id, media: 'screen' }
                      )
                    }
                    className={`p-1 rounded-full transition cursor-pointer ${
                      pinnedTarget?.participantId === p.id && pinnedTarget?.media === 'screen'
                        ? 'bg-sky-500/25 text-sky-300'
                        : 'text-sky-400 hover:bg-sky-500/15'
                    }`}
                    title={
                      pinnedTarget?.participantId === p.id && pinnedTarget?.media === 'screen'
                        ? `Unpin ${p.name}'s screen`
                        : `Pin ${p.name}'s screen share`
                    }
                    aria-label={`Pin ${p.name}'s screen share`}
                  >
                    <MonitorUp className="w-3.5 h-3.5" />
                  </button>
                )}

                {userRole === 'teacher' && !isSelf && p.role === 'student' ? (
                  <>
                    {p.isScreenSharing && (
                      <button
                        type="button"
                        onClick={() => stopStudentScreenShare(p.id)}
                        className="p-1.5 rounded-full text-red-400 hover:bg-red-500/15 transition cursor-pointer"
                        title={`Stop ${p.name}'s screen share`}
                        aria-label={`Stop ${p.name}'s screen share`}
                      >
                        <MonitorOff className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => (p.isMuted ? requestStudentUnmute(p.id) : muteStudent(p.id))}
                      disabled={Boolean(p.isMuted && (p.micBlockedByHost || !session.permissions.allowStudentMicrophone))}
                      className="p-1.5 rounded-full hover:bg-white/[0.08] disabled:opacity-40 transition cursor-pointer"
                      title={p.isMuted ? `Ask ${p.name} to unmute` : `Mute ${p.name}`}
                      aria-label={p.isMuted ? `Ask ${p.name} to unmute` : `Mute ${p.name}`}
                    >
                      {p.isMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => blockStudentMic(p.id, !p.micBlockedByHost)}
                      className={`p-1.5 rounded-full transition cursor-pointer ${
                        p.micBlockedByHost
                          ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                          : 'text-zinc-500 hover:text-amber-300 hover:bg-white/[0.08]'
                      }`}
                      title={p.micBlockedByHost ? `Unblock ${p.name}'s mic` : `Block ${p.name}'s mic`}
                      aria-label={p.micBlockedByHost ? `Unblock ${p.name}'s mic` : `Block ${p.name}'s mic`}
                    >
                      <Lock className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        p.isVideoOff ? requestStudentCamera(p.id) : turnOffStudentCamera(p.id)
                      }
                      disabled={Boolean(p.isVideoOff && (p.cameraBlockedByHost || !session.permissions.allowStudentCamera))}
                      className="p-1.5 rounded-full hover:bg-white/[0.08] disabled:opacity-40 transition cursor-pointer"
                      title={p.isVideoOff ? `Ask ${p.name} for camera` : `Stop ${p.name}'s camera`}
                      aria-label={p.isVideoOff ? `Ask ${p.name} for camera` : `Stop ${p.name}'s camera`}
                    >
                      {p.isVideoOff ? (
                        <VideoOff className="w-3.5 h-3.5 text-zinc-500" />
                      ) : (
                        <Video className="w-3.5 h-3.5 text-zinc-200" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => blockStudentCamera(p.id, !p.cameraBlockedByHost)}
                      className={`p-1.5 rounded-full transition cursor-pointer ${
                        p.cameraBlockedByHost
                          ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                          : 'text-zinc-500 hover:text-amber-300 hover:bg-white/[0.08]'
                      }`}
                      title={p.cameraBlockedByHost ? `Unblock ${p.name}'s camera` : `Block ${p.name}'s camera`}
                      aria-label={p.cameraBlockedByHost ? `Unblock ${p.name}'s camera` : `Block ${p.name}'s camera`}
                    >
                      <VideoOff className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveTarget(p)}
                      className="p-1.5 rounded-full text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                      title={`Remove and block ${p.name} from class`}
                      aria-label={`Remove and block ${p.name} from class`}
                    >
                      <UserX className="w-3.5 h-3.5" />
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
