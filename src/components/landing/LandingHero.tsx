'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Code2, Lock, Play, Terminal } from 'lucide-react';
import { ArcordPillLink, SoundTogglePill } from './ArcordPrimitives';

type HeroBeat = 0 | 1 | 2 | 3;

const BEAT_META: Record<
  HeroBeat,
  {
    bg: string;
    ink: string;
    muted: string;
    glow?: string;
    giantWord: string;
    giantClass: string;
    kicker: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
    ctaPrefetch?: boolean;
    pillVariant: 'ink' | 'light-outline' | 'dark-outline';
    tabLabel: string;
  }
> = {
  0: {
    bg: '#E2D4BE',
    ink: '#0B0B0B',
    muted: '#45413C',
    giantWord: '',
    giantClass: 'opacity-0',
    kicker: 'Cortex Platform · Unified Coding System',
    title: 'Write, teach, and assess code.',
    subtitle:
      'Zero setup from lecture hall to examination room: cloud IDE, real-time virtual labs, and native lockdown software.',
    ctaLabel: 'Open Cloud IDE',
    ctaHref: '/ide',
    pillVariant: 'ink',
    tabLabel: '00 · Overview',
  },
  1: {
    bg: '#161311',
    ink: '#F4F2EE',
    muted: '#A49F98',
    glow: 'radial-gradient(60% 55% at 50% 42%, rgba(58, 51, 45, 0.85) 0%, rgba(22, 19, 17, 0) 100%)',
    giantWord: 'CLOUD IDE',
    giantClass: 'text-[#E2D4BE]/[0.13]',
    kicker: '01 · Developer Workspace',
    title: 'Cortex Cloud IDE',
    subtitle:
      '16 sandboxed runtimes, Monaco IntelliSense, step debugger, SQL visualizer, and interactive shell with sub-50ms cold start.',
    ctaLabel: 'Launch Cloud IDE',
    ctaHref: '/ide',
    pillVariant: 'light-outline',
    tabLabel: '01 · Cloud IDE',
  },
  2: {
    bg: '#CBC5BB',
    ink: '#0B0B0B',
    muted: '#45413C',
    giantWord: 'CLASSROOM',
    giantClass: 'text-[#0B0B0B]/[0.09]',
    kicker: '02 · Synchronous Virtual Labs',
    title: 'Cortex Classroom',
    subtitle:
      'Synchronized instructor buffers, WebRTC AV stage, collaborative vector whiteboard, and automated test-case rubric grading.',
    ctaLabel: 'Enter Classroom Portal',
    ctaHref: '/classroom',
    ctaPrefetch: false,
    pillVariant: 'dark-outline',
    tabLabel: '02 · Classroom',
  },
  3: {
    bg: '#173C46',
    ink: '#F4F2EE',
    muted: '#C8D3D6',
    glow: 'radial-gradient(60% 55% at 50% 42%, rgba(44, 102, 118, 0.45) 0%, rgba(23, 60, 70, 0) 100%)',
    giantWord: 'LOCKDOWN',
    giantClass: 'text-[#FFC58C]/[0.14]',
    kicker: '03 · Proctored Exam Kiosk',
    title: 'Cortex Lockdown',
    subtitle:
      'Hardware display affinity capture defense, low-level key interception, 10-second offline buffer recovery, and signed audit logs.',
    ctaLabel: 'Explore Lockdown Suite',
    ctaHref: '/lockdown',
    pillVariant: 'light-outline',
    tabLabel: '03 · Lockdown',
  },
};

const MINI_IDE_FILES = {
  python: {
    tab: 'quicksort.py',
    badge: 'Python 3.12 · 24ms',
    code: [
      'def quicksort(arr: list[int]) -> list[int]:',
      '    if len(arr) <= 1:',
      '        return arr',
      '    pivot = arr[len(arr) // 2]',
      '    left = [x for x in arr if x < pivot]',
      '    mid = [x for x in arr if x == pivot]',
      '    right = [x for x in arr if x > pivot]',
      '    return quicksort(left) + mid + quicksort(right)',
      '',
      'print("Sorted:", quicksort([34, 7, 23, 32, 5, 62]))',
    ],
    stdout: 'Sorted: [5, 7, 23, 32, 34, 62]   ·   Exit Code 0',
  },
  cpp: {
    tab: 'avltree.cpp',
    badge: 'LLVM Clang 18 -O3 · 9ms',
    code: [
      '#include <iostream>',
      '#include <algorithm>',
      '',
      'int balanceFactor(int lh, int rh) {',
      '    return lh - rh;',
      '}',
      '',
      'int main() {',
      '    std::cout << "AVL LR Invariant: bf = " << balanceFactor(3, 2) << "\\n";',
      '}',
    ],
    stdout: 'AVL LR Invariant: bf = 1   ·   Exit Code 0',
  },
} as const;

export const LandingHero: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const manualOverrideUntilRef = useRef<number>(0);
  const [activeBeat, setActiveBeat] = useState<HeroBeat>(0);
  const [miniLang, setMiniLang] = useState<'python' | 'cpp'>('python');
  const [miniRunStatus, setMiniRunStatus] = useState<'idle' | 'running' | 'done'>('done');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.dispatchEvent(new CustomEvent('cortex-hero-beat-change', { detail: activeBeat }));
  }, [activeBeat]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const updateFromScroll = () => {
      rafId = null;
      // Skip automatic scroll override right after manual beat click
      if (performance.now() < manualOverrideUntilRef.current) return;
      if (window.innerWidth < 1024) return;

      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / totalScrollable));

      let next: HeroBeat = 0;
      if (progress < 0.19) next = 0;
      else if (progress < 0.46) next = 1;
      else if (progress < 0.74) next = 2;
      else next = 3;

      setActiveBeat((prev) => (prev === next ? prev : next));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(updateFromScroll);
      }
    };

    updateFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleSelectBeat = (beat: HeroBeat) => {
    manualOverrideUntilRef.current = performance.now() + 900;
    setActiveBeat(beat);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && sectionRef.current) {
      const topOffset = sectionRef.current.offsetTop;
      const scrollable = Math.max(0, sectionRef.current.offsetHeight - window.innerHeight);
      const targets: Record<HeroBeat, number> = { 0: 0, 1: 0.32, 2: 0.60, 3: 0.90 };
      const targetY = topOffset + scrollable * targets[beat];
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    }
  };

  const handleRunMini = () => {
    setMiniRunStatus('running');
    setTimeout(() => setMiniRunStatus('done'), 260);
  };

  const meta = BEAT_META[activeBeat];
  const isTilted = activeBeat === 0;
  const activeMini = MINI_IDE_FILES[miniLang];
  const screenMode: 'ide' | 'classroom' | 'lockdown' =
    activeBeat === 2 ? 'classroom' : activeBeat === 3 ? 'lockdown' : 'ide';

  return (
    <section
      id="top"
      ref={sectionRef}
      data-active-beat={activeBeat}
      className="relative lg:min-h-[340vh]"
      style={{
        backgroundColor: meta.bg,
        color: meta.ink,
        transition:
          'background-color 0.42s cubic-bezier(0.2, 0.7, 0.2, 1), color 0.42s cubic-bezier(0.2, 0.7, 0.2, 1)',
      }}
    >
      <div className="lg:sticky lg:top-0 lg:h-[100svh] min-h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-20 pb-6 sm:pt-24 sm:pb-8 lg:pt-24">
        {/* Soft Ambient Radial Glow for Dark Beats */}
        {meta.glow && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{ backgroundImage: meta.glow }}
            aria-hidden="true"
          />
        )}

        {/* Sweeping Signature Cord Ribbon behind Opening Tilted Frame */}
        <svg
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 right-0 top-[18%] h-[52%] w-full transition-opacity duration-500 ${
            activeBeat === 0 ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <path
            d="M 190 365 C 210 135, 390 85, 585 95 C 790 105, 920 185, 935 305 C 948 395, 1085 415, 1465 408"
            fill="none"
            stroke="#121010"
            strokeWidth="128"
            strokeLinecap="round"
          />
        </svg>

        {/* Giant Architectural Background Wordmark for Showcase Beats 1-3 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none px-4"
        >
          <span
            className={`arcord-display whitespace-nowrap font-medium tracking-[-0.055em] leading-[0.82] transition-all duration-700 ${meta.giantClass}`}
            style={{ fontSize: 'clamp(76px, 15.5vw, 310px)' }}
          >
            {meta.giantWord}
          </span>
        </div>

        {/* Acoustic Sound Toggle Floating cleanly on Right */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex items-center justify-end">
          <SoundTogglePill
            tone={activeBeat === 1 || activeBeat === 3 ? 'dark' : activeBeat === 2 ? 'stone' : 'light'}
          />
        </div>

        {/* Centerpiece: Tilted 3D Obsidian Desktop / Browser Frame */}
        <div className="relative z-20 mx-auto my-4 w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 flex items-center justify-center">
          <div className="arcord-stage-perspective w-full max-w-[780px]">
            <div
              className="arcord-hardware-tilt relative overflow-hidden rounded-[22px] border border-[rgba(255,197,140,0.22)] bg-[#101010] text-[#F4F2EE] shadow-[0_36px_90px_-18px_rgba(11,11,11,0.52)]"
              style={{
                transform: isTilted
                  ? 'rotateY(-6deg) rotateX(3.5deg) translateY(-4px)'
                  : 'rotateY(0deg) rotateX(0deg) translateY(0px)',
              }}
            >
              {/* Metallic sheen overlay */}
              <div className="arcord-hardware-sheen absolute inset-0 z-10" aria-hidden="true" />

              {/* Hardware Browser Chrome Header */}
              <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#45413C]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#45413C]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8BC79A]" />
                  <span className="ml-2 font-mono text-[11px] text-[#A49F98]">
                    {screenMode === 'ide'
                      ? `cortex.dev/ide · ${activeMini.tab}`
                      : screenMode === 'classroom'
                        ? 'cortex.dev/classroom · CS-322 Live Lab'
                        : 'cortex.dev/lockdown · Kiosk Runtime'}
                  </span>
                </div>

                {/* In-Frame Suite & Action Bar */}
                {screenMode === 'ide' && (
                  <div className="flex items-center gap-1.5">
                    {(['python', 'cpp'] as const).map((langKey) => (
                      <button
                        key={langKey}
                        type="button"
                        onClick={() => {
                          setMiniLang(langKey);
                          setMiniRunStatus('done');
                        }}
                        className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors cursor-pointer ${
                          miniLang === langKey
                            ? 'bg-[#FFC58C] text-[#0B0B0B] font-semibold'
                            : 'text-[#A49F98] hover:text-[#F4F2EE]'
                        }`}
                      >
                        {langKey === 'python' ? 'Python' : 'C++'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleRunMini}
                      className="ml-1 inline-flex items-center gap-1 rounded bg-[#8BC79A] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0B0B0B] hover:bg-[#9FD4AB] transition-colors cursor-pointer"
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                      <span>Run</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Dynamic Screen Canvas */}
              <div className="relative z-20 p-4 sm:p-5">
                {screenMode === 'ide' && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="min-w-0 md:col-span-7 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-3.5">
                      <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-[#A49F98]">
                        <span className="inline-flex items-center gap-1.5">
                          <Code2 className="h-3.5 w-3.5 text-[#FFC58C]" />
                          <span>{activeMini.tab}</span>
                        </span>
                        <span>{activeMini.badge}</span>
                      </div>
                      <div className="overflow-x-auto">
                        <pre className="font-mono text-[11.5px] leading-5 text-[#F4F2EE] min-w-max">
                          {activeMini.code.map((line, idx) => (
                            <div key={idx} className="flex gap-3">
                              <span className="w-4 shrink-0 select-none text-right text-[#6F6A64]">
                                {idx + 1}
                              </span>
                              <span>{line || ' '}</span>
                            </div>
                          ))}
                        </pre>
                      </div>
                    </div>

                    <div className="min-w-0 md:col-span-5 flex flex-col justify-between rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#1C1916] p-3.5 font-mono text-[11.5px]">
                      <div>
                        <div className="flex items-center justify-between text-[#A49F98] pb-2 border-b border-[rgba(244,242,238,0.08)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Terminal className="h-3.5 w-3.5 text-[#8BC79A]" />
                            <span>stdout</span>
                          </span>
                          <span className="text-[#8BC79A]">Sandboxed</span>
                        </div>
                        <div className="mt-3 text-[#F4F2EE] leading-relaxed">
                          {miniRunStatus === 'running' ? (
                            <span className="text-[#FFC58C]">Compiling in Worker runtime...</span>
                          ) : (
                            <span>{activeMini.stdout}</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 pt-3 border-t border-[rgba(244,242,238,0.08)] text-[10.5px] text-[#A49F98]">
                        <div>16 Runtimes Ready</div>
                        <div className="text-right text-[#F4F2EE]">Zero Installs</div>
                      </div>
                    </div>
                  </div>
                )}

                {screenMode === 'classroom' && (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="min-w-0 md:col-span-7 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] pb-2 font-mono text-[11px]">
                        <span className="text-[#F4F2EE]">Instructor Code Broadcast · main.cpp</span>
                        <span className="rounded-full bg-[#8BC79A]/20 px-2 py-0.5 text-[#8BC79A]">
                          34 Synced Peers
                        </span>
                      </div>
                      <div className="overflow-x-auto">
                        <pre className="font-mono text-[11.5px] leading-5 text-[#E2D4BE] min-w-max">
                          {[
                            'Node* rotateLeftRight(Node* z) {',
                            '    z->left = rotateLeft(z->left);',
                            '    return rotateRight(z);',
                            '}',
                          ].join('\n')}
                        </pre>
                      </div>
                    </div>

                    <div className="min-w-0 md:col-span-5 flex flex-col justify-between rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#1C1916] p-4 font-mono text-[11.5px]">
                      <div className="space-y-2.5">
                        <div className="text-[#A49F98] uppercase text-[10px]">
                          Room Capabilities
                        </div>
                        <div className="flex items-center gap-2 text-[#F4F2EE]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#8BC79A] shrink-0" />
                          <span>Monaco CRDT + Live Follow</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#F4F2EE]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#8BC79A] shrink-0" />
                          <span>WebRTC Stage &amp; Whiteboard</span>
                        </div>
                        <div className="flex items-center gap-2 text-[#F4F2EE]">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#8BC79A] shrink-0" />
                          <span>Lab 04 Auto-Grade: 100/100</span>
                        </div>
                      </div>
                      <div className="mt-4 border-t border-[rgba(244,242,238,0.08)] pt-2 text-[10.5px] text-[#A49F98]">
                        ZIP &amp; CSV Lecture Bundles Ready
                      </div>
                    </div>
                  </div>
                )}

                {screenMode === 'lockdown' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11.5px]">
                    <div className="min-w-0 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-3.5">
                      <div className="flex items-center justify-between text-[#A49F98]">
                        <span>Capture Mask</span>
                        <Lock className="h-3.5 w-3.5 text-[#8BC79A]" />
                      </div>
                      <div className="mt-1.5 font-semibold text-[#F4F2EE]">
                        WDA_EXCLUDEFROMCAPTURE
                      </div>
                      <div className="mt-1 text-[10.5px] text-[#8BC79A]">
                        OS screen capture blocked
                      </div>
                    </div>

                    <div className="min-w-0 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-3.5">
                      <div className="text-[#A49F98]">Global Shortcut Guard</div>
                      <div className="mt-1.5 font-semibold text-[#F4F2EE]">WH_KEYBOARD_LL Hook</div>
                      <div className="mt-1 text-[10.5px] text-[#8BC79A]">
                        Alt+Tab &amp; PrintScreen blocked
                      </div>
                    </div>

                    <div className="min-w-0 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-3.5">
                      <div className="text-[#A49F98]">Process Watchdog</div>
                      <div className="mt-1.5 font-semibold text-[#F4F2EE]">1,500ms Host Audit</div>
                      <div className="mt-1 text-[10.5px] text-[#A49F98]">
                        40+ signatures · Signed alerts
                      </div>
                    </div>

                    <div className="min-w-0 rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#141210] p-3.5">
                      <div className="text-[#A49F98]">Offline Checkpoint</div>
                      <div className="mt-1.5 font-semibold text-[#F4F2EE]">10s Auto-Save Buffer</div>
                      <div className="mt-1 text-[10.5px] text-[#A49F98]">
                        SEB header + SHA-256 log
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Editorial Lockup + CTA + Beat Progress Indicator */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            {/* Left Copy Block */}
            <div className="max-w-2xl space-y-2.5">
              {activeBeat > 0 && (
                <div
                  className="text-[13px] font-medium tracking-wide uppercase"
                  style={{ color: meta.muted }}
                >
                  {meta.kicker}
                </div>
              )}
              {activeBeat === 0 ? (
                <h1 className="arcord-display-m">{meta.title}</h1>
              ) : (
                <div className="arcord-display-m" role="heading" aria-level={2}>
                  {meta.title}
                </div>
              )}
              <p className="arcord-body max-w-xl" style={{ color: meta.muted }}>
                {meta.subtitle}
              </p>
            </div>

            {/* Right CTA & Vertical Hairline */}
            <div className="flex items-center gap-5 shrink-0">
              {activeBeat === 0 && (
                <div className="hidden sm:flex items-center gap-3 pr-2 text-[13px]" style={{ color: meta.muted }}>
                  <span className="block h-9 w-px bg-current opacity-30" aria-hidden="true" />
                  <span>Scroll to explore</span>
                </div>
              )}
              <ArcordPillLink
                href={meta.ctaHref}
                prefetch={meta.ctaPrefetch}
                variant={meta.pillVariant}
              >
                {meta.ctaLabel}
              </ArcordPillLink>
            </div>
          </div>

          {/* Interactive Suite Stage Switcher / Arc Progress Strip */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 border-t pt-3.5 ${
              activeBeat === 1 || activeBeat === 3
                ? 'border-[rgba(244,242,238,0.16)]'
                : 'border-[#0B0B0B]/15'
            }`}
          >
            <div
              role="tablist"
              aria-label="Hero showcase stages"
              className="flex flex-wrap items-center gap-1.5 sm:gap-2"
            >
              {([0, 1, 2, 3] as HeroBeat[]).map((beat) => {
                const selected = activeBeat === beat;
                const isDarkBg = activeBeat === 1 || activeBeat === 3;
                return (
                  <button
                    key={beat}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleSelectBeat(beat)}
                    className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors cursor-pointer ${
                      selected
                        ? isDarkBg
                          ? 'bg-[#F4F2EE] text-[#0B0B0B]'
                          : 'bg-[#0B0B0B] text-[#FFFFFF]'
                        : isDarkBg
                          ? 'text-[#A49F98] hover:text-[#F4F2EE]'
                          : 'text-[#45413C] hover:text-[#0B0B0B]'
                    }`}
                  >
                    {BEAT_META[beat].tabLabel}
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline font-mono text-[12px]" style={{ color: meta.muted }}>
              {activeBeat === 0
                ? 'Scroll down for Cloud IDE · Classroom · Lockdown'
                : `Stage ${activeBeat} of 3`}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
