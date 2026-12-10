'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCircle2, Cpu, Database, Globe2, HardDrive } from 'lucide-react';
import { ArcordBevelFrame, ArcordPillLink } from './ArcordPrimitives';
import { useTheme } from './ThemeContext';

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const rise = (v: number, a: number, b: number) => clamp((v - a) / Math.max(0.0001, b - a));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

const METHOD_STEPS = [
  {
    idx: 0,
    num: '01',
    sTarget: 0.45,
    kicker: 'We measure your setup',
    title: 'Zero configuration at semester start',
    description:
      'Pick your language, lab rubric, or exam rules. Edge runtimes wake cleanly under 50ms worker latency with D1 SQL queries under 15ms.',
    badge: '<50ms Worker Dispatch',
  },
  {
    idx: 1,
    num: '02',
    sTarget: 1.85,
    kicker: 'We architect the stack',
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

  // s ranges [0..4.5]: [0..1.15 Measure, 1.15..2.35 Wireframe, 2.35..3.5 Build, 3.5..4.5 Launch]
  const [s, setS] = useState(0.45);
  const targetSRef = useRef(0.45);
  const smoothSRef = useRef(0.45);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const el = stageRef.current;
      if (el && window.innerWidth >= 1024 && performance.now() >= manualPinUntilRef.current) {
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

      // Rising C-major arpeggio when entering Launch step (s >= 4.05) with Sound enabled
      if (cur >= 4.05 && !launchedSoundPlayedRef.current) {
        launchedSoundPlayedRef.current = true;
        playChordStrum(1, 0.45, 1.15);
      } else if (cur < 3.6) {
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
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && stageRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetSRef.current = step.sTarget;
      setS(step.sTarget);
      const topOffset = stageRef.current.offsetTop;
      const scrollable = Math.max(0, stageRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + (step.sTarget / 4.45) * scrollable, behavior: 'smooth' });
    } else {
      targetSRef.current = step.sTarget;
      smoothSRef.current = step.sTarget;
      setS(step.sTarget);
    }
  };

  // Derive active logical step
  const activeStepIdx = s < 1.25 ? 0 : s < 2.38 ? 1 : s < 3.48 ? 2 : 3;
  const activeStep = METHOD_STEPS[activeStepIdx];

  // Exact Arcord #metodo mdPose(s) kinematics (adapted to clean widescreen 3D desk/monitor silhouette)
  const standT = ease(rise(s, 1.05, 1.75));
  const rotX = 32 * (1 - standT);
  const rotY = -16 * Math.sin(Math.PI * standT) + Math.sin(rise(s, 2.0, 4.4) * Math.PI) * 3;
  const rotZ = -18 * (1 - standT);
  const phScale = 0.9 + 0.1 * standT;

  // Screen Phase Opacities & Progress Values
  const measureOp = 1 - rise(s, 1.08, 1.45);
  const wireOp = rise(s, 1.15, 1.55) * (1 - rise(s, 2.48, 2.85));
  const wireStroke0 = 1 - rise(s, 1.35, 1.85);
  const wireStroke1 = 1 - rise(s, 1.65, 2.15);
  const wireStroke2 = 1 - rise(s, 1.9, 2.35);

  const buildReveal = rise(s, 2.48, 2.9);
  const launchScrollPx = ease(rise(s, 3.45, 4.05)) * 110;
  const toastSlide = -150 + ease(rise(s, 3.45, 3.85)) * 150;
  const toastOp = ease(rise(s, 3.45, 3.78));

  return (
    <section
      id="architecture"
      aria-label="System Workflow and Architecture"
      className="text-[#0B0B0B] scroll-mt-40"
    >
      {/* Editorial Header + Edge Telemetry Benchmarks */}
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 pt-20 sm:pt-28 pb-12 space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 pt-2">
            <span className="arcord-label text-[#6F6A64]">How Cortex works</span>
          </div>
          <div className="lg:col-span-9 min-w-0 space-y-4">
            <h2 className="arcord-display-l text-[#0B0B0B]">Tailored to fit every lab.</h2>
            <p className="arcord-lead max-w-2xl text-[#45413C]">
              Every subsystem runs on distributed Cloudflare Workers (&lt;50ms latency) and edge
              D1 SQL (&lt;15ms query latency)—from first keystroke to signed gradebook export.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E3E1DD] py-8">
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
        </div>
      </div>

      {/* Arcord #metodo 4-Step Continuous Sticky Morph Showcase */}
      <div id="metodo" ref={stageRef} className="relative lg:h-[440svh]">
        <div className="lg:sticky lg:top-0 lg:h-[100svh] w-full flex items-center py-12 lg:py-20">
          <div className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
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

                <div className="space-y-3">
                  <div className="text-[14px] font-medium text-[#6F6A64]">
                    {activeStep.num} · {activeStep.kicker}
                  </div>
                  <h3 className="arcord-display-l text-[#0B0B0B]">{activeStep.title}</h3>
                  <p className="arcord-lead text-[#45413C]">{activeStep.description}</p>
                </div>

                <div className="text-[13px] font-mono text-[#6F6A64]">
                  Scroll slowly or click steps 01–04 to morph the hardware viewport.
                </div>
              </div>

              {/* Right 3D Tilted-to-Upright Wireframe -> Live Mockup -> Launch Hardware Stage */}
              <div className="min-w-0 lg:col-span-7 flex justify-center">
                <div
                  className="w-full max-w-[680px] will-change-transform"
                  style={{ transform: `scale(${phScale.toFixed(3)})` }}
                >
                  <ArcordBevelFrame rotX={rotX} rotY={rotY} rotZ={rotZ}>
                    <div className="relative aspect-[16/10] w-full bg-[#121010] overflow-hidden">
                      {/* Push Notification Toast (Beat 4 Launch) */}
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

                      {/* Phase 1 Layer: Measurements Questionnaire Summary */}
                      <div
                        className="absolute inset-0 p-6 sm:p-8 flex flex-col justify-between bg-[#121010] text-[#F4F2EE] transition-opacity duration-200"
                        style={{ opacity: measureOp }}
                      >
                        <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] pb-3 font-mono text-[11px] text-[#A49F98]">
                          <span>Step 01 · Course Configuration Brief</span>
                          <span className="text-[#8BC79A]">Edge Ready</span>
                        </div>

                        <div className="space-y-4">
                          <div className="space-y-1">
                            <div className="text-[11px] font-mono text-[#A49F98]">Selected Suite</div>
                            <div className="text-lg sm:text-xl font-medium text-white border-b border-[rgba(244,242,238,0.14)] pb-2">
                              Cloud IDE + Virtual CS Classroom
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[11px] font-mono text-[#A49F98]">Runtime SLA</div>
                            <div className="text-lg sm:text-xl font-medium text-[#FFC58C] border-b border-[rgba(244,242,238,0.14)] pb-2">
                              Worker Compute &lt;50ms · D1 SQL &lt;15ms
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="text-[11px] font-mono text-[#A49F98]">Assessment Mode</div>
                            <div className="text-lg sm:text-xl font-medium text-[#8BC79A]">
                              Automated Rubric + SEB Lockdown Enabled
                            </div>
                          </div>
                        </div>

                        <div className="font-mono text-[11px] text-[#6F6A64]">
                          Zero local installation · Ready for student roster
                        </div>
                      </div>

                      {/* Phase 2 Layer: Animated Glowing SVG Architectural Wireframe (.mp-tl stroke-dashoffset) */}
                      <div
                        className="absolute inset-0 bg-[#121010] p-6 sm:p-8 flex items-center justify-center"
                        style={{ opacity: wireOp }}
                      >
                        <svg viewBox="0 0 640 380" className="h-full w-full" aria-hidden="true">
                          {/* Arc + Window Outer Shell Wireframe */}
                          <path
                            d="M 32 52 L 608 52 L 608 344 L 32 344 Z M 32 104 L 608 104"
                            fill="none"
                            stroke="#F4F2EE"
                            strokeWidth="2.5"
                            pathLength={1}
                            strokeDasharray="1 1.2"
                            strokeDashoffset={wireStroke0}
                          />
                          {/* Explorer & Code Split Wireframe */}
                          <path
                            d="M 185 104 L 185 344 M 216 144 L 540 144 M 216 184 L 470 184 M 216 224 L 510 224"
                            fill="none"
                            stroke="#FFC58C"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            pathLength={1}
                            strokeDasharray="1 1.2"
                            strokeDashoffset={wireStroke1}
                          />
                          {/* Launch Pill & Terminal Wireframe */}
                          <path
                            d="M 216 276 L 570 276 L 570 322 L 216 322 Z M 505 68 L 584 68"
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

                      {/* Phase 3 & 4 Layer: Built Real Cortex Workspace -> Vertical Multi-Module Launch Scroll */}
                      <div
                        className="absolute inset-0 bg-[#F2F1EE] transition-opacity duration-200"
                        style={{ opacity: buildReveal }}
                      >
                        <div
                          className="w-full will-change-transform"
                          style={{
                            transform: `translate3d(0, -${launchScrollPx.toFixed(1)}px, 0)`,
                          }}
                        >
                          <img
                            src="/screenshots/ide-workspace.png"
                            alt="Built Cortex Cloud IDE rendered inside workflow mockup"
                            className="w-full aspect-[16/10] object-cover object-top"
                          />
                          <div className="bg-[#121010] p-4 border-t border-[rgba(244,242,238,0.14)]">
                            <div className="mb-2 flex items-center justify-between text-xs font-mono text-[#8BC79A]">
                              <span className="inline-flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Live CS-322 Classroom Sync Active</span>
                              </span>
                              <span>&lt;15ms D1 Snapshot</span>
                            </div>
                            <img
                              src="/screenshots/classroom-labs.jpg"
                              alt="Cortex Classroom synchronous lab view"
                              className="w-full rounded-lg border border-[rgba(244,242,238,0.14)] object-cover object-top"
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-3 pt-2">
              <span className="arcord-label text-[#6F6A64]">Design principle</span>
            </div>

            <div className="lg:col-span-9 space-y-10 min-w-0">
              <h3 className="arcord-display-l text-[#0B0B0B]">
                Before building another playground, we fixed what breaks real CS classes.
              </h3>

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
          </div>
        </div>
      </div>
    </section>
  );
};
