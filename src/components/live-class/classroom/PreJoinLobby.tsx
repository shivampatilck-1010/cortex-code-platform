'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useClassroom, formatInitials } from '@/context/ClassroomContext';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Settings,
  ArrowLeft,
  Loader2,
  Copy,
  Check,
  Code2,
  Shield,
  Volume2,
  AlertCircle,
  Wifi,
} from 'lucide-react';

interface PreJoinLobbyProps {
  roomId: string;
}

export const PreJoinLobby: React.FC<PreJoinLobbyProps> = ({ roomId }) => {
  const router = useRouter();
  const {
    session,
    userRole,
    currentUserName,
    deviceState,
    localVideoStream,
    toggleMicrophone,
    toggleCamera,
    setIsSettingsOpen,
    joinCall,
    setActiveModule,
    isDataSaverMode,
    toggleDataSaverMode,
    showToast,
  } = useClassroom();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (localVideoStream && !deviceState.isVideoOff) {
      if (el.srcObject !== localVideoStream) {
        el.srcObject = localVideoStream;
      }
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [localVideoStream, deviceState.isVideoOff]);

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/classroom/${encodeURIComponent(roomId)}/live/session_main`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopiedLink(true);
      showToast('Meeting link copied to clipboard');
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(ta);
        if (copied) {
          setCopiedLink(true);
          showToast('Meeting link copied to clipboard');
          setTimeout(() => setCopiedLink(false), 2200);
          return;
        }
      } catch {
        // Ignore fallback failure
      }
      showToast('Unable to copy link automatically');
    }
  };

  const handleJoinWithCode = () => {
    setActiveModule('code');
    joinCall();
  };

  const displayName = currentUserName || (userRole === 'teacher' ? 'Instructor' : 'Participant');
  const activeMediaError = deviceState.cameraError || deviceState.microphoneError;

  return (
    <div className="min-h-screen w-screen bg-[#070708] text-zinc-100 flex flex-col font-sans antialiased select-none overflow-y-auto">
      {/* Minimal Top Navigation */}
      <header className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            onClick={() => router.push(roomId ? `/classroom?classroomId=${encodeURIComponent(roomId)}` : '/classroom')}
            className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Classroom</span>
          </button>
          <span className="h-4 w-px bg-white/[0.08]" />
          <span className="text-xs font-mono font-semibold text-amber-400 tracking-wide">
            {session.courseCode || roomId}
          </span>
          <span className="text-xs text-zinc-400 truncate hidden sm:inline max-w-md">
            {session.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Audio & Video</span>
        </button>
      </header>

      {/* Main Centered Two-Column Meet Greenroom */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: 16:9 Live Camera Preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#111216] border border-white/[0.08] shadow-2xl flex items-center justify-center">
              {localVideoStream && !deviceState.isVideoOff ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-center px-6 space-y-3">
                  <div className="w-20 h-20 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center text-2xl font-semibold text-zinc-100">
                    {formatInitials(displayName)}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-zinc-200">Camera is off</p>
                    <p className="text-xs text-zinc-500">
                      Turn on your camera below to preview before joining
                    </p>
                  </div>
                </div>
              )}

              {/* Top-left user tag + Mic Level indicator */}
              <div className="absolute top-3.5 left-3.5 flex items-center space-x-2">
                <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/[0.08] text-xs font-medium text-zinc-200 flex items-center space-x-2">
                  <span>{displayName}</span>
                  {!deviceState.isMuted && (
                    <span className="flex items-end space-x-0.5 h-3">
                      {[18, 42, 68].map((th, i) => (
                        <span
                          key={i}
                          className={`w-0.5 rounded-full transition-all duration-100 ${
                            deviceState.audioLevel >= th ? 'h-3 bg-emerald-400' : 'h-1 bg-zinc-500'
                          }`}
                        />
                      ))}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom Centered Mic / Camera Controls */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center space-x-3">
                <button
                  type="button"
                  onClick={toggleMicrophone}
                  disabled={deviceState.isMicrophoneLoading}
                  className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all cursor-pointer disabled:opacity-50 ${
                    deviceState.isMuted
                      ? 'bg-[#3B181C]/90 hover:bg-[#4C1E24] border-red-500/40 text-red-200'
                      : 'bg-zinc-900/85 hover:bg-zinc-800 border-white/15 text-white'
                  }`}
                  title={deviceState.isMuted ? 'Turn on microphone' : 'Turn off microphone'}
                  aria-label={deviceState.isMuted ? 'Turn on microphone' : 'Turn off microphone'}
                >
                  {deviceState.isMicrophoneLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : deviceState.isMuted ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleCamera}
                  disabled={deviceState.isCameraLoading}
                  className={`w-12 h-12 rounded-full flex items-center justify-center border transition-all cursor-pointer disabled:opacity-50 ${
                    deviceState.isVideoOff
                      ? 'bg-[#3B181C]/90 hover:bg-[#4C1E24] border-red-500/40 text-red-200'
                      : 'bg-zinc-900/85 hover:bg-zinc-800 border-white/15 text-white'
                  }`}
                  title={deviceState.isVideoOff ? 'Turn on camera' : 'Turn off camera'}
                  aria-label={deviceState.isVideoOff ? 'Turn on camera' : 'Turn off camera'}
                >
                  {deviceState.isCameraLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : deviceState.isVideoOff ? (
                    <VideoOff className="w-5 h-5" />
                  ) : (
                    <Video className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>

            {activeMediaError && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-200">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{activeMediaError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(true)}
                  className="text-xs font-medium text-white underline underline-offset-2 ml-3 shrink-0 cursor-pointer"
                >
                  Check devices
                </button>
              </div>
            )}
          </div>

          {/* Right: Ready to Join Card */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-start text-center lg:text-left space-y-6 px-2">
            <div className="space-y-2">
              <div className="inline-flex items-center space-x-2 px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-[11px] font-medium text-zinc-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>{session.courseCode || roomId} Live Session</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                Ready to join?
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed max-w-md">
                {session.title}
              </p>
            </div>

            {/* Identity & Device Readiness Summary */}
            <div className="w-full rounded-2xl bg-[#111216] border border-white/[0.08] p-4 space-y-3 text-left">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center text-xs font-semibold shrink-0">
                    {formatInitials(displayName)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{displayName}</p>
                    <p className="text-xs text-zinc-500 flex items-center space-x-1">
                      {userRole === 'teacher' && <Shield className="w-3 h-3 text-amber-400" />}
                      <span>{userRole === 'teacher' ? 'Instructor · Host' : 'Student'}</span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
                <span className="inline-flex items-center space-x-1.5">
                  {deviceState.isMuted ? (
                    <MicOff className="w-3.5 h-3.5 text-zinc-500" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{deviceState.isMuted ? 'Mic off' : 'Mic ready'}</span>
                </span>
                <span className="inline-flex items-center space-x-1.5">
                  {deviceState.isVideoOff ? (
                    <VideoOff className="w-3.5 h-3.5 text-zinc-500" />
                  ) : (
                    <Video className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{deviceState.isVideoOff ? 'Cam off' : 'Cam ready'}</span>
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={toggleDataSaverMode}
                    className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full border text-[11px] transition-colors cursor-pointer ${
                      isDataSaverMode
                        ? 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                    title="Pause remote cameras to save bandwidth (keeps audio & screen share)"
                  >
                    <Wifi className="w-3 h-3" />
                    <span>{isDataSaverMode ? 'Data Saver ON' : 'Data Saver'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSettingsOpen(true)}
                    className="inline-flex items-center space-x-1 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Setup</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Primary Join Actions */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 w-full">
              <button
                type="button"
                onClick={joinCall}
                className="h-11 px-7 rounded-full bg-amber-400 hover:bg-amber-300 text-black font-semibold text-sm transition-colors active:scale-[0.98] cursor-pointer"
              >
                Join now
              </button>

              {userRole === 'teacher' && (
                <button
                  type="button"
                  onClick={handleJoinWithCode}
                  className="inline-flex items-center space-x-2 h-11 px-5 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-zinc-200 text-sm font-medium transition-colors cursor-pointer"
                >
                  <Code2 className="w-4 h-4 text-zinc-400" />
                  <span>Join in Code Studio</span>
                </button>
              )}
            </div>

            {userRole === 'teacher' && (
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex items-center space-x-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Invite link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy joining link for participants</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
