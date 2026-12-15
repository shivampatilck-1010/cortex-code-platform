'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCircle2, Cpu, Database, Globe2, HardDrive } from 'lucide-react';
import {
  ArcordBevelFrame,
  ArcordPillLink,
  ArcordRevealBlock,
  ArcordSplitHeading,
  ArcordWordReveal,
} from './ArcordPrimitives';
import { useTheme } from './ThemeContext';

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const rise = (v: number, a: number, b: number) => clamp((v - a) / Math.max(0.0001, b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const METHOD_STEPS = [
  {
    idx: 0,
    num: '01',
    sTarget: 0.55,
    kicker: 'We configure your setup',
    title: 'Zero configuration at semester start',
    description:
      'Pick your language, lab rubric, or exam rules. Edge runtimes wake cleanly under 50ms worker latency with D1 SQL queries under 15ms.',
    badge: '<50ms Worker Dispatch',
  },
  {
    idx: 1,
    num: '02',
    sTarget: 1.85,
    kicker: 'We design the graph',
    title: 'Unified editor, whiteboard & state graph',
    description:
      'Code buffers, peer WebRTC streams, and vector whiteboard strokes share one isolated Durable Object blueprint before a single student joins.',
    badge: '<15ms D1 SQL Reads',
  },
  {
    idx: 2,
    num: '03',
    sTarget: 2.95,
    kicker: 'We assemble the workspace',
    title: 'From wireframe to live sandbox & classroom',
    description:
      'Monaco IntelliSense, automated unit test evaluators, and Safe Exam Browser kiosk guards compile cleanly in one unified workspace.',
    badge: '16+ Runtimes Built-In',
  },
  {
    idx: 3,
    num: '04',
    sTarget: 4.18,
    kicker: 'We launch & verify',
    title: 'Live submissions graded and exported cleanly',
    description:
      'Every lab submission runs deterministically, posts grades straight to the instructor ledger, and exports CSV/ZIP archives automatically.',
    badge: '100/100 Auto-Graded',
  },
];

const BRIEF_QUESTIONS = [
  { label: 'Workflow', value: 'Cloud IDE + CS Classroom' },
  { label: 'Runtime SLA', value: 'Workers <50ms · D1 <15ms' },
  { label: 'Assessment', value: 'SEB Lockdown & Auto-Grade' },
];

const BENCHMARKS = [
  { label: 'Worker Edge Latency', value: '<50ms', icon: Globe2 },
  { label: 'D1 SQL Read Latency', value: '<15ms', icon: Database },
  { label: 'Supported Runtimes', value: '16+', icon: Cpu },
  { label: 'Offline Buffer Sync', value: '10s', icon: HardDrive },
];

export const TechnicalArchitectureGrid: React.FC = () => {
  const { playChordStrum } = useTheme();
  const stageRef = useRef<HTMLDivElement>(null);
  const manualPinUntilRef = useRef(0);
  const launchedSoundPlayedRef = useRef(false);

  const [s, setS] = useState(0.55);
  const targetSRef = useRef(0.55);
  const smoothSRef = useRef(0.55);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const el = stageRef.current;
      if (el && performance.now() >= manualPinUntilRef.current) {
        const rect = el.getBoundingClientRect();
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        const progress = clamp(-rect.top / scrollable, 0, 1);
        targetSRef.current = progress * 4.45;
      }

      if (reduced) {
        smoothSRef.current = targetSRef.current;
      } else {
        smoothSRef.current += (targetSRef.current - smoothSRef.current) * 0.16;
      }

      const cur = smoothSRef.current;
      setS(cur);

      if (cur >= 3.95 && !launchedSoundPlayedRef.current) {
        launchedSoundPlayedRef.current = true;
        playChordStrum(1, 0.45, 1.15);
      } else if (cur < 3.55) {
        launchedSoundPlayedRef.current = false;
      }

      if (Math.abs(targetSRef.current - cur) > 0.002) {
        rafId = requestAnimationFrame(tick);
      } else {
        smoothSRef.current = targetSRef.current;
        setS(smoothSRef.current);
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
  }, [playChordStrum]);

  const handleSelectStep = (idx: number) => {
    const step = METHOD_STEPS[idx] ?? METHOD_STEPS[0];
    if (typeof window !== 'undefined' && stageRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetSRef.current = step.sTarget;
      setS(step.sTarget);
      const topOffset = stageRef.current.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(0, stageRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + (step.sTarget / 4.45) * scrollable, behavior: 'smooth' });
    } else {
      targetSRef.current = step.sTarget;
      smoothSRef.current = step.sTarget;
      setS(step.sTarget);
    }
  };

  const activeStepIdx = s < 1.25 ? 0 : s < 2.38 ? 1 : s < 3.48 ? 2 : 3;
  const activeStep = METHOD_STEPS[activeStepIdx];

  // Exact Arcord mdPose(s) kinematics: tilted horizontal -> upright arc swing (-16deg*sin(pi*t))
  const standT = ease(rise(s, 1.02, 1.75));
  const rotX = 36 * (1 - standT);
  const rotY = -16 * Math.sin(Math.PI * standT) + Math.sin(rise(s, 2.0, 4.4) * Math.PI) * 3;
  const rotZ = -32 * (1 - standT);
  const phScale = 0.88 + 0.12 * standT;

  // Step 1 sequential Q&A rule draws (.mq-l scaleX 0->1)
  const measureOp = 1 - rise(s, 1.1, 1.45);
  const qReveal = [
    ease(rise(s, 0.04, 0.35)),
    ease(rise(s, 0.32, 0.65)),
    ease(rise(s, 0.62, 0.95)),
  ];

  // Step 2 Flying Brief Keywords + Animated SVG Wireframe Lines
  const wireOp = rise(s, 1.15, 1.5) * (1 - rise(s, 2.48, 2.85));
  const flyT = ease(rise(s, 1.22, 1.9));
  const wireStroke0 = 1 - rise(s, 1.32, 1.82);
  const wireStroke1 = 1 - rise(s, 1.62, 2.12);
  const wireStroke2 = 1 - rise(s, 1.88, 2.32);

  // Step 3 Staggered Build Elements (.mp-bg, .mp-t, .mp-pr, .mp-b)
  const buildBgOp = rise(s, 2.42, 2.75);
  const buildHeaderT = ease(rise(s, 2.48, 2.82));
  const buildHeroT = ease(rise(s, 2.66, 3.05));
  const buildCtaT = ease(rise(s, 2.95, 3.35));

  // Step 4 Continuous Vertical Viewport Scroll + Launch Notification Pill
  const launchScrollPx = ease(rise(s, 3.45, 4.08)) * 125;
  const toastSlide = -150 + ease(rise(s, 3.45, 3.85)) * 150;
  const toastOp = ease(rise(s, 3.45, 3.78));

  return (
    <section
      id="architecture"
      aria-label="System Workflow and Architecture"
      className="text-[#0B0B0B] scroll-mt-40"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 pt-20 sm:pt-28 pb-12 space-y-14">
        <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 pt-2">
            <span className="arcord-label text-[#6F6A64]">How Cortex works</span>
          </div>
          <div className="lg:col-span-9 min-w-0 space-y-4">
            <ArcordSplitHeading
              as="h2"
              lines={['Tailored to fit', 'every lab.']}
              className="arcord-display-l text-[#0B0B0B]"
            />
            <ArcordWordReveal
              as="p"
              text="Every subsystem runs on distributed Cloudflare Workers (<50ms latency) and edge D1 SQL (<15ms query latency)—from first keystroke to signed gradebook export."
              baseDelayMs={110}
              className="arcord-lead max-w-2xl text-[#45413C]"
            />
          </div>
        </ArcordRevealBlock>

        <ArcordRevealBlock delayMs={80} className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E3E1DD] py-8">
          {BENCHMARKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="min-w-0 space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[#6F6A64]">
                  <Icon className="h-4 w-4 text-[#0B0B0B]" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="arcord-display-m text-[#0B0B0B]">{item.value}</div>
              </div>
            );
          })}
        </ArcordRevealBlock>
      </div>

      {/* Arcord #metodo 4-Step Continuous Sticky Morph Showcase (all viewports) */}
      <div id="metodo" ref={stageRef} className="relative h-[400svh] lg:h-[460svh]">
        <div className="sticky top-0 h-[100svh] w-full flex items-center pt-16 pb-4 sm:py-12 lg:py-20 overflow-hidden">
          <div className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 lg:gap-12 items-center">
              {/* Left Narrative + Clickable 4-Step Selector */}
              <div className="min-w-0 lg:col-span-5 space-y-6">
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Workflow Steps">
                  {METHOD_STEPS.map((st) => {
                    const selected = st.idx === activeStepIdx;
                    return (
                      <button
                        key={st.num}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => handleSelectStep(st.idx)}
                        className={`rounded-full px-3 py-1 font-mono text-[12px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0B0B0B] text-white'
                            : 'bg-[#F2F1EE] text-[#45413C] hover:text-[#0B0B0B]'
                        }`}
                      >
                        {st.num}
                      </button>
                    );
                  })}
                  <span className="ml-2 font-mono text-[12px] text-[#6F6A64]">
                    {activeStep.badge}
                  </span>
                </div>

                <div className="grid grid-cols-1 items-center">
                  {METHOD_STEPS.map((st, idx) => {
                    const boundaries = [1.25, 2.38, 3.48];
                    const enterT =
                      idx === 0
                        ? 1
                        : ease(rise(s, boundaries[idx - 1] - 0.02, boundaries[idx - 1] + 0.16));
                    const leaveT =
                      idx < 3
                        ? ease(rise(s, boundaries[idx] - 0.16, boundaries[idx] + 0.02))
                        : 0;
                    const yPct = (1 - enterT) * 120 - leaveT * 120;
                    const vis = enterT * (1 - leaveT);
                    return (
                      <div
                        key={st.num}
                        aria-hidden={st.idx !== activeStepIdx}
                        className={`col-start-1 row-start-1 space-y-3 ${
                          st.idx === activeStepIdx ? 'pointer-events-auto' : 'pointer-events-none'
                        }`}
                      >
                        <div className="overflow-hidden">
                          <div
                            className="text-[14px] font-medium text-[#6F6A64]"
                            style={{ opacity: vis }}
                          >
                            {st.num} · {st.kicker}
                          </div>
                        </div>
                        <div className="overflow-hidden py-1 -my-1">
                          <h3
                            className="arcord-display-l text-[#0B0B0B] will-change-transform"
                            style={{
                              transform: `translate3d(0, ${yPct.toFixed(1)}%, 0)`,
                              opacity: vis > 0.02 ? 1 : 0,
                            }}
                          >
                            {st.title}
                          </h3>
                        </div>
                        <p className="arcord-lead text-[#45413C]" style={{ opacity: vis }}>
                          {st.description}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="text-[13px] font-mono text-[#6F6A64]">
                  Scroll slowly or click steps 01–04 to morph the hardware viewport.
                </div>
              </div>

              {/* Right 3D Tilted-to-Upright Wireframe -> Live Staggered Build -> Launch Hardware */}
              <div className="min-w-0 lg:col-span-7 flex justify-center">
                <div
                  className="w-full max-w-[min(660px,46vh)] sm:max-w-[min(660px,56vh)] lg:max-w-[660px]"
                  style={{ transform: `scale(${phScale.toFixed(3)})` }}
                >
                  <ArcordBevelFrame rotX={rotX} rotY={rotY} rotZ={rotZ}>
                    <div className="relative aspect-[16/10] w-full bg-[#121010] overflow-hidden">
                      {/* Push Notification Toast (Step 4 Launch) */}
                      <div
                        className="absolute left-1/2 top-4 z-30 pointer-events-none"
                        style={{
                          opacity: toastOp,
                          transform: `translate3d(-50%, ${toastSlide.toFixed(1)}%, 0)`,
                        }}
                      >
                        <div className="inline-flex items-center gap-2.5 rounded-full border border-[#8BC79A]/40 bg-[#1C1916]/95 px-4 py-2 text-xs text-[#F4F2EE] shadow-2xl backdrop-blur-md whitespace-nowrap">
                          <Bell className="h-3.5 w-3.5 text-[#8BC79A]" />
                          <span className="font-medium">Lab 04 Submitted</span>
                          <span className="font-mono text-[#8BC79A]">100 / 100 Graded</span>
                        </div>
                      </div>

                      {/* Phase 1 Layer: Sequential Q&A Brief Rows + Drawing Rules (.mq-l) */}
                      <div
                        className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-between bg-[#121010] text-[#F4F2EE]"
                        style={{ opacity: measureOp }}
                      >
                        <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] pb-3 font-mono text-[11px] text-[#A49F98]">
                          <span>Step 01 · Brief &amp; Configuration</span>
                          <span className="text-[#8BC79A]">Edge Ready</span>
                        </div>

                        <div className="space-y-4">
                          {BRIEF_QUESTIONS.map((q, idx) => (
                            <div
                              key={q.label}
                              className="space-y-1.5"
                              style={{
                                opacity: qReveal[idx],
                                transform: `translate3d(0, ${(1 - qReveal[idx]) * 12}px, 0)`,
                              }}
                            >
                              <div className="text-[11px] font-mono text-[#A49F98]">{q.label}</div>
                              <div className="text-lg sm:text-xl font-medium text-white pb-1.5">
                                {q.value}
                              </div>
                              <div
                                className="h-px w-full bg-[rgba(244,242,238,0.28)] origin-left"
                                style={{ transform: `scaleX(${qReveal[idx]})` }}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="font-mono text-[11px] text-[#6F6A64]">
                          Zero local setup · Student &amp; instructor workspaces
                        </div>
                      </div>

                      {/* Phase 2 Layer: Flying Brief Keywords + Animated Glowing SVG Wireframes (.mp-tl) */}
                      <div
                        className="absolute inset-0 bg-[#121010] p-6 sm:p-8 flex flex-col justify-center"
                        style={{ opacity: wireOp }}
                      >
                        {/* Flying Keyword Chips gliding into wireframe layout */}
                        <div className="relative z-10 flex flex-wrap gap-2 mb-3">
                          {['Cloud IDE · 16 Runtimes', 'D1 SQL <15ms', 'SEB Lockdown'].map(
                            (tag, idx) => (
                              <span
                                key={tag}
                                className="rounded-full border border-[rgba(244,242,238,0.22)] bg-[#1C1916] px-2.5 py-1 font-mono text-[10.5px] text-[#F4F2EE]"
                                style={{
                                  opacity: flyT,
                                  transform: `translate3d(${((1 - flyT) * (idx - 1) * 24).toFixed(1)}px, ${((1 - flyT) * -28).toFixed(1)}px, 0)`,
                                }}
                              >
                                {tag}
                              </span>
                            )
                          )}
                        </div>

                        <svg viewBox="0 0 640 340" className="h-[78%] w-full" aria-hidden="true">
                          <path
                            d="M 24 24 L 616 24 L 616 316 L 24 316 Z M 24 72 L 616 72"
                            fill="none"
                            stroke="#F4F2EE"
                            strokeWidth="2.5"
                            pathLength={1}
                            strokeDasharray="1 1.2"
                            strokeDashoffset={wireStroke0}
                          />
                          <path
                            d="M 180 72 L 180 316 M 210 112 L 540 112 M 210 152 L 470 152 M 210 192 L 505 192"
                            fill="none"
                            stroke="#FFC58C"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray="1 1.2"
                            strokeDashoffset={wireStroke1}
                          />
                          <path
                            d="M 210 242 L 570 242 L 570 290 L 210 290 Z M 508 42 L 590 42"
                            fill="none"
                            stroke="#8BC79A"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray="1 1.2"
                            strokeDashoffset={wireStroke2}
                          />
                        </svg>
                      </div>

                      {/* Phase 3 & 4 Layer: Staggered Build Cards -> Continuous Launch Scroll */}
                      <div
                        className="absolute inset-0 bg-[#F2F1EE]"
                        style={{ opacity: buildBgOp }}
                      >
                        <div
                          className="w-full will-change-transform"
                          style={{
                            transform: `translate3d(0, -${launchScrollPx.toFixed(1)}px, 0)`,
                          }}
                        >
                          {/* Top Staggered Chrome Bar (.mp-t) */}
                          <div
                            className="flex items-center justify-between bg-[#121010] px-4 py-2 font-mono text-[10.5px] text-[#F4F2EE]"
                            style={{
                              opacity: buildHeaderT,
                              transform: `translate3d(0, ${((1 - buildHeaderT) * -12).toFixed(1)}px, 0)`,
                            }}
                          >
                            <span>Cortex Workspace Built</span>
                            <span className="text-[#8BC79A]">Worker &lt;50ms · Ready</span>
                          </div>

                          {/* Hero Screenshot Rising (.mp-pr) */}
                          <div
                            style={{
                              opacity: buildHeroT,
                              transform: `translate3d(0, ${((1 - buildHeroT) * 24).toFixed(1)}px, 0)`,
                            }}
                          >
                            <img
                              src="/screenshots/ide-workspace.png"
                              alt="Built Cortex Cloud IDE rendered inside workflow mockup"
                              className="w-full aspect-[16/10] object-cover object-top"
                            />
                          </div>

                          {/* Classroom Card & Launch CTA (.mp-b) */}
                          <div
                            className="bg-[#121010] p-4 border-t border-[rgba(244,242,238,0.14)]"
                            style={{
                              opacity: buildCtaT,
                              transform: `translate3d(0, ${((1 - buildCtaT) * 18).toFixed(1)}px, 0)`,
                            }}
                          >
                            <div className="mb-2 flex items-center justify-between text-xs font-mono text-[#8BC79A]">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Live CS-322 Classroom Sync Active</span>
                              </span>
                              <span>&lt;15ms D1 Snapshot</span>
                            </div>
                            <img
                              src="/screenshots/classroom-labs.png"
                              alt="Cortex Classroom synchronous lab view"
                              width={2560}
                              height={1600}
                              decoding="sync"
                              className="w-full aspect-[16/10] rounded-lg border border-[rgba(244,242,238,0.14)] object-cover object-top"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </ArcordBevelFrame>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Part C: Asymmetric Studio / Philosophy Statement (#studio) */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 pb-20 sm:pb-28 pt-10">
        <div className="border-t border-[#E3E1DD] pt-16 sm:pt-20">
          <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-3 pt-2">
              <span className="arcord-label text-[#6F6A64]">Design principle</span>
            </div>

            <div className="lg:col-span-9 space-y-10 min-w-0">
              <ArcordSplitHeading
                as="h3"
                lines={['Before building another playground,', 'we fixed what breaks real CS classes.']}
                className="arcord-display-l text-[#0B0B0B]"
              />

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                <div className="md:col-span-7">
                  <p className="arcord-lead text-[#0B0B0B]">
                    Students shouldn&apos;t lose lab hours troubleshooting missing toolchains, and
                    instructors shouldn&apos;t stitch five disconnected apps to run one class and
                    grade an exam.
                  </p>
                </div>

                <div className="md:col-span-5 space-y-5 text-[16.5px] leading-relaxed text-[#45413C]">
                  <p>
                    Cortex unifies instant sandboxes, collaborative classrooms, and kiosk lockdown on
                    Cloudflare Workers (&lt;50ms worker dispatch) and D1 SQL (&lt;15ms reads).
                  </p>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <ArcordPillLink href="/learn" variant="dark-outline">
                      Browse Courses
                    </ArcordPillLink>
                    <Link
                      href="/challenges"
                      className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#0B0B0B]"
                    >
                      Practice Hub
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </ArcordRevealBlock>
        </div>
      </div>
    </section>
  );
};
