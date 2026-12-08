'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useClassroom } from '@/context/ClassroomContext';
import { useFollowTeacher } from '@/context/FollowTeacherContext';
import { ClassroomModule } from '@/types/classroom';
import { exportLectureBundle } from '@/lib/classroom/lectureExport';
import {
  ArrowLeft,
  BookOpen,
  CheckSquare,
  Code2,
  Download,
  PenTool,
  Presentation,
  Radio,
  Settings,
  Video,
} from 'lucide-react';

interface SurfaceTab {
  id: ClassroomModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SURFACE_TABS: SurfaceTab[] = [
  { id: 'meeting', label: 'Stage', icon: Video },
  { id: 'code', label: 'Code Studio', icon: Code2 },
  { id: 'whiteboard', label: 'Whiteboard', icon: PenTool },
  { id: 'presentation', label: 'Slides', icon: Presentation },
  { id: 'assignments', label: 'Labs', icon: CheckSquare },
  { id: 'resources', label: 'Files', icon: BookOpen },
];

const formatElapsed = (ms: number): string => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const ClassroomHeader: React.FC = () => {
  const {
    classroomId,
    session,
    userRole,
    activeModule,
    setActiveModule,
    connectionStatus,
    participants,
    callJoinedAt,
    setIsSettingsOpen,
    exitFullscreen,
    showToast,
    mediaStats,
    chatMessages,
    activePoll,
    getAttendanceSnapshot,
  } = useClassroom();

  const { followMode, teacherActivity, returnToTeacher, broadcastTeacherActivity, notifyStudentNavigation } =
    useFollowTeacher();

  const [elapsedText, setElapsedText] = useState('00:00');
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    const startAt = callJoinedAt || Date.now();
    const update = () => setElapsedText(formatElapsed(Date.now() - startAt));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [callJoinedAt]);

  const handleSelectSurface = (modId: ClassroomModule) => {
    if (userRole === 'teacher') {
      setActiveModule(modId);
      broadcastTeacherActivity({
        module: modId,
        subLocation: SURFACE_TABS.find((t) => t.id === modId)?.label,
        timestamp: Date.now(),
      });
    } else if (session?.permissions?.allowIndependentMode) {
      notifyStudentNavigation(modId, SURFACE_TABS.find((t) => t.id === modId)?.label);
    }
  };

  const handleExportNotes = async () => {
    setIsExporting(true);
    try {
      showToast('Packaging lecture notes, attendance CSV, whiteboard & code bundle...');
      let codeFiles: any[] = [];
      let whiteboardPages: any[] = [];
      if (typeof window !== 'undefined' && window.localStorage) {
        const roomKey = classroomId || session.id || 'live';
        try {
          const rawCode = window.localStorage.getItem(`cortex_codestudio_export_${roomKey}`);
          if (rawCode) {
            const parsedCode = JSON.parse(rawCode);
            if (Array.isArray(parsedCode)) codeFiles = parsedCode;
          }
        } catch {}
        try {
          const rawWb = window.localStorage.getItem(`cortex_whiteboard_${roomKey}`);
          if (rawWb) {
            const parsedWb = JSON.parse(rawWb);
            if (Array.isArray(parsedWb?.pages)) whiteboardPages = parsedWb.pages;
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
        activePoll: activePoll ? { question: activePoll.question, options: activePoll.options } : null,
      });
      showToast('Lecture & attendance bundle downloaded');
    } catch {
      showToast('Failed to export lecture bundle');
    } finally {
      setIsExporting(false);
    }
  };

  const backHref = classroomId ? `/classroom?classroomId=${encodeURIComponent(classroomId)}` : '/classroom';
  const activeTabInfo = SURFACE_TABS.find((t) => t.id === activeModule) || SURFACE_TABS[0];
  const ActiveTabIcon = activeTabInfo.icon;
  const statusDotColor =
    connectionStatus === 'connected'
      ? 'bg-emerald-400'
      : connectionStatus === 'reconnecting'
      ? 'bg-amber-400'
      : 'bg-red-500';

  return (
    <header className="h-12 bg-[#070708] border-b border-white/[0.08] px-3 sm:px-4 flex items-center justify-between gap-3 select-none shrink-0 z-20">
      {/* Left: Back link, Course Identity, Live Connection & Timer */}
      <div className="flex items-center space-x-2.5 min-w-0 shrink-0">
        <Link
          href={backHref}
          prefetch={false}
          onClick={() => {
            exitFullscreen().catch(() => {});
          }}
          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
          title="Back to Classroom"
          aria-label="Back to Classroom"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div className="flex items-center space-x-2 min-w-0">
          <span
            className="text-xs font-mono font-semibold text-amber-400 tracking-wide shrink-0"
            title={session.title}
          >
            {session.courseCode || session.id}
          </span>
          <span className="hidden xl:inline text-xs font-medium text-zinc-200 truncate max-w-[200px]" title={session.title}>
            {session.title}
          </span>
        </div>

        <span className="h-3.5 w-px bg-white/[0.08] hidden sm:inline-block" />

        <div
          className="hidden sm:inline-flex items-center space-x-1.5 text-[11px] text-zinc-400 tabular-nums"
          title={
            mediaStats.quality !== 'idle'
              ? `WebRTC: ${mediaStats.quality.toUpperCase()}${mediaStats.rttMs !== null ? ` · ${mediaStats.rttMs}ms RTT` : ''}${mediaStats.bitrateKbps !== null ? ` · ${mediaStats.bitrateKbps} kbps out` : ''}${mediaStats.packetLossPct !== null ? ` · ${mediaStats.packetLossPct}% loss` : ''}`
              : `Signaling status: ${connectionStatus}`
          }
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              mediaStats.quality === 'poor'
                ? 'bg-red-400'
                : mediaStats.quality === 'fair'
                ? 'bg-amber-400'
                : statusDotColor
            }`}
          />
          <span>{connectionStatus === 'connected' ? elapsedText : connectionStatus === 'reconnecting' ? 'Reconnecting' : 'Offline'}</span>
          {mediaStats.rttMs !== null && connectionStatus === 'connected' && (
            <span className="text-[10px] font-mono text-zinc-500 hidden md:inline">
              {mediaStats.rttMs}ms
            </span>
          )}
        </div>
      </div>

      {/* Center: Surface Switcher (Teacher always, or Student when allowIndependentMode is ON) */}
      {userRole === 'teacher' || session?.permissions?.allowIndependentMode ? (
        <nav
          aria-label="Live Class Surfaces"
          className="flex items-center space-x-1 h-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0"
        >
          {SURFACE_TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeModule === id;

            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectSurface(id)}
                aria-current={isActive ? 'page' : undefined}
                className={
                  isActive
                    ? 'relative flex items-center space-x-1.5 px-3 h-12 whitespace-nowrap shrink-0 text-[13.5px] font-semibold tracking-[-0.01em] text-amber-400 cursor-pointer'
                    : 'group flex items-center space-x-1.5 px-3 h-8 whitespace-nowrap shrink-0 rounded-lg text-[13.5px] font-medium tracking-[-0.01em] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors cursor-pointer'
                }
              >
                <Icon
                  className={
                    isActive
                      ? 'w-4 h-4 shrink-0 text-amber-400'
                      : 'w-4 h-4 shrink-0 text-zinc-500 group-hover:text-zinc-300 transition-colors'
                  }
                />
                <span>{label}</span>

                {isActive && (
                  <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-amber-400" />
                )}
              </button>
            );
          })}
        </nav>
      ) : (
        <div
          aria-label="Following Instructor Surface"
          className="flex items-center space-x-2 px-3.5 h-8 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-zinc-300 whitespace-nowrap min-w-0"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          <ActiveTabIcon className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">
            Following Instructor: <strong className="text-amber-300 font-semibold">{activeTabInfo.label}</strong>
          </span>
        </div>
      )}

      {/* Right: Quick Settings & Teacher Lecture Bundle Export */}
      <div className="flex items-center space-x-2 shrink-0">
        {userRole === 'teacher' && (
          <button
            type="button"
            onClick={handleExportNotes}
            disabled={isExporting}
            className="inline-flex items-center space-x-1.5 h-8 px-3 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-300 hover:text-white text-xs font-medium transition disabled:opacity-50 cursor-pointer"
            title="Download lecture notes & code bundle"
            aria-label="Export lecture bundle"
          >
            <Download className="w-3.5 h-3.5 text-zinc-400" />
            <span className="hidden lg:inline">{isExporting ? 'Exporting...' : 'Export Notes'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-300 hover:text-white transition cursor-pointer"
          title="Classroom Settings (Audio, Video, Governance & Network)"
          aria-label="Open classroom settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
