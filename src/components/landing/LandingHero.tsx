'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Lock,
  Play,
  ShieldCheck,
  Terminal,
  Users,
} from 'lucide-react';
import { useTheme } from './ThemeContext';

type SuiteTabId = 'ide' | 'classroom' | 'lockdown';

const SUITE_PILLARS = [
  {
    index: '01',
    id: 'ide' as const,
    name: 'Cloud IDE & Compiler',
    tagline: 'Instant Developer Workspace',
    description:
      'Write, debug, and benchmark across 16 languages with Monaco IntelliSense, integrated shell, and structured practice sets.',
    href: '/ide',
    cta: 'Open Cloud IDE',
    accentText: 'text-amber-700 dark:text-amber-400',
    accentDot: 'bg-amber-600 dark:bg-amber-400',
    icon: Terminal,
  },
  {
    index: '02',
    id: 'classroom' as const,
    name: 'Virtual CS Classroom',
    tagline: 'Synchronous Lecture & Lab Suite',
    description:
      'Run live coding sessions with multi-cursor Code Studio, interactive Whiteboard, Slides, WebRTC stage, and auto-graded Labs.',
    href: '/classroom',
    cta: 'Enter Classroom',
    accentText: 'text-sky-700 dark:text-sky-400',
    accentDot: 'bg-sky-600 dark:bg-sky-400',
    icon: BookOpen,
  },
  {
    index: '03',
    id: 'lockdown' as const,
    name: 'Exam Lockdown Kiosk',
    tagline: 'Proctored Assessment Integrity',
    description:
      'Native Windows kiosk enforcement with display capture blocking, OS shortcut suppression, and continuous 10s answer checkpoints.',
    href: '/lockdown',
    cta: 'Explore Security',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    accentDot: 'bg-emerald-600 dark:bg-emerald-400',
    icon: ShieldCheck,
  },
];

const SUITE_TABS: { id: SuiteTabId; label: string; route: string; cta: string }[] = [
  { id: 'ide', label: '01 · Cloud IDE', route: '/ide', cta: 'Launch in /ide' },
  { id: 'classroom', label: '02 · Classroom Labs', route: '/classroom', cta: 'Open /classroom' },
  { id: 'lockdown', label: '03 · Exam Lockdown', route: '/lockdown', cta: 'Inspect /lockdown' },
];

const PREVIEW_SNIPPETS: Record<
  'python' | 'cpp',
  { label: string; file: string; lines: string[]; stdout: string; stats: string }
> = {
  python: {
    label: 'Python 3.12',
    file: 'quicksort_lab.py',
    lines: [
      'def partition(arr: list[int], low: int, high: int) -> int:',
      '    pivot = arr[high]',
      '    i = low - 1',
      '    for j in range(low, high):',
      '        if arr[j] <= pivot:',
      '            i += 1',
      '            arr[i], arr[j] = arr[j], arr[i]',
      '    arr[i + 1], arr[high] = arr[high], arr[i + 1]',
      '    return i + 1',
    ],
    stdout: 'Verified 12/12 unit tests · Runtime: 14ms · Memory: 11.4 MB',
    stats: 'Exit 0 · Sandbox Isolated',
  },
  cpp: {
    label: 'C++ 20',
    file: 'avl_rotation.cpp',
    lines: [
      'Node* rotateLeftRight(Node* z) {',
      '    z->left = rotateLeft(z->left);',
      '    Node* nextRoot = rotateRight(z);',
      '    updateHeight(z);',
      '    updateHeight(nextRoot);',
      '    return nextRoot;',
      '}',
    ],
    stdout: 'Compiled with clang++ 18 (-O3) · Height & BF invariants passed (4/4)',
    stats: 'Exit 0 · 8ms Compute',
  },
};

export const LandingHero: React.FC = () => {
  const { isDark } = useTheme();
  const [activeSuite, setActiveSuite] = useState<SuiteTabId>('ide');
  const [heroLang, setHeroLang] = useState<'python' | 'cpp'>('python');
  const [previewRunState, setPreviewRunState] = useState<'idle' | 'running' | 'done'>('done');

  const activeTabMeta = SUITE_TABS.find((t) => t.id === activeSuite) || SUITE_TABS[0];
  const snippet = PREVIEW_SNIPPETS[heroLang];

  const handleRunPreview = () => {
    setPreviewRunState('running');
    setTimeout(() => {
      setPreviewRunState('done');
    }, 350);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = SUITE_TABS.findIndex((t) => t.id === activeSuite);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveSuite(SUITE_TABS[(idx + 1) % SUITE_TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveSuite(SUITE_TABS[(idx - 1 + SUITE_TABS.length) % SUITE_TABS.length].id);
    }
  };

  const scrollToShowcase = () => {
    const el = document.getElementById('interactive-showcase');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      className={`relative overflow-hidden border-b pt-14 pb-20 sm:pt-20 sm:pb-24 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0B0C0E] text-zinc-100'
          : 'border-zinc-200/80 bg-[#FAFAFA] text-zinc-950'
      }`}
    >
      {/* Subtle static hairline dot pattern — zero WebGL noise */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)'
            : 'radial-gradient(rgba(24,24,27,0.07) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          maskImage: 'radial-gradient(ellipse 85% 70% at 50% 25%, black 35%, transparent 100%)',
        }}
      />

      {/* Soft top warmth without harsh color patches */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(255,145,0,0.09), transparent 70%)'
            : 'radial-gradient(ellipse 60% 100% at 50% 0%, rgba(234,88,12,0.055), transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Editorial Centered Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3.5 py-1 text-[12px] font-medium text-zinc-700 shadow-sm dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-600 dark:bg-amber-400" />
            <span>Academic &amp; Cloud Engineering Platform</span>
            <span className="text-zinc-300 dark:text-zinc-600">·</span>
            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
              16+ Languages
            </span>
          </div>

          <h1 className="mt-6 font-heading text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] dark:text-white">
            Write, Teach, and Assess Code Without Setup.
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-600 sm:text-lg dark:text-zinc-400">
            Cortex unifies an instant 16-language cloud IDE, synchronous computer science
            virtual labs with automated rubric grading, and a native exam lockdown environment.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/ide"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-zinc-950 px-5 text-sm font-medium text-white shadow-sm hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Launch Cloud IDE</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/classroom"
              prefetch={false}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 shadow-sm hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Users className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              <span>Enter Classroom Portal</span>
            </Link>

            <button
              type="button"
              onClick={scrollToShowcase}
              className="inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-current text-amber-600 dark:text-amber-400" />
              <span>Watch Walkthrough</span>
            </button>
          </div>
        </div>

        {/* 3 Clean Hairline Suite Overview Cards */}
        <div className="mt-14 grid grid-cols-1 gap-4 md:grid-cols-3">
          {SUITE_PILLARS.map((card) => {
            const Icon = card.icon;
            const isSelected = activeSuite === card.id;
            return (
              <div
                key={card.id}
                className={`group flex flex-col justify-between rounded-xl border p-5 transition-all duration-150 ${
                  isDark
                    ? isSelected
                      ? 'border-amber-500/40 bg-[#12141A]'
                      : 'border-white/[0.08] bg-[#111216] hover:border-white/[0.16]'
                    : isSelected
                      ? 'border-zinc-400 bg-white shadow-sm'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-800 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className={`font-mono text-[11px] font-semibold ${card.accentText}`}>
                        {card.index}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSuite(card.id)}
                      className="rounded-md px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.07] dark:hover:text-white transition-colors cursor-pointer"
                    >
                      {isSelected ? 'Previewing' : 'Preview'}
                    </button>
                  </div>

                  <h2 className="mt-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-white">
                    {card.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {card.tagline}
                  </p>
                  <p className="mt-3 text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {card.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-3.5 dark:border-white/[0.07]">
                  <Link
                    href={card.href}
                    prefetch={card.href === '/classroom' ? false : undefined}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-zinc-900 hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-400 transition-colors"
                  >
                    <span>{card.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                  <span className={`h-1.5 w-1.5 rounded-full ${card.accentDot}`} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive 3-Suite Workbench Switcher */}
        <div
          className={`mt-10 overflow-hidden rounded-2xl border shadow-sm transition-colors ${
            isDark
              ? 'border-white/[0.1] bg-[#111216] shadow-black/50'
              : 'border-zinc-200/90 bg-white shadow-zinc-900/[0.04]'
          }`}
        >
          {/* Switcher Chrome Header */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-b px-4 sm:px-5 ${
              isDark ? 'border-white/[0.08] bg-[#15171C]' : 'border-zinc-200 bg-zinc-50/80'
            }`}
          >
            <div
              role="tablist"
              aria-label="Interactive Suite Previews"
              onKeyDown={handleTabKeyDown}
              className="flex items-center gap-1 overflow-x-auto no-scrollbar"
            >
              {SUITE_TABS.map((tab) => {
                const selected = activeSuite === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`hero-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveSuite(tab.id)}
                    className={`relative whitespace-nowrap px-3.5 py-3 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'text-zinc-950 dark:text-white font-semibold border-b-2 border-amber-600 dark:border-amber-400'
                        : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 border-b-2 border-transparent'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <Link
              href={activeTabMeta.route}
              prefetch={activeTabMeta.route === '/classroom' ? false : undefined}
              className="inline-flex h-7 items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2.5 font-mono text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
            >
              <span>{activeTabMeta.cta}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {/* Tab Panel: 01 Cloud IDE */}
          <div
            role="tabpanel"
            aria-labelledby="hero-tab-ide"
            hidden={activeSuite !== 'ide'}
            tabIndex={0}
          >
            {activeSuite === 'ide' && (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Dark Code Editor Pane (purposefully dark for readability) */}
                <div className="min-w-0 lg:col-span-7 bg-[#0F1117] p-5 text-zinc-100 border-b lg:border-b-0 lg:border-r border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 mb-3.5">
                    <div className="flex items-center gap-2 font-mono text-[11.5px] text-zinc-400">
                      <Code2 className="h-3.5 w-3.5 text-amber-400" />
                      <span>{snippet.file}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {(['python', 'cpp'] as const).map((langKey) => (
                        <button
                          key={langKey}
                          type="button"
                          onClick={() => {
                            setHeroLang(langKey);
                            setPreviewRunState('done');
                          }}
                          className={`rounded px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer ${
                            heroLang === langKey
                              ? 'bg-amber-400 text-zinc-950 font-semibold'
                              : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          {PREVIEW_SNIPPETS[langKey].label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleRunPreview}
                        className="ml-1 inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30 transition-colors cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Run</span>
                      </button>
                    </div>
                  </div>

                  <pre className="overflow-x-auto font-mono text-[12px] leading-6 text-zinc-200">
                    {snippet.lines.map((line, i) => (
                      <div key={i} className="flex gap-4">
                        <span className="w-5 select-none text-right text-zinc-600">{i + 1}</span>
                        <span>{line}</span>
                      </div>
                    ))}
                  </pre>
                </div>

                {/* Output & Capabilities Summary Pane */}
                <div className="min-w-0 lg:col-span-5 flex flex-col justify-between p-5 bg-[#FAFAFA] dark:bg-[#14161D]">
                  <div className="space-y-4">
                    <div>
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Execution Output
                      </div>
                      <div className="mt-2 rounded-lg border border-zinc-200 bg-white p-3.5 font-mono text-[12px] dark:border-white/[0.08] dark:bg-[#0D0F14]">
                        {previewRunState === 'running' ? (
                          <div className="text-amber-600 dark:text-amber-400">
                            Compiling in isolated sandbox...
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>{snippet.stats}</span>
                            </div>
                            <p className="mt-1.5 text-zinc-700 dark:text-zinc-300 leading-relaxed">
                              {snippet.stdout}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        Included in Cloud IDE
                      </div>
                      <ul className="space-y-1.5 text-[12.5px] text-zinc-700 dark:text-zinc-300">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Monaco editor with breakpoints and call-stack debugger</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Interactive stdin, custom test cases, and micro-benchmarks</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>Built-in DSA practice problems and guided CS courses</span>
                        </li>
                      </ul>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-zinc-200 pt-3.5 dark:border-white/[0.08]">
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      Zero installs · Runs in browser
                    </span>
                    <Link
                      href="/challenges"
                      className="text-[12px] font-medium text-zinc-900 hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-400"
                    >
                      Browse Practice Hub &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tab Panel: 02 Classroom Labs */}
          <div
            role="tabpanel"
            aria-labelledby="hero-tab-classroom"
            hidden={activeSuite !== 'classroom'}
            tabIndex={0}
          >
            {activeSuite === 'classroom' && (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-7 bg-[#0F1117] p-5 text-zinc-100 border-b lg:border-b-0 lg:border-r border-zinc-800 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                    <span className="font-mono text-[11.5px] font-medium text-zinc-200">
                      CS-322: Data Structures Lab
                    </span>
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-400">
                        Stage
                      </span>
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-400">
                        Code Studio
                      </span>
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 text-zinc-400">
                        Whiteboard
                      </span>
                      <span className="rounded bg-amber-400/20 px-2 py-0.5 text-amber-300 font-semibold">
                        Labs
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[12px]">
                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-white">
                          Lab 04: AVL LR Rotation
                        </span>
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                          100/100
                        </span>
                      </div>
                      <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                        Implement `rotateLeftRight(Node* z)` in O(1) and maintain subtree height
                        invariants across all four sample test cases.
                      </p>
                      <div className="pt-1 font-mono text-[10.5px] text-zinc-500">
                        Rubric: Correctness (60 pts) · Balance Factor (40 pts)
                      </div>
                    </div>

                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3.5 space-y-2 font-mono">
                      <div className="text-[10.5px] text-zinc-400">
                        Live Test Suite Results
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between text-emerald-400">
                          <span>Case 1: Standard LR Tree</span>
                          <span>Passed (3ms)</span>
                        </div>
                        <div className="flex items-center justify-between text-emerald-400">
                          <span>Case 2: Subtree Re-link</span>
                          <span>Passed (4ms)</span>
                        </div>
                        <div className="flex items-center justify-between text-emerald-400">
                          <span>Case 3: Height Invariant</span>
                          <span>Passed (2ms)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 lg:col-span-5 flex flex-col justify-between p-5 bg-[#FAFAFA] dark:bg-[#14161D]">
                  <div className="space-y-3">
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Built for University Cohorts
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                      Interactive Teaching, Shared Code, and Rubric Grading
                    </h3>
                    <ul className="space-y-2 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>
                          Broadcast live editor buffers, observe individual students read-only, or run
                          multi-presenter screencasts.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>
                          3-panel Lab workbench with isolated evaluation, hidden grading cases, and
                          instructor qualitative feedback.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>
                          Live polls, Q&amp;A queue, slide annotations, and CSV attendance exports.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-zinc-200 pt-3.5 dark:border-white/[0.08]">
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      Role-aware · Instructor &amp; Student views
                    </span>
                    <Link
                      href="/classroom"
                      prefetch={false}
                      className="text-[12px] font-medium text-zinc-900 hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-400"
                    >
                      Open Classroom Portal &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Tab Panel: 03 Exam Lockdown */}
          <div
            role="tabpanel"
            aria-labelledby="hero-tab-lockdown"
            hidden={activeSuite !== 'lockdown'}
            tabIndex={0}
          >
            {activeSuite === 'lockdown' && (
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="min-w-0 lg:col-span-7 bg-[#0F1117] p-5 text-zinc-100 border-b lg:border-b-0 lg:border-r border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 font-mono text-[11.5px]">
                    <span className="inline-flex items-center gap-2 text-zinc-200">
                      <Lock className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Cortex Lockdown Examination Engine</span>
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10.5px] text-emerald-300">
                      Integrity Verified
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11.5px]">
                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3">
                      <div className="text-zinc-400">Display Affinity Mask</div>
                      <div className="mt-1 font-semibold text-white">WDA_EXCLUDEFROMCAPTURE</div>
                      <div className="mt-1 text-[10.5px] text-emerald-400">
                        Hardware screen capture blocked
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3">
                      <div className="text-zinc-400">Shortcut Suppression</div>
                      <div className="mt-1 font-semibold text-white">WH_KEYBOARD_LL Hook</div>
                      <div className="mt-1 text-[10.5px] text-emerald-400">
                        Alt+Tab / WinKey / PrintScreen intercepted
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3">
                      <div className="text-zinc-400">Process Watchdog</div>
                      <div className="mt-1 font-semibold text-white">1,500ms Host Audit</div>
                      <div className="mt-1 text-[10.5px] text-zinc-400">
                        40+ signature audit · Signed alerts
                      </div>
                    </div>
                    <div className="rounded-lg border border-white/[0.08] bg-[#161821] p-3">
                      <div className="text-zinc-400">Answer Checkpointing</div>
                      <div className="mt-1 font-semibold text-white">10s Auto-Save + Buffer</div>
                      <div className="mt-1 text-[10.5px] text-zinc-400">
                        Recovers offline work on reconnect
                      </div>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 lg:col-span-5 flex flex-col justify-between p-5 bg-[#FAFAFA] dark:bg-[#14161D]">
                  <div className="space-y-3">
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Controlled Coding Assessments
                    </div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                      Tamper-Resistant Exam Delivery &amp; Offline Resilience
                    </h3>
                    <p className="text-[12.5px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Students write and compile real code inside an isolated kiosk environment with
                      Safe Exam Browser (SEB) header enforcement, cryptographic audit logs, and
                      automatic offline submission queuing.
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-zinc-200 pt-3.5 dark:border-white/[0.08]">
                    <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                      Windows 10/11 x64 &amp; SEB compatible
                    </span>
                    <Link
                      href="/lockdown"
                      className="text-[12px] font-medium text-zinc-900 hover:text-amber-700 dark:text-zinc-200 dark:hover:text-amber-400"
                    >
                      Interactive Kiosk Demo &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
