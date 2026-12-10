'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Code2,
  FileCheck,
  PenTool,
} from 'lucide-react';
import { useTheme } from './ThemeContext';

type ClassroomTabId = 'studio' | 'whiteboard' | 'gradebook';

const CLASSROOM_TABS: { id: ClassroomTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'studio', label: 'Code Studio & Live Sync', icon: Code2 },
  { id: 'whiteboard', label: 'Whiteboard & Lecture Stage', icon: PenTool },
  { id: 'gradebook', label: 'Labs & Rubric Grading', icon: Award },
];

export const ClassroomProductShowcase: React.FC = () => {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<ClassroomTabId>('studio');

  return (
    <section
      id="cortex-classroom"
      className={`border-b py-20 sm:py-24 scroll-mt-32 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0D0F13] text-zinc-100'
          : 'border-zinc-200/80 bg-white text-zinc-950'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-[11px] font-semibold text-sky-700 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-sky-400">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>02 · Virtual CS Classroom</span>
            </div>
            <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
              Synchronous Computer Science Lectures and Live Labs
            </h2>
            <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
              Run full lectures and lab hours in one room: broadcast code buffers, co-edit with
              students, draw algorithm diagrams on the whiteboard, and collect auto-graded
              submissions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/classroom?tab=teams"
              prefetch={false}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
            >
              Project Teams
            </Link>
            <Link
              href="/classroom"
              prefetch={false}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Enter Classroom Suite</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Accessible Tabs */}
        <div
          role="tablist"
          aria-label="Classroom Features"
          className="mb-6 flex gap-2 border-b border-zinc-200 dark:border-white/[0.08] overflow-x-auto no-scrollbar"
        >
          {CLASSROOM_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`classroom-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap px-3.5 pb-3 text-xs sm:text-[13px] font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'border-b-2 border-sky-600 text-sky-700 font-semibold dark:border-sky-400 dark:text-sky-300'
                    : 'border-b-2 border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Panel 1: Code Studio */}
        {activeTab === 'studio' && (
          <div
            role="tabpanel"
            aria-labelledby="classroom-tab-studio"
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 sm:p-6 dark:border-white/[0.08] dark:bg-[#111216]"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="font-mono font-semibold text-zinc-900 dark:text-white">
                  CS-301 · Distributed Systems Lab
                </span>
                <span className="font-mono text-zinc-500 dark:text-zinc-400">
                  24 participants connected
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="rounded border border-sky-500/25 bg-sky-500/10 px-2 py-0.5 text-sky-700 dark:text-sky-300">
                  CRDT Sync Active
                </span>
                <span className="rounded border border-zinc-200 bg-white px-2 py-0.5 text-zinc-600 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-400">
                  WebSocket Room
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-[#0F1117] p-4 font-mono text-xs text-zinc-200 overflow-x-auto space-y-1.5">
              <div className="flex gap-4">
                <span className="w-5 select-none text-right text-zinc-600">1</span>
                <span>
                  <span className="text-sky-400">package</span> main
                </span>
              </div>
              <div className="flex gap-4">
                <span className="w-5 select-none text-right text-zinc-600">2</span>
                <span>
                  <span className="text-sky-400">import</span>{' '}
                  <span className="text-amber-300">&quot;sync&quot;</span>
                </span>
              </div>
              <div className="flex gap-4">
                <span className="w-5 select-none text-right text-zinc-600">3</span>
                <span>
                  <span className="text-sky-400">type</span>{' '}
                  <span className="text-emerald-300">RaftNode</span>{' '}
                  <span className="text-sky-400">struct</span> {'{'}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="w-5 select-none text-right text-zinc-600">4</span>
                <span className="pl-4 text-zinc-300">mu sync.RWMutex</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Instructor Cursor
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="w-5 select-none text-right text-zinc-600">5</span>
                <span className="pl-4 text-zinc-300">peers []string</span>
                <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                  Student Workspace Observation
                </span>
              </div>
              <div className="flex gap-4">
                <span className="w-5 select-none text-right text-zinc-600">6</span>
                <span>{'}'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab Panel 2: Whiteboard & AV Stage */}
        {activeTab === 'whiteboard' && (
          <div
            role="tabpanel"
            aria-labelledby="classroom-tab-whiteboard"
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 sm:p-6 dark:border-white/[0.08] dark:bg-[#111216]"
          >
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="min-w-0 lg:col-span-2 flex min-h-[260px] flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 dark:border-white/[0.08] dark:bg-[#0D0F14]">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3 dark:border-white/[0.06]">
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-sky-700 dark:text-sky-400">
                    <PenTool className="h-3.5 w-3.5" />
                    <span>Synchronized Whiteboard &amp; Annotated Slides</span>
                  </span>
                  <span className="font-mono text-[11px] text-zinc-500">Live Vector Sync</span>
                </div>

                <div className="my-6 space-y-3 text-center font-mono">
                  <div className="text-base font-semibold text-zinc-900 sm:text-lg dark:text-zinc-100">
                    T(n) = 2T(n/2) + O(n) &rArr; O(n log n)
                  </div>
                  <div className="text-xs text-sky-700 dark:text-sky-400">
                    For every graph G(V, E): sum of degrees equals 2|E|
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-zinc-100 pt-3 font-mono text-[11px] text-zinc-500 dark:border-white/[0.06]">
                  <span>Exportable Lecture Bundle (.zip)</span>
                  <span>Instructor Lock Supported</span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  WebRTC Stage &amp; Screencasts
                </div>

                {[
                  { initials: 'PC', name: 'Prof. Chen', role: 'Host · Presenting IDE', status: 'Live' },
                  { initials: 'AK', name: 'Alex K.', role: 'Student · Unmuted', status: 'Audio' },
                  { initials: 'SM', name: 'Sarah M.', role: 'Student · Hand Raised', status: 'Queue' },
                ].map((person) => (
                  <div
                    key={person.name}
                    className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-3 dark:border-white/[0.08] dark:bg-[#0D0F14]"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 font-mono text-xs font-semibold text-zinc-800 dark:border-white/10 dark:bg-zinc-800 dark:text-zinc-200">
                        {person.initials}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-zinc-950 dark:text-white">
                          {person.name}
                        </div>
                        <div className="font-mono text-[10.5px] text-zinc-500 dark:text-zinc-400">
                          {person.role}
                        </div>
                      </div>
                    </div>
                    <span className="rounded bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {person.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab Panel 3: Gradebook & Labs */}
        {activeTab === 'gradebook' && (
          <div
            role="tabpanel"
            aria-labelledby="classroom-tab-gradebook"
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 sm:p-6 dark:border-white/[0.08] dark:bg-[#111216]"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-zinc-900 dark:text-white">
                <FileCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Automated Lab Evaluation · Lab 04</span>
              </div>
              <span className="rounded bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Score: 100 / 100
              </span>
            </div>

            <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#0D0F14]">
                <div className="font-mono text-[10.5px] text-zinc-500">Test Case Accuracy</div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  12 / 12 Passed
                </div>
                <div className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  Includes hidden edge-case grading
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#0D0F14]">
                <div className="font-mono text-[10.5px] text-zinc-500">Rubric Alignment</div>
                <div className="mt-1 font-mono text-lg font-bold text-zinc-900 dark:text-white">
                  3 Criteria Graded
                </div>
                <div className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  Instructor qualitative feedback included
                </div>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-white/[0.08] dark:bg-[#0D0F14]">
                <div className="font-mono text-[10.5px] text-zinc-500">Evaluation Runtime</div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-700 dark:text-amber-400">
                  14ms Avg
                </div>
                <div className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                  Isolated sandbox timeout enforcement
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 font-mono text-xs space-y-2 dark:border-white/[0.08] dark:bg-[#0D0F14]">
              {[
                { label: 'Test 01: Standard Array Partitioning', time: '2ms' },
                { label: 'Test 02: Large Input Stress Test (N = 100,000)', time: '8ms' },
                { label: 'Test 03: Duplicate & Negative Boundary Values', time: '1ms' },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between border-b border-zinc-100 pb-2 last:border-b-0 last:pb-0 dark:border-white/[0.06]"
                >
                  <span className="inline-flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{row.label}</span>
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Passed ({row.time})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
