import React from 'react';

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded bg-zinc-200/80 dark:bg-white/[0.06] ${className}`}
    />
  );
}

const EDITOR_LINE_WIDTHS = [
  'w-48',
  'w-32',
  'w-0',
  'w-40',
  'w-64',
  'w-56',
  'w-72',
  'w-60',
  'w-0',
  'w-44',
  'w-52',
  'w-36',
  'w-64',
  'w-28',
];

const EDITOR_LINE_INDENTS = [
  '',
  '',
  '',
  '',
  'ml-6',
  'ml-6',
  'ml-6',
  'ml-6',
  '',
  '',
  'ml-6',
  'ml-12',
  'ml-6',
  '',
];

export function EditorSkeleton({
  isDarkMode = true,
  className = '',
}: {
  isDarkMode?: boolean;
  className?: string;
}) {
  const pulseBg = isDarkMode ? 'bg-white/[0.06]' : 'bg-zinc-200/80';
  const gutterBg = isDarkMode ? 'bg-[#0A0A0C] border-white/[0.05]' : 'bg-[#F8F9FA] border-zinc-200/80';
  const rootBg = isDarkMode ? 'bg-[#0D0E12]' : 'bg-white';

  return (
    <div
      aria-label="Loading editor"
      role="status"
      className={`flex h-full w-full overflow-hidden select-none ${rootBg} ${className}`}
    >
      {/* Line number gutter */}
      <div className={`w-12 shrink-0 py-3 px-2 border-r flex flex-col items-end space-y-2.5 ${gutterBg}`}>
        {EDITOR_LINE_WIDTHS.map((_, i) => (
          <div key={i} className={`h-3 w-4 rounded animate-pulse ${pulseBg}`} />
        ))}
      </div>

      {/* Code lines */}
      <div className="flex-1 py-3 px-4 flex flex-col space-y-2.5 overflow-hidden">
        {EDITOR_LINE_WIDTHS.map((widthClass, i) => (
          <div key={i} className="h-3 flex items-center">
            {widthClass !== 'w-0' && (
              <div
                className={`h-3 rounded animate-pulse ${pulseBg} ${widthClass} ${EDITOR_LINE_INDENTS[i] || ''}`}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function OutputPanelSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-label="Running program"
      role="status"
      className={`space-y-3 py-1 select-none ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-20 rounded-full" />
          <Skeleton className="h-3.5 w-28" />
        </div>
        <Skeleton className="h-3.5 w-16" />
      </div>
      <div className="rounded-md border border-black/[0.06] dark:border-white/[0.07] p-3 space-y-2.5">
        <Skeleton className="h-3 w-3/5" />
        <Skeleton className="h-3 w-2/3" />
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-4/5" />
      </div>
    </div>
  );
}

export function PracticeResultSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      aria-label="Evaluating test cases"
      role="status"
      className={`space-y-3 py-1 select-none ${className}`}
    >
      <div className="flex items-center gap-3">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-20 rounded-md" />
      </div>
      <div className="space-y-2 pt-1">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-10 w-full rounded-md" />
      </div>
    </div>
  );
}

export function VisualizationSkeleton({
  isDarkMode = true,
  activeFileName,
}: {
  isDarkMode?: boolean;
  activeFileName?: string;
}) {
  const pulseBg = isDarkMode ? 'bg-white/[0.06]' : 'bg-zinc-200/80';
  const cardBg = isDarkMode ? 'bg-[#121318] border-[#1E2028]' : 'bg-white border-zinc-200';
  const rootBg = isDarkMode ? 'bg-[#0E0F12]' : 'bg-zinc-50';

  return (
    <div
      aria-label={activeFileName ? `Tracing ${activeFileName}` : 'Loading visualization'}
      role="status"
      className={`h-full w-full flex flex-col overflow-hidden select-none ${rootBg}`}
    >
      {/* Top Scrubber Bar Skeleton */}
      <div className={`px-3 py-2 border-b flex items-center justify-between gap-3 ${cardBg}`}>
        <div className="flex items-center gap-2">
          <div className={`h-6 w-16 rounded animate-pulse ${pulseBg}`} />
          <div className={`h-6 w-6 rounded animate-pulse ${pulseBg}`} />
          <div className={`h-6 w-6 rounded animate-pulse ${pulseBg}`} />
          <div className={`h-3.5 w-24 rounded animate-pulse ${pulseBg}`} />
        </div>
        <div className={`h-2 flex-1 max-w-xs rounded-full animate-pulse ${pulseBg}`} />
        <div className={`h-6 w-20 rounded animate-pulse ${pulseBg}`} />
      </div>

      {/* Main Stack / Heap / Output Skeleton */}
      <div className="flex-1 p-4 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden">
        <div className={`rounded-lg border p-3.5 space-y-3 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className={`h-3.5 w-28 rounded animate-pulse ${pulseBg}`} />
            <div className={`h-4 w-12 rounded-full animate-pulse ${pulseBg}`} />
          </div>
          <div className="space-y-2.5 pt-1">
            <div className={`h-12 w-full rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-12 w-full rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-12 w-4/5 rounded-md animate-pulse ${pulseBg}`} />
          </div>
        </div>
        <div className={`rounded-lg border p-3.5 space-y-3 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className={`h-3.5 w-32 rounded animate-pulse ${pulseBg}`} />
            <div className={`h-4 w-14 rounded-full animate-pulse ${pulseBg}`} />
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className={`h-16 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-16 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-16 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-16 rounded-md animate-pulse ${pulseBg}`} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function IdeWorkspaceSkeleton({ isDarkMode = true }: { isDarkMode?: boolean }) {
  const pulseBg = isDarkMode ? 'bg-white/[0.06]' : 'bg-zinc-200/80';
  const shellBg = isDarkMode ? 'bg-[#0A0A0C]' : 'bg-[#F4F4F6]';
  const panelBg = isDarkMode ? 'bg-[#101014]' : 'bg-white';
  const borderCol = isDarkMode ? 'border-white/[0.06]' : 'border-zinc-200';

  return (
    <div
      aria-label="Loading IDE workspace"
      role="status"
      className={`h-screen w-screen flex overflow-hidden select-none ${shellBg}`}
    >
      {/* Left Activity Rail Skeleton */}
      <div className={`w-12 shrink-0 border-r flex flex-col items-center py-3 justify-between ${panelBg} ${borderCol}`}>
        <div className="flex flex-col items-center space-y-3">
          <div className={`w-7 h-7 rounded-lg animate-pulse ${pulseBg}`} />
          <div className="w-6 h-px bg-white/[0.06]" />
          <div className={`w-7 h-7 rounded-md animate-pulse ${pulseBg}`} />
          <div className={`w-7 h-7 rounded-md animate-pulse ${pulseBg}`} />
          <div className={`w-7 h-7 rounded-md animate-pulse ${pulseBg}`} />
          <div className={`w-7 h-7 rounded-md animate-pulse ${pulseBg}`} />
        </div>
        <div className="flex flex-col items-center space-y-3">
          <div className={`w-7 h-7 rounded-md animate-pulse ${pulseBg}`} />
          <div className={`w-7 h-7 rounded-full animate-pulse ${pulseBg}`} />
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Tab & Action Bar Skeleton */}
        <div className={`h-11 shrink-0 border-b px-3 flex items-center justify-between ${panelBg} ${borderCol}`}>
          <div className="flex items-center space-x-2">
            <div className={`h-7 w-28 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-7 w-24 rounded-md animate-pulse ${pulseBg}`} />
          </div>
          <div className="flex items-center space-x-2">
            <div className={`h-7 w-24 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-7 w-20 rounded-md animate-pulse ${pulseBg}`} />
            <div className={`h-7 w-7 rounded-md animate-pulse ${pulseBg}`} />
          </div>
        </div>

        {/* Sub-toolbar Skeleton */}
        <div className={`h-8 shrink-0 border-b px-3 flex items-center justify-between ${shellBg} ${borderCol}`}>
          <div className={`h-3 w-40 rounded animate-pulse ${pulseBg}`} />
          <div className="flex items-center space-x-2">
            <div className={`h-5 w-16 rounded animate-pulse ${pulseBg}`} />
            <div className={`h-5 w-16 rounded animate-pulse ${pulseBg}`} />
          </div>
        </div>

        {/* Split Body: Sidebar + Editor/Bottom */}
        <div className="flex-1 flex min-h-0">
          {/* Explorer Sidebar Skeleton */}
          <div className={`hidden md:flex w-60 shrink-0 border-r flex-col p-3 space-y-3 ${panelBg} ${borderCol}`}>
            <div className="flex items-center justify-between">
              <div className={`h-3 w-24 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-4 w-10 rounded animate-pulse ${pulseBg}`} />
            </div>
            <div className="space-y-2.5 pt-1">
              <div className={`h-3.5 w-32 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-3.5 w-28 ml-3 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-3.5 w-36 ml-3 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-3.5 w-24 ml-3 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-3.5 w-30 rounded animate-pulse ${pulseBg}`} />
              <div className={`h-3.5 w-28 ml-3 rounded animate-pulse ${pulseBg}`} />
            </div>
          </div>

          {/* Editor + Bottom Output Skeleton */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 min-h-0">
              <EditorSkeleton isDarkMode={isDarkMode} />
            </div>

            {/* Bottom Workbench Skeleton */}
            <div className={`h-44 shrink-0 border-t flex flex-col ${panelBg} ${borderCol}`}>
              <div className={`h-9 border-b px-3 flex items-center space-x-3 ${borderCol}`}>
                <div className={`h-4 w-16 rounded animate-pulse ${pulseBg}`} />
                <div className={`h-4 w-16 rounded animate-pulse ${pulseBg}`} />
                <div className={`h-4 w-20 rounded animate-pulse ${pulseBg}`} />
                <div className={`h-4 w-20 rounded animate-pulse ${pulseBg}`} />
              </div>
              <div className="flex-1 p-3 space-y-2.5">
                <div className={`h-3 w-48 rounded animate-pulse ${pulseBg}`} />
                <div className={`h-3 w-72 rounded animate-pulse ${pulseBg}`} />
                <div className={`h-3 w-56 rounded animate-pulse ${pulseBg}`} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
