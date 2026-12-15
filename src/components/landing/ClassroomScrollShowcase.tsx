'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Play,
  Users,
} from 'lucide-react';
import {
  ArcordBevelFrame,
  ArcordPillLink,
  ArcordRevealBlock,
  ArcordStringRule,
} from './ArcordPrimitives';
import { useTheme } from './ThemeContext';

type ModuleGroup = 'all' | 'live' | 'hub';

export interface ClassroomTourStep {
  id: string;
  num: string;
  shortLabel: string;
  phase: 'live' | 'hub';
  phaseLabel: string;
  title: string;
  description: string;
  usageGuide: string;
  whenToUse: string;
  capabilities: [string, string, string];
  screenshot: string;
  alt: string;
  hostUrl: string;
  statusTag: string;
}

export const CLASSROOM_TOUR_STEPS: readonly ClassroomTourStep[] = [
  {
    id: 'live-lobby',
    num: '01',
    shortLabel: 'Lobby',
    phase: 'live',
    phaseLabel: 'Phase 01 · Live Session Entry',
    title: 'Audio & Video Green Room',
    description:
      'Every live class begins in a calm pre-join check room for CS cohorts. Instructors and students test microphone levels, toggle video, enable Data Saver mode on busy campus networks, or enter straight into Code Studio.',
    usageGuide:
      'Check your audio/cam toggles before entering, copy the direct room link for late attendees, or click "Join in Code Studio" when code collaboration takes priority over camera feeds.',
    whenToUse: 'Before starting any lecture, lab check-in, or student office hours.',
    capabilities: [
      'Instant mic & camera hardware preview with zero stale tracks',
      'Built-in Data Saver profile for low-bandwidth lecture halls',
      'Direct "Join now" stage entry or "</> Join in Code Studio" shortcut',
    ],
    screenshot: '/screenshots/classroom-live-lobby.png',
    alt: 'CS-322 Senior Capstone Lab Ready to join green room with camera toggle, Data Saver, and Join in Code Studio button',
    hostUrl: 'cortex.dev/classroom/cs-322/lobby',
    statusTag: 'Pre-Join Check',
  },
  {
    id: 'live-studio',
    num: '02',
    shortLabel: 'Studio',
    phase: 'live',
    phaseLabel: 'Phase 01 · Live Session',
    title: 'Live Code Studio & Broadcast',
    description:
      'Teach complex algorithms live inside a shared multi-file IDE supporting TypeScript 5.7, Python, C++, and Rust while WebRTC audio/video keeps everyone connected in a non-intrusive floating tile.',
    usageGuide:
      'Toggle Teaching, Observe, or Split views in the top toolbar to demonstrate AVL trees live, press "Broadcast Code" to push your buffer to every desk, or inspect execution output and traces together.',
    whenToUse: 'During live coding demonstrations, walkthroughs, and multi-language explanations.',
    capabilities: [
      'Teaching, Observe & Split modes with zero screencast conflict',
      'One-click Broadcast Code push to synchronized student editors',
      'Live Run & Trace controls plus persistent PiP instructor video stage',
    ],
    screenshot: '/screenshots/classroom-live-studio.png',
    alt: 'CS-322 Live Classroom Code Studio running TypeScript AVL Tree with Broadcast Code and WebRTC controls',
    hostUrl: 'cortex.dev/classroom/cs-322/studio',
    statusTag: 'Teaching · Live',
  },
  {
    id: 'live-whiteboard',
    num: '03',
    shortLabel: 'Whiteboard',
    phase: 'live',
    phaseLabel: 'Phase 01 · Visual Explaining',
    title: 'Synchronized Vector Whiteboard',
    description:
      'Switch from code to a multi-page dark-grid canvas without dropping calls or resetting participant views. Draw balance factors, pointers, memory graphs, and state transitions in real time at 60fps.',
    usageGuide:
      'Pick precision pen, arrow, shape, or text tools from the floating dock, organize multi-step derivations across pages (Page 1/2), and export vector notes straight to class archives.',
    whenToUse: 'Sketching recursion trees, system topologies, and pointer rotations beside live audio.',
    capabilities: [
      '60fps batched vector stroke streaming powered by Durable Objects',
      'Multi-page dark grid canvas with undo/redo, shapes & text labels',
      'Instant diagram Export alongside live instructor PiP camera tile',
    ],
    screenshot: '/screenshots/classroom-live-whiteboard.png',
    alt: 'CS-322 synchronized dark-grid vector whiteboard diagramming AVL Invariant |h(left) - h(right)| <= 1',
    hostUrl: 'cortex.dev/classroom/cs-322/whiteboard',
    statusTag: 'Page 1/2 · Synced',
  },
  {
    id: 'live-labs',
    num: '04',
    shortLabel: 'Live Labs',
    phase: 'live',
    phaseLabel: 'Phase 01 · Interactive Lab Practice',
    title: 'Timed In-Class Coding Labs',
    description:
      'Turn lecture time directly into structured hands-on exercises. Students read examples and complexity constraints on the left pane while solving and validating testcases in GCC 14 C++23 or Python on the right.',
    usageGuide:
      'Launch interactive labs directly inside the live session, watch real-time "Submissions" counts climb as students test cases, and review edge-case outputs before moving to the next exercise.',
    whenToUse: 'Running timed 10-minute in-lecture checkpoints and guided algorithm drills.',
    capabilities: [
      'Split problem description, hints, solutions & submission history',
      'Live C++23, Python & multi-runtime editor with Testcase runner',
      'End-of-Lecture timer synchronization & instant instructor review',
    ],
    screenshot: '/screenshots/classroom-live-labs.png',
    alt: 'CS-322 live split-pane Lab 04 AVL Left-Right Double Rotation with GCC 14 C++23 code editor and Testcase console',
    hostUrl: 'cortex.dev/classroom/cs-322/labs',
    statusTag: 'Labs 1/3 · Timed',
  },
  {
    id: 'project-teams',
    num: '05',
    shortLabel: 'Teams',
    phase: 'hub',
    phaseLabel: 'Phase 02 · Course Cohort Hub',
    title: 'Project Teams & Shared Pods',
    description:
      'Group large classes into structured project pods for capstones and multi-week labs. Filter teams by Forming, Active, Submitted, or Completed status, track unassigned students, and jump into any team workspace.',
    usageGuide:
      'Use "Team Setup" to auto-assign balanced teams or create custom groups with "+ New team", monitor per-team commit/activity counts, and open any pod to review deliverables.',
    whenToUse: 'Managing multi-student capstone projects across CS cohorts.',
    capabilities: [
      'Auto-assigned & custom student project team generation',
      'Filterable status lifecycle (Forming, Active, Submitted, Completed)',
      'Custom project covers, member badges & activity counters',
    ],
    screenshot: '/screenshots/classroom-labs.png',
    alt: 'CS 201 Data Structures and Algorithms Project Teams dashboard showing Active and Archived project cards',
    hostUrl: 'cortex.dev/classroom/cs-201/teams',
    statusTag: '5 Project Teams',
  },
  {
    id: 'assignments',
    num: '06',
    shortLabel: 'Assignments',
    phase: 'hub',
    phaseLabel: 'Phase 02 · Automated Assessment',
    title: 'Problem Sets & Autograding',
    description:
      'Author structured weekly labs like Bounded Concurrent Queues and Consistent Hashing Rings with difficulty tags, language badges, point rubrics, and automated sandbox verification.',
    usageGuide:
      'Search problem sets by keyword or filter by Easy / Medium / Hard difficulty. Click "+ New Problem" to scaffold starter files, hidden test suites, and automatic point rubrics.',
    whenToUse: 'Distributing weekly graded labs, benchmarks, and unit-tested homework.',
    capabilities: [
      'Difficulty filters (All, Easy, Medium, Hard) & instant search',
      'Language badges, due status indicators & weighted points',
      'Isolated sandbox autograder with instant rubric pass/fail reports',
    ],
    screenshot: '/screenshots/classroom-assignments.png',
    alt: 'CS 276 Problem Sets & Challenges list displaying concurrency and consistent hashing assignments',
    hostUrl: 'cortex.dev/classroom/cs-276/assignments',
    statusTag: 'Autograder Ready',
  },
  {
    id: 'resources',
    num: '07',
    shortLabel: 'Resources',
    phase: 'hub',
    phaseLabel: 'Phase 02 · Course Library',
    title: 'Course Materials & Handouts',
    description:
      'Keep syllabi, quick-reference cards, lecture decks, and foundational research papers (such as POSIX mutex guides and Raft consensus papers) cleanly organized beside live class join events.',
    usageGuide:
      'Filter materials by academic unit, click "+ Add Resource" to attach PDFs or external papers, and inspect quick View, Download, or Delete actions right on each curated card.',
    whenToUse: 'Sharing syllabus PDFs, starter guides, and reference papers before or after lecture.',
    capabilities: [
      'Unit-organized repository for syllabi, docs & research links',
      'Direct in-browser View preview, Download & lifecycle actions',
      'Live presence activity toast notifications ("joined the class")',
    ],
    screenshot: '/screenshots/classroom-resources.png',
    alt: 'CS 276 Course Materials & Handouts showing Syllabus, POSIX Threads card, Raft paper, and View/Download controls',
    hostUrl: 'cortex.dev/classroom/cs-276/resources',
    statusTag: 'Unit Repository',
  },
  {
    id: 'roster',
    num: '08',
    shortLabel: 'Roster',
    phase: 'hub',
    phaseLabel: 'Phase 02 · Cohort Directory',
    title: 'Student Roster & Moderation',
    description:
      'Manage every enrolled student across sections (CS 201, CS 276, CS 301–CS 305) from one high-contrast directory with online indicators, join dates, direct messaging, and access controls.',
    usageGuide:
      'Scan online status across your roster, send direct instructor messages to students who fall behind, or toggle temporary suspension cleanly without losing historical grades.',
    whenToUse: 'Auditing enrollment, messaging students directly, and moderating room participation.',
    capabilities: [
      'Live student presence status & enrollment date tracking',
      'One-click instructor Message action per student row',
      'Instant Suspend toggle & safe enrollment cleanup controls',
    ],
    screenshot: '/screenshots/classroom-roster.png',
    alt: 'CS 276 People directory showing enrolled student emails, join timestamps, Message, and Suspend buttons',
    hostUrl: 'cortex.dev/classroom/cs-276/people',
    statusTag: '12 Enrolled',
  },
  {
    id: 'settings',
    num: '09',
    shortLabel: 'Settings',
    phase: 'hub',
    phaseLabel: 'Phase 02 · Governance & Access',
    title: 'Classroom Settings & Join Policy',
    description:
      'Control course identity, section metadata, rotating classroom join codes, student self-enrollment gates, and communication policies so every department course runs securely from day one.',
    usageGuide:
      'Share the Active Join Code (e.g., 39TX43) on day one, click "Regenerate Code" after add/drop closes, and toggle Student Self-Joining or privacy controls as needed.',
    whenToUse: 'Configuring new sections, rotating invite codes after enrollment lock, and setting privacy rules.',
    capabilities: [
      'Course code, section & department metadata editor',
      'One-click Active Join Code regeneration (39TX43)',
      'Toggleable self-joining & student communication governance',
    ],
    screenshot: '/screenshots/classroom-settings.png',
    alt: 'CS 276 Classroom Settings & Governance showing general info, Active Join Code 39TX43, and self-joining controls',
    hostUrl: 'cortex.dev/classroom/cs-276/settings',
    statusTag: 'Governance',
  },
] as const;

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const STAGE_NOTES = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33];

export const ClassroomScrollShowcase: React.FC = () => {
  const { soundEnabled, playChordNote } = useTheme();
  const soundEnabledRef = useRef(soundEnabled);
  const playNoteRef = useRef(playChordNote);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    playNoteRef.current = playChordNote;
  }, [soundEnabled, playChordNote]);

  const trackRef = useRef<HTMLDivElement>(null);
  const targetURef = useRef(0);
  const smoothURef = useRef(0);
  const lastReportedRef = useRef(0);
  const manualPinUntilRef = useRef(0);

  const [u, setU] = useState(0);
  const [mobileIdx, setMobileIdx] = useState(0);
  const [catalogFilter, setCatalogFilter] = useState<ModuleGroup>('all');

  const count = CLASSROOM_TOUR_STEPS.length;
  const progressPos = u * (count - 1);
  const activeIdx = Math.min(count - 1, Math.max(0, Math.round(progressPos)));
  const prevStepIdxRef = useRef(0);

  useEffect(() => {
    if (prevStepIdxRef.current !== activeIdx) {
      prevStepIdxRef.current = activeIdx;
      if (soundEnabledRef.current) {
        playNoteRef.current(STAGE_NOTES[activeIdx % STAGE_NOTES.length], 0.25);
      }
    }
  }, [activeIdx]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const el = trackRef.current;
      if (el && performance.now() >= manualPinUntilRef.current) {
        const rect = el.getBoundingClientRect();
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        targetURef.current = clamp(-rect.top / scrollable, 0, 1);
      }

      if (reduced || Math.abs(targetURef.current - smoothURef.current) > 0.45) {
        smoothURef.current = targetURef.current;
      } else {
        smoothURef.current += (targetURef.current - smoothURef.current) * 0.16;
      }

      const nextU = smoothURef.current;
      if (Math.abs(nextU - lastReportedRef.current) > 0.0008) {
        lastReportedRef.current = nextU;
        setU(nextU);
      }

      if (Math.abs(targetURef.current - smoothURef.current) > 0.0008) {
        rafId = requestAnimationFrame(tick);
      } else {
        smoothURef.current = targetURef.current;
        if (Math.abs(smoothURef.current - lastReportedRef.current) > 0.0002) {
          lastReportedRef.current = smoothURef.current;
          setU(smoothURef.current);
        }
        rafId = null;
      }
    };

    const kick = () => {
      if (rafId === null) rafId = requestAnimationFrame(tick);
    };

    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick, { passive: true });
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const jumpToStep = (index: number, scrollIfDesktop = true) => {
    const safeIdx = Math.max(0, Math.min(count - 1, index));
    const nextU = safeIdx / (count - 1);
    setMobileIdx(safeIdx);

    if (soundEnabledRef.current) {
      playNoteRef.current(STAGE_NOTES[safeIdx % STAGE_NOTES.length], 0.45);
    }

    if (typeof window !== 'undefined' && scrollIfDesktop && window.innerWidth >= 1024 && trackRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetURef.current = nextU;
      setU(nextU);
      const topOffset = trackRef.current.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, trackRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + scrollable * nextU, behavior: 'smooth' });
    } else {
      targetURef.current = nextU;
      smoothURef.current = nextU;
      lastReportedRef.current = nextU;
      setU(nextU);
    }
  };

  // Subtle dynamic tilt sway during slide transitions (kept restrained so 2x UI text stays razor-sharp)
  const localFrac = progressPos - Math.floor(progressPos);
  const transitionArc = Math.sin(Math.PI * localFrac);
  const frameRotX = transitionArc * 0.9;
  const frameRotY = -0.6 + Math.cos(Math.PI * progressPos) * 0.9;

  const activeStep = CLASSROOM_TOUR_STEPS[activeIdx];
  const mobileStep = CLASSROOM_TOUR_STEPS[mobileIdx];

  const filteredModules =
    catalogFilter === 'all'
      ? CLASSROOM_TOUR_STEPS
      : CLASSROOM_TOUR_STEPS.filter((s) => s.phase === catalogFilter);

  return (
    <section id="classroom-walkthrough" className="bg-[#FFFFFF] text-[#0B0B0B] scroll-mt-20">
      {/* Section Header Banner */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-6">
        <ArcordStringRule noteIndex={0} baseFreq={261.63} tone="light" />
        <div className="pt-8 pb-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="arcord-label text-[#6F6A64] block">
              Interactive Scroll Slide Tour · 01 to 09
            </span>
            <h2 className="arcord-display-m text-[#0B0B0B]">
              Every Classroom Screen &amp; Workflow
            </h2>
          </div>
          <p className="arcord-body text-[#45413C] max-w-xl">
            Scroll smoothly through all nine views across live instruction and course operations, or select any module below to inspect how teachers and students use it.
          </p>
        </div>
      </div>

      {/* Desktop Sticky Scroll Slide Showcase (lg+) */}
      <div ref={trackRef} className="hidden lg:block relative h-[430svh]">
        <div className="sticky top-[74px] h-[calc(100svh-74px)] w-full overflow-hidden">
          <div className="mx-auto flex h-full max-w-[1440px] flex-col justify-between px-8 lg:px-12 py-4">
            {/* Top Stepper Navigation Rail */}
            <div className="flex items-center justify-between gap-4 border-b border-[#E3E1DD] pb-3">
              <div
                role="tablist"
                aria-label="Classroom walkthrough slides"
                className="flex flex-wrap items-center gap-1"
              >
                {CLASSROOM_TOUR_STEPS.map((step, i) => {
                  const isActive = i === activeIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => jumpToStep(i)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#0B0B0B] text-white shadow-sm'
                          : 'bg-[#F2F1EE] text-[#45413C] hover:bg-[#E5E3DD] hover:text-[#0B0B0B]'
                      }`}
                    >
                      <span className="font-mono text-[10.5px] opacity-75">{step.num}</span>
                      <span>{step.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[12px] text-[#6F6A64] mr-2">
                  {activeStep.num} / 0{count}
                </span>
                <button
                  type="button"
                  aria-label="Previous Classroom screen"
                  disabled={activeIdx === 0}
                  onClick={() => jumpToStep(activeIdx - 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D9D6D0] text-[#0B0B0B] transition-colors hover:bg-[#0B0B0B] hover:text-white disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Next Classroom screen"
                  disabled={activeIdx === count - 1}
                  onClick={() => jumpToStep(activeIdx + 1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D9D6D0] text-[#0B0B0B] transition-colors hover:bg-[#0B0B0B] hover:text-white disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Center 12-Column Slide Stage */}
            <div className="grid grid-cols-12 gap-8 lg:gap-10 items-center flex-1 min-h-0 py-3">
              {/* Left Editorial Narrative (Cross-Fading Stack) */}
              <div className="col-span-5 relative grid items-center">
                {CLASSROOM_TOUR_STEPS.map((step, i) => {
                  const dist = Math.abs(progressPos - i);
                  const opacity = clamp(1 - dist * 1.45, 0, 1);
                  const driftY = (progressPos - i) * -18;
                  const hidden = opacity <= 0.01;
                  return (
                    <div
                      key={step.id}
                      aria-hidden={hidden || undefined}
                      className={`col-start-1 row-start-1 space-y-2.5 xl:space-y-3.5 will-change-transform ${
                        hidden ? 'pointer-events-none' : ''
                      }`}
                      style={{
                        opacity,
                        transform: hidden
                          ? 'translate3d(-300vw, 0, 0)'
                          : `translate3d(0, ${driftY.toFixed(1)}px, 0)`,
                      }}
                    >
                      <div className="inline-flex items-center gap-2 rounded-full border border-[#D9D6D0] bg-[#F7F6F3] px-3 py-1 text-[11.5px] font-mono text-[#45413C]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            step.phase === 'live' ? 'bg-[#10B981]' : 'bg-[#D97706]'
                          }`}
                        />
                        <span>{step.phaseLabel}</span>
                      </div>

                      <h3 className="text-[clamp(26px,2.5vw,38px)] font-medium leading-[1.08] tracking-[-0.03em] text-[#0B0B0B]">
                        {step.title}
                      </h3>

                      <p className="text-[15.5px] leading-[1.58] text-[#45413C]">
                        {step.description}
                      </p>

                      {/* How to Use Callout */}
                      <div className="rounded-[14px] border border-[#E3E1DD] bg-[#F5F4F1] p-3 xl:p-4 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#6F6A64]">
                          <Compass className="h-3.5 w-3.5 text-[#0B0B0B]" aria-hidden="true" />
                          <span>How to use this workspace</span>
                        </div>
                        <p className="text-[13px] xl:text-[13.5px] leading-[1.48] text-[#161514]">
                          {step.usageGuide}
                        </p>
                      </div>

                      <ul className="space-y-1.5 xl:space-y-2 pt-0.5 text-[13px] xl:text-[13.5px] text-[#0B0B0B]">
                        {step.capabilities.map((cap) => (
                          <li key={cap} className="flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-[#0B0B0B] mt-0.5 shrink-0" />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center gap-5 pt-2">
                        <ArcordPillLink
                          href="/classroom"
                          prefetch={false}
                          variant="ink"
                          tabIndex={hidden ? -1 : undefined}
                          className="!px-5 !py-2.5 !text-[13.5px]"
                        >
                          Try Live Classroom
                        </ArcordPillLink>
                        {i < count - 1 && (
                          <button
                            type="button"
                            tabIndex={hidden ? -1 : undefined}
                            onClick={() => jumpToStep(i + 1)}
                            className="arcord-u inline-flex items-center gap-1 text-[13.5px] font-medium text-[#45413C] hover:text-[#0B0B0B] cursor-pointer"
                          >
                            <span>Next: {CLASSROOM_TOUR_STEPS[i + 1].shortLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Extruded 3D Bezel with Continuous Vertical Slide-Up Transitions */}
              <div className="col-span-7 flex items-center justify-center">
                <div className="w-full max-w-[min(740px,calc((100svh-255px)*1.54))]">
                  <ArcordBevelFrame rotX={frameRotX} rotY={frameRotY} rotZ={0}>
                    <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-4 py-2 text-[11px] font-mono">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="h-2 w-2 rounded-full bg-[#45413C] shrink-0" />
                        <span className="h-2 w-2 rounded-full bg-[#45413C] shrink-0" />
                        <span className="h-2 w-2 rounded-full bg-[#8BC79A] shrink-0" />
                        <span className="ml-1.5 truncate text-[#A49F98]">
                          {activeStep.hostUrl}
                        </span>
                      </div>
                      <span className="text-[#8BC79A] shrink-0">
                        {activeStep.num} · {activeStep.statusTag}
                      </span>
                    </div>

                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E0D0C]">
                      {CLASSROOM_TOUR_STEPS.map((step, i) => {
                        const enter = i === 0 ? 1 : easeInOut(clamp(progressPos - (i - 1), 0, 1));
                        const leave = i < count - 1 ? easeInOut(clamp(progressPos - i, 0, 1)) : 0;
                        const yPct = (1 - enter) * 102 - leave * 18;
                        const dimOpacity = leave * 0.52;
                        const visible = enter > 0.002 && leave < 0.998;

                        const isResting = Math.abs(yPct) < 0.02;

                        return (
                          <div
                            key={step.id}
                            className="absolute inset-0"
                            style={{
                              zIndex: i + 1,
                              visibility: visible ? 'visible' : 'hidden',
                              transform: isResting ? undefined : `translate3d(0, ${yPct.toFixed(2)}%, 0)`,
                            }}
                          >
                            <img
                              src={step.screenshot}
                              alt={step.alt}
                              width={2560}
                              height={1600}
                              decoding="sync"
                              loading="eager"
                              className="h-full w-full object-cover object-top"
                            />
                            <div
                              className="pointer-events-none absolute inset-0 bg-black"
                              style={{ opacity: dimOpacity }}
                              aria-hidden="true"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </ArcordBevelFrame>
                </div>
              </div>
            </div>

            {/* Bottom Progress Arch Line */}
            <div className="space-y-1.5">
              <div className="relative h-5 w-full overflow-hidden" aria-hidden="true">
                <svg viewBox="0 0 1200 24" preserveAspectRatio="none" className="h-full w-full block">
                  <path
                    d="M 0 20 L 28 20 A 12 12 0 0 1 52 20 L 1200 20"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity="0.16"
                    strokeWidth="1.4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d="M 0 20 L 28 20 A 12 12 0 0 1 52 20 L 1200 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    vectorEffect="non-scaling-stroke"
                    style={{ clipPath: `inset(0 ${((1 - u) * 100).toFixed(2)}% 0 0)` }}
                  />
                </svg>
              </div>
              <div className="flex items-center justify-between text-[11.5px] font-mono text-[#6F6A64]">
                <span>Scroll vertically to glide through Live Class &amp; Course Hub modules</span>
                <span>
                  Stage {activeStep.num} of 0{count} · {activeStep.title}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile & Tablet Interactive Slide Switcher (< lg) */}
      <div className="lg:hidden mx-auto max-w-[1440px] px-6 sm:px-8 pb-10 space-y-5">
        <div
          role="tablist"
          aria-label="Classroom mobile module selector"
          className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1"
        >
          {CLASSROOM_TOUR_STEPS.map((step, i) => {
            const active = i === mobileIdx;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => jumpToStep(i, false)}
                className={`whitespace-nowrap shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  active ? 'bg-[#0B0B0B] text-white' : 'bg-[#F2F1EE] text-[#45413C]'
                }`}
              >
                {step.num} · {step.shortLabel}
              </button>
            );
          })}
        </div>

        <ArcordBevelFrame rotX={0.5} rotY={0} rotZ={0}>
          <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-3.5 py-2 text-[10.5px] font-mono">
            <span className="truncate text-[#A49F98]">{mobileStep.hostUrl}</span>
            <span className="text-[#8BC79A] shrink-0">{mobileStep.statusTag}</span>
          </div>
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0E0D0C]">
            <img
              key={mobileStep.id}
              src={mobileStep.screenshot}
              alt={mobileStep.alt}
              width={2560}
              height={1600}
              decoding="sync"
              className="h-full w-full object-cover object-top"
            />
          </div>
        </ArcordBevelFrame>

        <div className="space-y-3 rounded-[18px] border border-[#E3E1DD] bg-[#F7F6F3] p-5">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#6F6A64]">
            {mobileStep.phaseLabel} · Screen {mobileStep.num} of 0{count}
          </div>
          <h3 className="text-[22px] font-medium tracking-[-0.02em] text-[#0B0B0B]">
            {mobileStep.title}
          </h3>
          <p className="text-[14.5px] leading-[1.58] text-[#45413C]">{mobileStep.description}</p>
          <div className="rounded-[12px] border border-[#E3E1DD] bg-white p-3.5 text-[13px] leading-[1.5] text-[#161514]">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#6F6A64] block mb-1">
              Usage Guide
            </span>
            {mobileStep.usageGuide}
          </div>
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              disabled={mobileIdx === 0}
              onClick={() => jumpToStep(mobileIdx - 1, false)}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0B0B0B] disabled:opacity-35"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={mobileIdx === count - 1}
              onClick={() => jumpToStep(mobileIdx + 1, false)}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0B0B0B] disabled:opacity-35"
            >
              Next <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Filterable Complete Feature Directory (All 9 Views + Usage Cards) */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-16 sm:pb-24">
        <ArcordStringRule noteIndex={1} baseFreq={293.66} tone="light" />

        <div className="pt-12 pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="space-y-1.5">
            <span className="arcord-label text-[#6F6A64] block">
              Complete Feature Reference
            </span>
            <h3 className="text-[28px] sm:text-[34px] font-medium tracking-[-0.03em] text-[#0B0B0B]">
              Browse All 9 Classroom Surfaces by Workflow
            </h3>
          </div>

          <div className="inline-flex rounded-full border border-[#D9D6D0] bg-[#F2F1EE] p-1 self-start sm:self-auto">
            {(
              [
                { id: 'all', label: 'All Views (9)', icon: Users },
                { id: 'live', label: 'Live Class (4)', icon: Play },
                { id: 'hub', label: 'Course Hub (5)', icon: Compass },
              ] as const
            ).map(({ id, label }) => {
              const selected = catalogFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCatalogFilter(id)}
                  className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0B0B0B] text-white'
                      : 'text-[#45413C] hover:text-[#0B0B0B]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredModules.map((mod) => {
            const globalIndex = CLASSROOM_TOUR_STEPS.findIndex((s) => s.id === mod.id);
            return (
              <ArcordRevealBlock key={mod.id} delayMs={(globalIndex % 3) * 55}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[20px] border border-[#E3E1DD] bg-[#F7F6F3] transition-shadow hover:shadow-lg">
                  <div className="border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-3.5 py-2 flex items-center justify-between text-[10.5px] font-mono">
                    <span className="text-[#A49F98] truncate">{mod.hostUrl}</span>
                    <span className="text-[#8BC79A] shrink-0">
                      {mod.num} · {mod.statusTag}
                    </span>
                  </div>
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#101010]">
                    <img
                      src={mod.screenshot}
                      alt={mod.alt}
                      width={2560}
                      height={1600}
                      decoding="sync"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-5 space-y-4">
                    <div className="space-y-2">
                      <div className="text-[11px] font-mono uppercase tracking-[0.12em] text-[#6F6A64]">
                        {mod.phaseLabel}
                      </div>
                      <h4 className="text-[20px] font-medium tracking-[-0.02em] text-[#0B0B0B]">
                        {mod.title}
                      </h4>
                      <p className="text-[13.5px] leading-[1.55] text-[#45413C]">
                        {mod.whenToUse}
                      </p>
                      <p className="rounded-[10px] border border-[#E3E1DD] bg-white px-3 py-2 text-[12.5px] leading-[1.45] text-[#161514]">
                        {mod.usageGuide}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[#E3E1DD]">
                      <button
                        type="button"
                        onClick={() => jumpToStep(globalIndex)}
                        className="arcord-u inline-flex items-center gap-1 text-[13px] font-medium text-[#0B0B0B] cursor-pointer"
                      >
                        <span>Inspect slide {mod.num}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <Link
                        href="/classroom"
                        prefetch={false}
                        className="text-[12.5px] font-mono text-[#45413C] hover:text-[#0B0B0B] arcord-u"
                      >
                        Open portal
                      </Link>
                    </div>
                  </div>
                </article>
              </ArcordRevealBlock>
            );
          })}
        </div>
      </div>
    </section>
  );
};
