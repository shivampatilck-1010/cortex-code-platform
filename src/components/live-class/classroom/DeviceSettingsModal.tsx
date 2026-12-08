'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useClassroom } from '@/context/ClassroomContext';
import { useFocusTrap } from '@/lib/classroom/useFocusTrap';
import type { CameraQualityPreset } from '@/types/classroom';
import {
  X,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  Check,
  Shield,
  RefreshCw,
  AlertCircle,
  Sliders,
  Info,
  Wifi,
  Lock,
  Unlock,
  MonitorUp,
  PenTool,
  MessageSquare,
  Hand,
  FlipHorizontal2,
} from 'lucide-react';

type SettingsTabId = 'audio' | 'video' | 'classroom' | 'permissions';

export const DeviceSettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    userRole,
    session,
    participants,
    connectionStatus,
    deviceState,
    setAudioDevice,
    setVideoDevice,
    setAudioOutputDevice,
    updateAudioProcessing,
    setVideoQuality,
    setMirrorSelfView,
    setPushToTalkEnabled,
    availableAudioInputs,
    availableVideoInputs,
    availableAudioOutputs,
    refreshDevices,
    localVideoStream,
    startCamera,
    stopCamera,
    startMicrophone,
    stopMicrophone,
    isDataSaverMode,
    toggleDataSaverMode,
    isSoundAlertsEnabled,
    toggleSoundAlerts,
    mediaStats,
    autoDegradedVideo,
    transportInfo,
    muteAllStudents,
    turnOffAllStudentCameras,
    lowerAllHands,
    toggleStudentMicrophoneLock,
    toggleStudentCameraLock,
    toggleStudentScreenShareLock,
    toggleMultipleScreenSharesLock,
    toggleStudentWhiteboardLock,
    toggleStudentChatLock,
    toggleIndependentModeLock,
    showToast,
  } = useClassroom();

  const [activeTab, setActiveTab] = useState<SettingsTabId>('audio');
  const [isScanning, setIsScanning] = useState(false);
  const [isTestingSpeaker, setIsTestingSpeaker] = useState(false);

  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const handleEscapeClose = useCallback(() => setIsSettingsOpen(false), [setIsSettingsOpen]);
  useFocusTrap(modalRef, isSettingsOpen, handleEscapeClose);

  const echoCancellation = deviceState.echoCancellation ?? true;
  const noiseSuppression = deviceState.noiseSuppression ?? true;
  const autoGainControl = deviceState.autoGainControl ?? true;
  const pushToTalkEnabled = deviceState.pushToTalkEnabled ?? true;
  const mirrorSelfView = deviceState.mirrorSelfView ?? true;
  const videoQuality: CameraQualityPreset = deviceState.videoQuality ?? 'hd';

  // Bind local video stream to preview element whenever video tab opens
  useEffect(() => {
    if (isSettingsOpen && activeTab === 'video' && previewVideoRef.current) {
      if (localVideoStream) {
        previewVideoRef.current.srcObject = localVideoStream;
        previewVideoRef.current.play().catch(() => {});
      } else {
        previewVideoRef.current.srcObject = null;
      }
    }
  }, [isSettingsOpen, activeTab, localVideoStream]);

  const handleManualScan = async () => {
    setIsScanning(true);
    await refreshDevices();
    setIsScanning(false);
    showToast('Hardware devices refreshed');
  };

  const playTestChime = useCallback(async () => {
    try {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxClass) {
        showToast('Web Audio API is not supported in this browser');
        return;
      }

      setIsTestingSpeaker(true);
      const ctx = new AudioCtxClass();
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.24);

      gainNode.gain.setValueAtTime(0.001, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);

      const sinkId = deviceState.audioOutputDeviceId;
      let sinkAudioEl: (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null = null;
      let usedCustomSink = false;

      if (sinkId && sinkId !== 'default' && typeof ctx.createMediaStreamDestination === 'function') {
        try {
          const dest = ctx.createMediaStreamDestination();
          osc.connect(gainNode);
          gainNode.connect(dest);
          const audioEl = new Audio() as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
          if (typeof audioEl.setSinkId === 'function') {
            await audioEl.setSinkId(sinkId);
            audioEl.srcObject = dest.stream;
            await audioEl.play().catch(() => {});
            sinkAudioEl = audioEl;
            usedCustomSink = true;
          }
        } catch {
          usedCustomSink = false;
        }
      }

      if (!usedCustomSink) {
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
      }

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.65);

      osc.onended = () => {
        if (sinkAudioEl) {
          sinkAudioEl.pause();
          sinkAudioEl.srcObject = null;
        }
        ctx.close().catch(() => {});
        setIsTestingSpeaker(false);
      };

      showToast(usedCustomSink ? 'Playing speaker chime on selected output' : 'Playing speaker test chime');
    } catch (err) {
      console.error('Failed to play speaker test chime:', err);
      setIsTestingSpeaker(false);
      showToast('Unable to play audio test chime');
    }
  }, [deviceState.audioOutputDeviceId, showToast]);

  const handleResetDefaults = () => {
    setAudioDevice('default');
    setVideoDevice('default');
    setAudioOutputDevice('default');
    updateAudioProcessing({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
    setMirrorSelfView(true);
    setPushToTalkEnabled(true);
    setVideoQuality('hd');
    showToast('Media settings restored to defaults');
  };

  if (!isSettingsOpen) return null;

  const activeVideoTrack = localVideoStream?.getVideoTracks()[0];
  const videoSettings = activeVideoTrack?.getSettings();
  const resolutionDisplay =
    videoSettings?.width && videoSettings?.height
      ? `${videoSettings.width}x${videoSettings.height} @ ${
          videoSettings.frameRate ? Math.round(videoSettings.frameRate) : 30
        }fps`
      : videoQuality === 'hd'
      ? '1080p Target'
      : videoQuality === 'sd'
      ? '720p Target'
      : '360p Saver Target';

  const perms = session.permissions;

  const tabs: Array<{ id: SettingsTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'audio', label: 'Audio', icon: Mic },
    { id: 'video', label: 'Video', icon: Video },
    { id: 'classroom', label: userRole === 'teacher' ? 'Host Controls' : 'Classroom', icon: Sliders },
    { id: 'permissions', label: 'Network & Access', icon: Shield },
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsSettingsOpen(false);
      }}
      className="cortex-modal-backdrop fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
    >
      <div
        ref={modalRef}
        className="cortex-modal-surface w-full max-w-2xl max-h-[90vh] rounded-2xl border border-white/[0.1] bg-[#111216] shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-settings-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[#282A36] bg-[#0B0C0E] shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-amber-400/10 border border-amber-400/25 text-amber-400">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 id="device-settings-title" className="text-sm font-semibold text-white">
                Classroom Settings
              </h2>
              <p className="text-[11px] text-[#A1A1AA]">
                Audio/video quality, live class permissions, and WebRTC network health
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={handleManualScan}
              disabled={isScanning}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-[#282A36] bg-[#15161C] hover:bg-[#1D1F27] text-[11px] text-[#A1A1AA] hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              title="Rescan connected hardware devices"
            >
              <RefreshCw className={`w-3 h-3 ${isScanning ? 'animate-spin text-sky-400' : ''}`} />
              <span>Rescan</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSettingsOpen(false)}
              className="p-1.5 text-[#A1A1AA] hover:text-white rounded-lg hover:bg-white/[0.06] cursor-pointer"
              aria-label="Close settings"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Classroom settings sections"
          className="flex items-center border-b border-[#282A36] bg-[#0E0F12] px-4 sm:px-6 gap-1 overflow-x-auto shrink-0"
        >
          {tabs.map(({ id, label, icon: Icon }) => {
            const selected = activeTab === id;
            return (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(id)}
                className={`flex items-center space-x-1.5 py-3 px-3 text-xs font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  selected
                    ? 'border-amber-400 text-white'
                    : 'border-transparent text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${selected ? 'text-amber-400' : 'text-zinc-500'}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* TAB 1: AUDIO */}
          {activeTab === 'audio' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="settings-mic-select" className="text-xs font-medium text-[#A1A1AA]">
                    Microphone Input
                  </label>
                  <button
                    type="button"
                    onClick={() => (deviceState.isMuted ? startMicrophone() : stopMicrophone())}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition cursor-pointer ${
                      deviceState.isMuted
                        ? 'border-white/10 bg-[#15161C] text-zinc-200 hover:bg-[#1D1F27]'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {deviceState.isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    <span>{deviceState.isMuted ? 'Unmute to Test' : 'Mic Active'}</span>
                  </button>
                </div>
                <select
                  id="settings-mic-select"
                  value={deviceState.audioDeviceId}
                  onChange={(e) => setAudioDevice(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0C0E] border border-[#282A36] px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/70"
                >
                  <option value="default">System Default Microphone</option>
                  {availableAudioInputs.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label || `Microphone (${dev.deviceId.slice(0, 6)})`}
                    </option>
                  ))}
                </select>
                {/* Live Level Meter */}
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="flex-1 h-2 rounded-full bg-[#0B0C0E] border border-[#282A36] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 rounded-full ${
                        deviceState.isMuted ? 'bg-zinc-600' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, deviceState.audioLevel))}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400 w-9 text-right">
                    {Math.round(deviceState.audioLevel)}%
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="settings-speaker-select" className="text-xs font-medium text-[#A1A1AA]">
                    Speaker Output
                  </label>
                  <button
                    type="button"
                    onClick={playTestChime}
                    disabled={isTestingSpeaker}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-[11px] font-medium transition disabled:opacity-50 cursor-pointer"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{isTestingSpeaker ? 'Playing...' : 'Test Chime'}</span>
                  </button>
                </div>
                <select
                  id="settings-speaker-select"
                  value={deviceState.audioOutputDeviceId || 'default'}
                  onChange={(e) => setAudioOutputDevice(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0C0E] border border-[#282A36] px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/70"
                >
                  <option value="default">System Default Speaker</option>
                  {availableAudioOutputs.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label || `Speaker (${dev.deviceId.slice(0, 6)})`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <ToggleCard
                  label="Echo Cancellation"
                  description="Suppress room reverb and speaker feedback"
                  checked={echoCancellation}
                  onChange={(val) => updateAudioProcessing({ echoCancellation: val })}
                />
                <ToggleCard
                  label="Noise Suppression"
                  description="Filter keyboard clicks & background noise"
                  checked={noiseSuppression}
                  onChange={(val) => updateAudioProcessing({ noiseSuppression: val })}
                />
                <ToggleCard
                  label="Auto Gain Control"
                  description="Normalize quiet or loud mic levels"
                  checked={autoGainControl}
                  onChange={(val) => updateAudioProcessing({ autoGainControl: val })}
                />
                <ToggleCard
                  label="Spacebar Push-to-Talk"
                  description="Hold Space while muted to speak briefly"
                  checked={pushToTalkEnabled}
                  onChange={(val) => setPushToTalkEnabled(val)}
                />
              </div>

              <ToggleCard
                label="Hand-Raise & Classroom Chimes"
                description="Play subtle audio chimes when students raise hands"
                checked={isSoundAlertsEnabled}
                onChange={() => toggleSoundAlerts()}
              />
            </div>
          )}

          {/* TAB 2: VIDEO */}
          {activeTab === 'video' && (
            <div className="space-y-4">
              {/* Live Self Preview */}
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#090A0D] border border-white/[0.08] flex items-center justify-center">
                {localVideoStream && !deviceState.isVideoOff ? (
                  <video
                    ref={previewVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${mirrorSelfView ? '-scale-x-100' : ''}`}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-center px-4">
                    <VideoOff className="w-8 h-8 text-zinc-600" />
                    <p className="text-xs text-zinc-400">Camera is currently turned off</p>
                  </div>
                )}

                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 border border-white/10 text-[11px] font-mono text-zinc-200">
                  {resolutionDisplay}
                </div>
                <button
                  type="button"
                  onClick={() => (deviceState.isVideoOff ? startCamera() : stopCamera())}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/80 hover:bg-black border border-white/15 text-xs font-medium text-white transition cursor-pointer"
                >
                  {deviceState.isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
                </button>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settings-cam-select" className="text-xs font-medium text-[#A1A1AA]">
                  Camera Source
                </label>
                <select
                  id="settings-cam-select"
                  value={deviceState.videoDeviceId}
                  onChange={(e) => setVideoDevice(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0C0E] border border-[#282A36] px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/70"
                >
                  <option value="default">System Default Camera</option>
                  {availableVideoInputs.map((dev) => (
                    <option key={dev.deviceId} value={dev.deviceId}>
                      {dev.label || `Camera (${dev.deviceId.slice(0, 6)})`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#A1A1AA] block">Send Resolution Preset</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'hd', title: '1080p HD', desc: 'Crisp studio video' },
                      { id: 'sd', title: '720p Standard', desc: 'Balanced bandwidth' },
                      { id: 'low', title: '360p Saver', desc: 'Low CPU & cellular' },
                    ] as const
                  ).map((preset) => {
                    const active = videoQuality === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setVideoQuality(preset.id)}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'border-amber-400/60 bg-amber-400/10 text-white'
                            : 'border-[#282A36] bg-[#0B0C0E] text-zinc-300 hover:border-white/20'
                        }`}
                      >
                        <div className="text-xs font-semibold">{preset.title}</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{preset.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <ToggleCard
                  label="Mirror My Video"
                  description="Flip your local preview horizontally (remote viewers see unmirrored)"
                  checked={mirrorSelfView}
                  onChange={(val) => setMirrorSelfView(val)}
                  icon={<FlipHorizontal2 className="w-3.5 h-3.5 text-sky-400" />}
                />
                <ToggleCard
                  label="Data Saver (Audio-Only)"
                  description="Pause incoming participant cameras while keeping screen shares live"
                  checked={isDataSaverMode}
                  onChange={() => toggleDataSaverMode()}
                />
              </div>
            </div>
          )}

          {/* TAB 3: CLASSROOM & HOST GOVERNANCE */}
          {activeTab === 'classroom' && (
            <div className="space-y-4">
              {userRole === 'teacher' ? (
                <>
                  <div className="p-3.5 rounded-xl bg-[#0B0C0E] border border-[#282A36] space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">Quick Class Moderation</span>
                      <span className="text-[11px] text-zinc-400">
                        {participants.filter((p) => p.role === 'student').length} students in room
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={muteAllStudents}
                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-200 text-xs font-medium transition cursor-pointer"
                      >
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Mute All</span>
                      </button>
                      <button
                        type="button"
                        onClick={turnOffAllStudentCameras}
                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-200 text-xs font-medium transition cursor-pointer"
                      >
                        <VideoOff className="w-3.5 h-3.5" />
                        <span>Stop Cams</span>
                      </button>
                      <button
                        type="button"
                        onClick={lowerAllHands}
                        className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 text-amber-200 text-xs font-medium transition cursor-pointer"
                      >
                        <Hand className="w-3.5 h-3.5" />
                        <span>Lower Hands</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-zinc-300">Participant Permissions</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <ToggleCard
                        label="Student Microphones"
                        description="Allow students to unmute themselves"
                        checked={perms.allowStudentMicrophone}
                        onChange={() => toggleStudentMicrophoneLock()}
                        icon={<Mic className="w-3.5 h-3.5 text-emerald-400" />}
                      />
                      <ToggleCard
                        label="Student Cameras"
                        description="Allow students to turn on webcams"
                        checked={perms.allowStudentCamera}
                        onChange={() => toggleStudentCameraLock()}
                        icon={<Video className="w-3.5 h-3.5 text-emerald-400" />}
                      />
                      <ToggleCard
                        label="Student Screen Sharing"
                        description="Permit students to present their screen"
                        checked={perms.allowStudentScreenShare}
                        onChange={() => toggleStudentScreenShareLock()}
                        icon={<MonitorUp className="w-3.5 h-3.5 text-sky-400" />}
                      />
                      <ToggleCard
                        label="Concurrent Screen Shares"
                        description="On: multiple screens at once · Off: single presenter"
                        checked={perms.allowMultipleScreenShares ?? true}
                        onChange={() => toggleMultipleScreenSharesLock()}
                        icon={<MonitorUp className="w-3.5 h-3.5 text-amber-400" />}
                      />
                      <ToggleCard
                        label="Collaborative Whiteboard"
                        description="Allow students to draw and add shapes on the board"
                        checked={perms.allowStudentWhiteboard ?? false}
                        onChange={() => toggleStudentWhiteboardLock()}
                        icon={<PenTool className="w-3.5 h-3.5 text-sky-400" />}
                      />
                      <ToggleCard
                        label="Student Chat & Q&A"
                        description="Allow messages and upvotes in live chat"
                        checked={perms.allowStudentChat}
                        onChange={() => toggleStudentChatLock()}
                        icon={<MessageSquare className="w-3.5 h-3.5 text-emerald-400" />}
                      />
                      <ToggleCard
                        label="Independent Browse Mode"
                        description="Let students switch between Stage, Labs & Files freely"
                        checked={perms.allowIndependentMode}
                        onChange={() => toggleIndependentModeLock()}
                        icon={<Sliders className="w-3.5 h-3.5 text-amber-400" />}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#282A36] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-white">Live Room Rules</h3>
                    <span className="text-[11px] text-zinc-400">Managed by Instructor</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { label: 'Microphone', allowed: perms.allowStudentMicrophone },
                      { label: 'Camera', allowed: perms.allowStudentCamera },
                      { label: 'Screen Share', allowed: perms.allowStudentScreenShare },
                      { label: 'Multi-Screen', allowed: perms.allowMultipleScreenShares ?? true },
                      { label: 'Whiteboard Edit', allowed: perms.allowStudentWhiteboard ?? false },
                      { label: 'Class Chat', allowed: perms.allowStudentChat },
                      { label: 'Free Browse', allowed: perms.allowIndependentMode },
                    ].map((rule) => (
                      <div
                        key={rule.label}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#15161C] border border-white/[0.06]"
                      >
                        <span className="text-zinc-300">{rule.label}</span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            rule.allowed ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {rule.allowed ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          {rule.allowed ? 'Open' : 'Locked'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: NETWORK & BROWSER PERMISSIONS */}
          {activeTab === 'permissions' && (
            <div className="space-y-4">
              {/* Real-time WebRTC Telemetry */}
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#282A36] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wifi
                      className={`w-4 h-4 ${
                        mediaStats.quality === 'poor'
                          ? 'text-red-400'
                          : mediaStats.quality === 'fair'
                          ? 'text-amber-400'
                          : mediaStats.quality === 'excellent'
                          ? 'text-emerald-400'
                          : 'text-zinc-400'
                      }`}
                    />
                    <span className="text-xs font-semibold text-white">Real-Time Connection Health</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-white/[0.06] text-zinc-200">
                    {connectionStatus} · {mediaStats.quality}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-lg bg-[#15161C] border border-white/[0.05]">
                    <div className="text-[10px] text-zinc-400">RTT Latency</div>
                    <div className="text-sm font-mono font-semibold text-white mt-0.5">
                      {mediaStats.rttMs !== null ? `${mediaStats.rttMs} ms` : '--'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#15161C] border border-white/[0.05]">
                    <div className="text-[10px] text-zinc-400">Packet Loss</div>
                    <div className="text-sm font-mono font-semibold text-white mt-0.5">
                      {mediaStats.packetLossPct !== null ? `${mediaStats.packetLossPct}%` : '--'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#15161C] border border-white/[0.05]">
                    <div className="text-[10px] text-zinc-400">Outbound Video</div>
                    <div className="text-sm font-mono font-semibold text-white mt-0.5">
                      {mediaStats.bitrateKbps !== null ? `${mediaStats.bitrateKbps} kbps` : '--'}
                    </div>
                  </div>
                </div>

                {transportInfo && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400 pt-1 border-t border-white/[0.06]">
                    <span>
                      Topology:{' '}
                      <strong className="text-zinc-200 uppercase">{transportInfo.recommendedTopology}</strong> (
                      {transportInfo.provider})
                    </span>
                    <span>
                      TURN Relay:{' '}
                      <strong className={transportInfo.isTurnConfigured ? 'text-emerald-400' : 'text-amber-300'}>
                        {transportInfo.isTurnConfigured ? 'Configured' : 'STUN Direct'}
                      </strong>
                      {autoDegradedVideo ? ' · Auto-Degraded Video' : ''}
                    </span>
                  </div>
                )}
              </div>

              {/* Browser OS Permission Checklist */}
              <div className="space-y-2">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-200">
                  <Info className="w-4 h-4 shrink-0 text-sky-400 mt-0.5" />
                  <span>
                    Browser hardware permissions are checked live. If a device is denied, allow access via the site
                    lock icon in your address bar and click Rescan.
                  </span>
                </div>

                {[
                  {
                    name: 'Microphone Access',
                    status: deviceState.permissionStatus?.microphone || 'prompt',
                    action: startMicrophone,
                  },
                  {
                    name: 'Camera Access',
                    status: deviceState.permissionStatus?.camera || 'prompt',
                    action: startCamera,
                  },
                  {
                    name: 'Screen Capture Support',
                    status: deviceState.permissionStatus?.screen || 'prompt',
                    action: null,
                  },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-[#282A36]"
                  >
                    <div className="flex items-center gap-2">
                      {item.status === 'granted' ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : item.status === 'denied' ? (
                        <AlertCircle className="w-4 h-4 text-red-400" />
                      ) : (
                        <Shield className="w-4 h-4 text-zinc-400" />
                      )}
                      <span className="text-xs font-medium text-white">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-mono capitalize px-2 py-0.5 rounded-md ${
                          item.status === 'granted'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : item.status === 'denied'
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-white/[0.06] text-zinc-300'
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.status !== 'granted' && item.action && (
                        <button
                          type="button"
                          onClick={() => {
                            void item.action?.();
                          }}
                          className="px-2 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[11px] text-white cursor-pointer"
                        >
                          Request
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-t border-[#282A36] bg-[#0B0C0E] shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="text-xs text-zinc-400 hover:text-white transition cursor-pointer"
          >
            Reset media defaults
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(false)}
            className="px-4 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-semibold transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

const ToggleCard: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon?: React.ReactNode;
}> = ({ label, description, checked, onChange, icon }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className={`w-full flex items-start justify-between gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
      checked
        ? 'border-amber-400/35 bg-amber-400/[0.06]'
        : 'border-[#282A36] bg-[#0B0C0E] hover:border-white/20'
    }`}
  >
    <div className="space-y-0.5 min-w-0">
      <div className="flex items-center gap-1.5 text-xs font-medium text-white">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <p className="text-[11px] text-[#A1A1AA] leading-snug">{description}</p>
    </div>
    <span
      className={`mt-0.5 w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-amber-400 justify-end' : 'bg-zinc-700 justify-start'
      }`}
    >
      <span className="w-3.5 h-3.5 rounded-full bg-white shadow" />
    </span>
  </button>
);
