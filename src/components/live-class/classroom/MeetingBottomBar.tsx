'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useClassroom } from '@/context/ClassroomContext';
import { useFocusTrap } from '@/lib/classroom/useFocusTrap';
import { useLectureRecorder } from '@/lib/classroom/useLectureRecorder';
import { ParticipantReaction } from '@/types/classroom';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  MonitorUp,
  Hand,
  MessageSquare,
  Users,
  Settings,
  PhoneOff,
  ChevronUp,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  CircleDot,
  MoreVertical,
  Smile,
  ThumbsUp,
  HelpCircle,
  CheckCircle2,
  Info,
  Copy,
  Check,
  Volume2,
  Download,
  Wifi,
  Bell,
  BellOff,
} from 'lucide-react';
import { exportLectureBundle } from '@/lib/classroom/lectureExport';
import { copyTextSafely } from '@/lib/classroom/clipboard';

const REACTION_OPTIONS: Array<{
  type: ParticipantReaction['type'];
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { type: 'approve', label: 'Thumbs up', icon: ThumbsUp },
  { type: 'celebrate', label: 'Great point', icon: Smile },
  { type: 'agree', label: 'Got it', icon: CheckCircle2 },
  { type: 'question', label: 'Need help', icon: HelpCircle },
];

export const MeetingBottomBar: React.FC = () => {
  const router = useRouter();
  const {
    classroomId,
    session,
    deviceState,
    toggleMicrophone,
    toggleCamera,
    toggleScreenShare,
    toggleHandRaise,
    isMyMicBlocked,
    isMyCameraBlocked,
    setAudioDevice,
    setVideoDevice,
    setAudioOutputDevice,
    availableAudioInputs,
    availableVideoInputs,
    availableAudioOutputs,
    isChatOpen,
    setIsChatOpen,
    unreadChatCount,
    isParticipantsOpen,
    setIsParticipantsOpen,
    setIsSettingsOpen,
    participants,
    userRole,
    isFullscreen,
    toggleFullscreen,
    leaveCall,
    sendReaction,
    callJoinedAt,
    chatMessages,
    activePoll,
    getAttendanceSnapshot,
    isDataSaverMode,
    toggleDataSaverMode,
    isSoundAlertsEnabled,
    toggleSoundAlerts,
    showToast,
  } = useClassroom();

  const [openMenu, setOpenMenu] = useState<
    null | 'mic' | 'cam' | 'reactions' | 'more' | 'info'
  >(null);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [isExportingSummary, setIsExportingSummary] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const leaveModalRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeLeaveConfirm = useCallback(() => setShowLeaveConfirm(false), []);
  useFocusTrap(leaveModalRef, showLeaveConfirm, closeLeaveConfirm);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const recorder = useLectureRecorder({
    roomId: session.id || session.courseCode || 'class',
    onNotification: (msg) => showToast?.(msg),
  });

  const canRecord = userRole === 'teacher';

  // Dismiss popovers on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setShowLeaveConfirm(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable ||
        Boolean(target?.closest('.monaco-editor'))
      ) {
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'm') {
          e.preventDefault();
          toggleMicrophone();
        } else if (k === 'v') {
          e.preventDefault();
          toggleCamera();
        } else if (k === 'h') {
          e.preventDefault();
          toggleHandRaise();
        } else if (k === 'c') {
          e.preventDefault();
          setIsChatOpen(!isChatOpen);
        }
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [toggleMicrophone, toggleCamera, toggleHandRaise, setIsChatOpen, isChatOpen]);

  const roomCode = classroomId || session.id || 'session';
  const activeCount = (Array.isArray(participants) ? participants : []).filter(
    (p) => p.connectionStatus !== 'disconnected'
  ).length;
  const raisedHandCount = (Array.isArray(participants) ? participants : []).filter(
    (p) => p.isHandRaised
  ).length;

  const handleCopyJoiningLink = async () => {
    const shareUrl = `${window.location.origin}/classroom/${encodeURIComponent(roomCode)}/live/session_main`;
    const ok = await copyTextSafely(shareUrl);
    if (ok) {
      setCopiedLink(true);
      showToast('Joining link copied to clipboard');
      if (copiedTimerRef.current) clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopiedLink(false), 2000);
    } else {
      showToast('Failed to copy joining link');
    }
  };

  const handleQuickExportBeforeLeave = async () => {
    setIsExportingSummary(true);
    try {
      let codeFiles: any[] = [];
      let whiteboardPages: any[] = [];
      if (typeof window !== 'undefined' && window.localStorage) {
        const exportKeys = Array.from(
          new Set(
            [
              (classroomId || session.id || 'session').toUpperCase().trim(),
              roomCode,
              session.id,
              classroomId,
            ].filter(Boolean)
          )
        );
        try {
          for (const k of exportKeys) {
            const rawCode = window.localStorage.getItem(`cortex_codestudio_export_${k}`);
            if (rawCode) {
              const parsed = JSON.parse(rawCode);
              if (Array.isArray(parsed)) {
                codeFiles = parsed;
                break;
              }
            }
          }
        } catch {}
        try {
          for (const k of exportKeys) {
            const rawWb =
              window.localStorage.getItem(`cortex_whiteboard_export_${k}`) ||
              window.localStorage.getItem(`cortex_whiteboard_${k}`);
            if (rawWb) {
              const parsedWb = JSON.parse(rawWb);
              if (Array.isArray(parsedWb)) {
                whiteboardPages = parsedWb;
                break;
              }
              if (Array.isArray(parsedWb?.pages)) {
                whiteboardPages = parsedWb.pages;
                break;
              }
            }
          }
        } catch {}
      }
      await exportLectureBundle({
        session,
        participants,
        codeFiles,
        whiteboardPages,
        chatMessages: chatMessages.map((m) => ({
          sender: m.senderName,
          text: m.text,
          timestamp: m.timestamp,
        })),
        attendanceRecords: getAttendanceSnapshot(),
        activePoll: activePoll
          ? {
              question: activePoll.question,
              options: activePoll.options.map((o) => ({ label: o.label, voterIds: o.voterIds })),
            }
          : null,
      });
      showToast('Lecture bundle & attendance exported');
    } catch {
      showToast('Failed to export lecture bundle');
    } finally {
      setIsExportingSummary(false);
    }
  };

  return (
    <>
      <footer
        ref={dockRef}
        className="h-[68px] border-t border-white/[0.08] bg-[#070708] px-3 sm:px-5 flex items-center justify-between z-30 select-none relative shrink-0"
      >
        {/* Left: Room Code + Recording Telemetry */}
        <div className="hidden md:flex items-center space-x-3 w-56 min-w-0">
          <span className="text-xs font-medium text-zinc-400 truncate">
            {session.courseCode || roomCode}
          </span>

          {recorder.isRecording && (
            <button
              type="button"
              onClick={() => recorder.stopRecording()}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/35 text-red-300 text-xs font-mono cursor-pointer hover:bg-red-500/25 transition"
              title="Stop recording and save file"
            >
              <span className="w-2 h-2 rounded-full bg-red-500" />
              <span>REC {recorder.formattedDuration}</span>
            </button>
          )}
        </div>

        {/* Center: Google Meet Circular/Pill Control Cluster */}
        <div className="flex items-center justify-center space-x-2 sm:space-x-2.5 mx-auto">
          {/* Split Mic Pill */}
          <div className="relative flex items-center rounded-full bg-[#18191F] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'mic' ? null : 'mic')}
              className="hidden sm:flex items-center justify-center w-7 h-10 rounded-l-full text-zinc-400 hover:text-white transition cursor-pointer"
              title="Select microphone or speakers"
              aria-label="Select microphone or speakers"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleMicrophone}
              disabled={deviceState.isMicrophoneLoading}
              className={`relative flex items-center justify-center w-10 h-10 rounded-full transition cursor-pointer disabled:opacity-50 ${
                deviceState.isMuted
                  ? 'bg-[#3B181C] hover:bg-[#4D1F25] text-red-200'
                  : 'bg-[#252730] hover:bg-[#313440] text-white'
              }`}
              title={
                userRole === 'student' && (!session.permissions.allowStudentMicrophone || isMyMicBlocked)
                  ? 'Microphone blocked by instructor'
                  : deviceState.isMuted
                  ? 'Turn on microphone'
                  : 'Turn off microphone'
              }
              aria-label={deviceState.isMuted ? 'Turn on microphone' : 'Turn off microphone'}
            >
              {deviceState.isMicrophoneLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : deviceState.isMuted ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4 text-emerald-300" />
              )}
              {userRole === 'student' && (!session.permissions.allowStudentMicrophone || isMyMicBlocked) && (
                <span className="absolute -top-1 -right-1 p-0.5 rounded-full bg-red-500 text-white" title="Locked by instructor">
                  <Lock className="w-2.5 h-2.5" />
                </span>
              )}
            </button>

            {/* Quick Mic / Speaker Picker Popover */}
            {openMenu === 'mic' && (
              <div className="cortex-modal-surface absolute bottom-14 left-0 w-72 rounded-2xl bg-[#141519] border border-white/[0.12] p-3 shadow-2xl space-y-3 z-50 text-xs">
                <div>
                  <p className="text-[11px] font-medium text-zinc-400 mb-1.5 flex items-center space-x-1.5">
                    <Mic className="w-3.5 h-3.5" />
                    <span>Microphone</span>
                  </p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {availableAudioInputs.map((d) => (
                      <button
                        key={d.deviceId}
                        type="button"
                        onClick={() => {
                          setAudioDevice(d.deviceId);
                          setOpenMenu(null);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg truncate transition cursor-pointer ${
                          deviceState.audioDeviceId === d.deviceId
                            ? 'bg-amber-400/15 text-amber-300 font-medium'
                            : 'text-zinc-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-white/[0.08]">
                  <p className="text-[11px] font-medium text-zinc-400 mb-1.5 flex items-center space-x-1.5">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Speakers</span>
                  </p>
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {availableAudioOutputs.map((d) => (
                      <button
                        key={d.deviceId}
                        type="button"
                        onClick={() => {
                          setAudioOutputDevice(d.deviceId);
                          setOpenMenu(null);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg truncate transition cursor-pointer ${
                          deviceState.audioOutputDeviceId === d.deviceId
                            ? 'bg-amber-400/15 text-amber-300 font-medium'
                            : 'text-zinc-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Split Camera Pill */}
          <div className="relative flex items-center rounded-full bg-[#18191F] border border-white/[0.08] p-0.5">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'cam' ? null : 'cam')}
              className="hidden sm:flex items-center justify-center w-7 h-10 rounded-l-full text-zinc-400 hover:text-white transition cursor-pointer"
              title="Select camera"
              aria-label="Select camera"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleCamera}
              disabled={deviceState.isCameraLoading}
              className={`relative flex items-center justify-center w-10 h-10 rounded-full transition cursor-pointer disabled:opacity-50 ${
                deviceState.isVideoOff
                  ? 'bg-[#3B181C] hover:bg-[#4D1F25] text-red-200'
                  : 'bg-[#252730] hover:bg-[#313440] text-white'
              }`}
              title={
                userRole === 'student' && (!session.permissions.allowStudentCamera || isMyCameraBlocked)
                  ? 'Camera blocked by instructor'
                  : deviceState.isVideoOff
                  ? 'Turn on camera'
                  : 'Turn off camera'
              }
              aria-label={deviceState.isVideoOff ? 'Turn on camera' : 'Turn off camera'}
            >
              {deviceState.isCameraLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : deviceState.isVideoOff ? (
                <VideoOff className="w-4 h-4" />
              ) : (
                <Video className="w-4 h-4 text-emerald-300" />
              )}
              {userRole === 'student' && (!session.permissions.allowStudentCamera || isMyCameraBlocked) && (
                <span className="absolute -top-1 -right-1 p-0.5 rounded-full bg-red-500 text-white" title="Locked by instructor">
                  <Lock className="w-2.5 h-2.5" />
                </span>
              )}
            </button>

            {/* Quick Camera Picker Popover */}
            {openMenu === 'cam' && (
              <div className="cortex-modal-surface absolute bottom-14 left-0 w-64 rounded-2xl bg-[#141519] border border-white/[0.12] p-3 shadow-2xl space-y-1.5 z-50 text-xs">
                <p className="text-[11px] font-medium text-zinc-400 mb-1 flex items-center space-x-1.5">
                  <Video className="w-3.5 h-3.5" />
                  <span>Camera</span>
                </p>
                {availableVideoInputs.map((d) => (
                  <button
                    key={d.deviceId}
                    type="button"
                    onClick={() => {
                      setVideoDevice(d.deviceId);
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg truncate transition cursor-pointer ${
                      deviceState.videoDeviceId === d.deviceId
                        ? 'bg-amber-400/15 text-amber-300 font-medium'
                        : 'text-zinc-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Present Screen (Instructors, or students when host unlocks Screen Share) */}
          {(userRole === 'teacher' || session.permissions.allowStudentScreenShare) && (
            <button
              type="button"
              onClick={toggleScreenShare}
              disabled={deviceState.isScreenSharingLoading}
              className={`flex items-center justify-center w-11 h-11 rounded-full border transition cursor-pointer disabled:opacity-50 ${
                deviceState.isScreenSharing
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-[#18191F] hover:bg-[#22242D] border-white/[0.08] text-zinc-200'
              }`}
              title={deviceState.isScreenSharing ? 'Stop presenting' : 'Present screen'}
              aria-label={deviceState.isScreenSharing ? 'Stop presenting' : 'Present screen'}
            >
              {deviceState.isScreenSharingLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MonitorUp className="w-4 h-4" />
              )}
            </button>
          )}

          {/* Reactions Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'reactions' ? null : 'reactions')}
              className={`flex items-center justify-center w-11 h-11 rounded-full border transition cursor-pointer ${
                openMenu === 'reactions'
                  ? 'bg-white/[0.12] border-white/20 text-white'
                  : 'bg-[#18191F] hover:bg-[#22242D] border-white/[0.08] text-zinc-200'
              }`}
              title="Send reaction"
              aria-label="Send reaction"
            >
              <Smile className="w-4 h-4" />
            </button>

            {openMenu === 'reactions' && (
              <div className="cortex-modal-surface absolute bottom-14 left-1/2 -translate-x-1/2 flex items-center space-x-1.5 px-2.5 py-2 rounded-full bg-[#141519] border border-white/[0.12] shadow-2xl z-50">
                {REACTION_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.type}
                      type="button"
                      onClick={() => {
                        sendReaction(opt.type, opt.label);
                        setOpenMenu(null);
                      }}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full hover:bg-white/[0.08] text-xs font-medium text-zinc-200 whitespace-nowrap transition cursor-pointer"
                      title={opt.label}
                    >
                      <Icon className="w-3.5 h-3.5 text-amber-300" />
                      <span className="hidden sm:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Raise Hand */}
          <button
            type="button"
            onClick={toggleHandRaise}
            className={`flex items-center justify-center w-11 h-11 rounded-full border transition cursor-pointer ${
              deviceState.isHandRaised
                ? 'bg-amber-400 border-amber-300 text-black'
                : 'bg-[#18191F] hover:bg-[#22242D] border-white/[0.08] text-zinc-200'
            }`}
            title={deviceState.isHandRaised ? 'Lower hand' : 'Raise hand'}
            aria-label={deviceState.isHandRaised ? 'Lower hand' : 'Raise hand'}
          >
            <Hand className="w-4 h-4" />
          </button>

          {/* More Options Popover (Record, Fullscreen, Settings) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'more' ? null : 'more')}
              className={`flex items-center justify-center w-11 h-11 rounded-full border transition cursor-pointer ${
                openMenu === 'more' || recorder.isRecording
                  ? 'bg-white/[0.12] border-white/20 text-white'
                  : 'bg-[#18191F] hover:bg-[#22242D] border-white/[0.08] text-zinc-200'
              }`}
              title="More options"
              aria-label="More options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {openMenu === 'more' && (
              <div className="cortex-modal-surface absolute bottom-14 right-0 w-56 rounded-2xl bg-[#141519] border border-white/[0.12] p-1.5 shadow-2xl z-50 text-xs space-y-0.5">
                {canRecord && (
                  <button
                    type="button"
                    onClick={() => {
                      if (recorder.isRecording) recorder.stopRecording();
                      else recorder.startRecording();
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.06] text-zinc-200 transition cursor-pointer"
                  >
                    <span className="inline-flex items-center space-x-2">
                      <CircleDot
                        className={`w-4 h-4 ${recorder.isRecording ? 'text-red-400' : 'text-zinc-400'}`}
                      />
                      <span>{recorder.isRecording ? 'Stop Recording' : 'Record Lecture'}</span>
                    </span>
                    {recorder.isRecording && (
                      <span className="font-mono text-[11px] text-red-300">
                        {recorder.formattedDuration}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    toggleDataSaverMode();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.06] text-zinc-200 transition cursor-pointer"
                >
                  <span className="inline-flex items-center space-x-2">
                    <Wifi className={`w-4 h-4 ${isDataSaverMode ? 'text-amber-400' : 'text-zinc-400'}`} />
                    <span>Data Saver (Audio+Screen)</span>
                  </span>
                  <span className={`text-[10px] font-semibold ${isDataSaverMode ? 'text-amber-300' : 'text-zinc-500'}`}>
                    {isDataSaverMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleSoundAlerts();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/[0.06] text-zinc-200 transition cursor-pointer"
                >
                  <span className="inline-flex items-center space-x-2">
                    {isSoundAlertsEnabled ? (
                      <Bell className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <BellOff className="w-4 h-4 text-zinc-500" />
                    )}
                    <span>Hand-Raise Chimes</span>
                  </span>
                  <span className={`text-[10px] font-semibold ${isSoundAlertsEnabled ? 'text-emerald-400' : 'text-zinc-500'}`}>
                    {isSoundAlertsEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleFullscreen();
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-white/[0.06] text-zinc-200 transition cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-4 h-4 text-zinc-400" />
                  ) : (
                    <Maximize2 className="w-4 h-4 text-zinc-400" />
                  )}
                  <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center space-x-2 px-3 py-2 rounded-xl hover:bg-white/[0.06] text-zinc-200 transition cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-zinc-400" />
                  <span>Classroom Settings</span>
                </button>
              </div>
            )}
          </div>

          {/* Iconic Red Hangup / Leave Call Pill */}
          <button
            type="button"
            onClick={() => setShowLeaveConfirm(true)}
            className="flex items-center justify-center w-14 h-11 rounded-full bg-red-600 hover:bg-red-500 text-white transition shadow-lg cursor-pointer"
            title="Leave call"
            aria-label="Leave call"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Info Link (Host only), People, Chat */}
        <div className="flex items-center justify-end space-x-1.5 sm:space-x-2 md:w-56">
          {userRole === 'teacher' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'info' ? null : 'info')}
                className={`hidden sm:flex items-center justify-center w-10 h-10 rounded-full transition cursor-pointer ${
                  openMenu === 'info'
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                }`}
                title="Meeting details & invite link"
                aria-label="Meeting details and invite link"
              >
                <Info className="w-4 h-4" />
              </button>

              {openMenu === 'info' && (
                <div className="cortex-modal-surface absolute bottom-14 right-0 w-72 rounded-2xl bg-[#141519] border border-white/[0.12] p-4 shadow-2xl z-50 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-white">Joining info</p>
                    <p className="text-zinc-400 mt-0.5 truncate">{session.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyJoiningLink}
                    className="w-full inline-flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-semibold transition cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied Link</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy joining link</span>
                      </>
                    )}
                  </button>

                  <div className="pt-2.5 border-t border-white/[0.08] space-y-1.5">
                    <p className="text-[11px] font-medium text-zinc-400">Keyboard shortcuts</p>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-zinc-300">
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Mic</span>
                        <kbd className="font-mono text-zinc-200">Alt+M</kbd>
                      </span>
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Camera</span>
                        <kbd className="font-mono text-zinc-200">Alt+V</kbd>
                      </span>
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Hand</span>
                        <kbd className="font-mono text-zinc-200">Alt+H</kbd>
                      </span>
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Chat</span>
                        <kbd className="font-mono text-zinc-200">Alt+C</kbd>
                      </span>
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Run Code</span>
                        <kbd className="font-mono text-zinc-200">Ctrl+Enter</kbd>
                      </span>
                      <span className="flex justify-between">
                        <span className="text-zinc-500">Console</span>
                        <kbd className="font-mono text-zinc-200">Ctrl+`</kbd>
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* People Toggle */}
          <button
            type="button"
            onClick={() => setIsParticipantsOpen(!isParticipantsOpen)}
            className={`relative inline-flex items-center space-x-1.5 px-3 h-10 rounded-full text-xs font-medium transition cursor-pointer ${
              isParticipantsOpen
                ? 'bg-white/[0.14] text-white'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Show everyone"
            aria-label="Show everyone"
          >
            <Users className="w-4 h-4" />
            <span className="tabular-nums">{activeCount}</span>
            {raisedHandCount > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>

          {/* Live Chat Toggle */}
          <button
            type="button"
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={`relative flex items-center justify-center w-10 h-10 rounded-full transition cursor-pointer ${
              isChatOpen
                ? 'bg-white/[0.14] text-white'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
            title="Chat with everyone"
            aria-label="Chat with everyone"
          >
            <MessageSquare className="w-4 h-4" />
            {unreadChatCount > 0 && !isChatOpen && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-black text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </button>
        </div>
      </footer>

      {/* Leave / End Session Modal */}
      {showLeaveConfirm && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLeaveConfirm();
          }}
          className="cortex-modal-backdrop fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        >
          <div
            ref={leaveModalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-modal-title"
            className="cortex-modal-surface w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#141519] p-6 shadow-2xl space-y-4"
          >
            <div>
              <h3 id="leave-modal-title" className="text-base font-semibold text-white">
                {userRole === 'teacher' ? 'Leave or end class?' : 'Leave live class?'}
              </h3>
              <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                {userRole === 'teacher'
                  ? 'You can leave the call while students stay connected, or end the session for everyone.'
                  : 'You will exit the call. Your Code Studio and Whiteboard work stays saved locally.'}
              </p>
            </div>

            {/* Session Summary Telemetry */}
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5 text-center">
              <div>
                <div className="text-xs font-semibold text-white tabular-nums">
                  {Math.max(1, Math.round((Date.now() - (callJoinedAt || Date.now())) / 60000))}m
                </div>
                <div className="text-[10px] text-zinc-500">Duration</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-white tabular-nums">
                  {Math.max(activeCount, getAttendanceSnapshot().length)}
                </div>
                <div className="text-[10px] text-zinc-500">Attendees</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-white tabular-nums">
                  {chatMessages.length}
                </div>
                <div className="text-[10px] text-zinc-500">Messages</div>
              </div>
            </div>

            {recorder.isRecording && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-[11px] text-red-200">
                Active recording ({recorder.formattedDuration}) will be saved automatically before exiting.
              </div>
            )}

            <button
              type="button"
              onClick={handleQuickExportBeforeLeave}
              disabled={isExportingSummary}
              className="w-full py-2 px-3 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/25 text-amber-200 text-xs font-medium inline-flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-50"
            >
              {isExportingSummary ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {userRole === 'teacher'
                  ? 'Export Lecture Notes & Attendance (.zip)'
                  : 'Save My Lecture Notes (.zip)'}
              </span>
            </button>

            <div className="flex flex-col space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  if (recorder.isRecording) {
                    recorder.stopRecording();
                  }
                  setShowLeaveConfirm(false);
                  await leaveCall(false);
                  router.push(classroomId ? `/classroom?classroomId=${encodeURIComponent(classroomId)}` : '/classroom');
                }}
                className="w-full py-2.5 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-semibold transition cursor-pointer"
              >
                Just leave the call
              </button>

              {userRole === 'teacher' && (
                <button
                  type="button"
                  onClick={async () => {
                    if (recorder.isRecording) {
                      recorder.stopRecording();
                    }
                    setShowLeaveConfirm(false);
                    await leaveCall(true);
                    router.push(classroomId ? `/classroom?classroomId=${encodeURIComponent(classroomId)}` : '/classroom');
                  }}
                  className="w-full py-2.5 px-4 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  End call for everyone
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="w-full py-2 px-4 rounded-full text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
