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
    exitFullscreen,
    showToast,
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
    } else {
      notifyStudentNavigation(modId);
      setActiveModule(modId);
    }
  };

  const handleExportNotes = async () => {
    setIsExporting(true);
    try {
      showToast('Packaging lecture notes & code bundle...');
      await exportLectureBundle({ session, participants });
      showToast('Lecture bundle downloaded');
    } catch {
      showToast('Failed to export lecture bundle');
    } finally {
      setIsExporting(false);
    }
  };

  const backHref = classroomId ? `/classroom/${encodeURIComponent(classroomId)}` : '/classroom';
  const teacherTabLabel = SURFACE_TABS.find((t) => t.id === teacherActivity.module)?.label || 'Stage';
  const statusDotColor =
    connectionStatus === 'connected'
      ? 'bg-emerald-400'
      : connectionStatus === 'reconnecting'
      ? 'bg-amber-400 animate-pulse'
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
          title={`Signaling status: ${connectionStatus}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor}`} />
          <span>{connectionStatus === 'connected' ? elapsedText : connectionStatus === 'reconnecting' ? 'Reconnecting' : 'Offline'}</span>
        </div>
      </div>

      {/* Center: Clean Surface Switcher (Glowing Amber Underline) */}
      <nav
        aria-label="Live Class Surfaces"
        className="flex items-center space-x-1 h-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0"
      >
        {SURFACE_TABS.map(({ id, label, icon: Icon }) => {
          const isActive = activeModule === id;
          const isTeacherHere = teacherActivity.module === id;

          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectSurface(id)}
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

              {userRole === 'student' && isTeacherHere && !isActive && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"
                  title={`Instructor is on ${label}`}
                />
              )}

              {isActive && (
                <span className="absolute bottom-0 left-2.5 right-2.5 h-[2px] rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Right: Sync Status CTA & Export Notes */}
      <div className="flex items-center space-x-2 shrink-0">
        {userRole === 'student' && followMode === 'independent' && (
          <button
            type="button"
            onClick={returnToTeacher}
            className="inline-flex items-center space-x-1.5 h-8 px-3 rounded-full bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-medium transition cursor-pointer"
            title={`Jump back to instructor's active surface (${teacherTabLabel})`}
          >
            <Radio className="w-3 h-3 animate-pulse" />
            <span className="hidden md:inline">Follow {teacherTabLabel}</span>
            <span className="md:hidden">Sync</span>
          </button>
        )}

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
      </div>
    </header>
  );
};
