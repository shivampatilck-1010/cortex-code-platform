'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArcordBevelFrame, ArcordPillLink, SoundTogglePill } from './ArcordPrimitives';

type HeroBeat = 0 | 1 | 2 | 3;

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const rise = (v: number, a: number, b: number) => clamp((v - a) / Math.max(0.0001, b - a));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const SUITE_BEAT_COPY: Record<
  HeroBeat,
  {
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
    kicker: 'Cortex Platform · Unified Code Infrastructure',
    title: 'Write, teach, and assess code.',
    subtitle:
      'From individual compilers to full department labs: real-time cloud IDE, synchronous classrooms, and native lockdown software.',
    ctaLabel: 'Open Cloud IDE',
    ctaHref: '/ide',
    pillVariant: 'ink',
    tabLabel: '00 · Overview',
  },
  1: {
    kicker: '01 · Developer Workspace',
    title: 'Cortex Cloud IDE',
    subtitle:
      '16 sandboxed runtimes, Monaco IntelliSense, step debugger, SQL visualizer, and interactive shell with sub-50ms startup.',
    ctaLabel: 'Launch Cloud IDE',
    ctaHref: '/ide',
    pillVariant: 'light-outline',
    tabLabel: '01 · Cloud IDE',
  },
  2: {
    kicker: '02 · Synchronous Virtual Labs',
    title: 'Cortex Classroom',
    subtitle:
      'Live instructor code buffers, WebRTC video stage, shared vector whiteboard, and automated rubric test grading.',
    ctaLabel: 'Enter Classroom',
    ctaHref: '/classroom',
    ctaPrefetch: false,
    pillVariant: 'dark-outline',
    tabLabel: '02 · Classroom',
  },
  3: {
    kicker: '03 · Proctored Exam Engine',
    title: 'Cortex Lockdown',
    subtitle:
      'Display-capture hardware blocking, low-level keystroke interception, 10s offline recovery buffers, and signed audit logs.',
    ctaLabel: 'Explore Lockdown',
    ctaHref: '/lockdown',
    pillVariant: 'light-outline',
    tabLabel: '03 · Lockdown',
  },
};

export const LandingHero: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const manualPinUntilRef = useRef(0);
  const targetURef = useRef(0);
  const smoothURef = useRef(0);

  // Continuous scroll progress [0..1] on desktop, or stepped when clicking beat buttons / mobile
  const [u, setU] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = () => {
      const el = sectionRef.current;
      if (el && window.innerWidth >= 1024 && performance.now() >= manualPinUntilRef.current) {
        const rect = el.getBoundingClientRect();
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        targetURef.current = clamp(-rect.top / scrollable, 0, 1);
      }

      if (reduced) {
        smoothURef.current = targetURef.current;
      } else {
        smoothURef.current += (targetURef.current - smoothURef.current) * 0.16;
      }

      const diff = Math.abs(targetURef.current - smoothURef.current);
      setU(smoothURef.current);

      if (diff > 0.0005) {
        rafId = requestAnimationFrame(tick);
      } else {
        smoothURef.current = targetURef.current;
        setU(smoothURef.current);
        rafId = null;
      }
    };

    const kick = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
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

  // Derive discrete active Beat for copy & header contract while keeping continuous visual transforms on `u`
  const activeBeat: HeroBeat = u < 0.15 ? 0 : u < 0.45 ? 1 : u < 0.74 ? 2 : 3;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tone =
      activeBeat === 0
        ? 'sand'
        : activeBeat === 1 || activeBeat === 3
          ? 'dark'
          : u > 0.94
            ? 'light'
            : 'stone';
    window.dispatchEvent(new CustomEvent('cortex-hero-beat-change', { detail: { beat: activeBeat, tone } }));
  }, [activeBeat, u]);

  const handleSelectBeat = (beat: HeroBeat) => {
    const targets: Record<HeroBeat, number> = { 0: 0, 1: 0.28, 2: 0.58, 3: 0.86 };
    const nextU = targets[beat];

    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && sectionRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetURef.current = nextU;
      setU(nextU);
      const topOffset = sectionRef.current.offsetTop;
      const scrollable = Math.max(0, sectionRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + scrollable * nextU, behavior: 'smooth' });
    } else {
      targetURef.current = nextU;
      smoothURef.current = nextU;
      setU(nextU);
    }
  };

  // Continuous Layered Background Crossfades (exact Arcord .vt-bgs i stack)
  const bgEspressoOp = rise(u, 0.08, 0.18);
  const bgGreigeOp = rise(u, 0.39, 0.49);
  const bgTealOp = rise(u, 0.69, 0.79);
  const bgPaperOp = rise(u, 0.96, 1.0);

  // Continuous Text Contrast Transition
  const isLightInkSurface = bgPaperOp > 0.45 || (bgGreigeOp > 0.45 && bgTealOp < 0.45) || bgEspressoOp < 0.45;
  const fgColor = isLightInkSurface ? '#0B0B0B' : '#F4F2EE';
  const mutedColor = isLightInkSurface ? '#45413C' : '#C8C3BC';
  const effectivePillVariant: 'ink' | 'light-outline' | 'dark-outline' = isLightInkSurface
    ? activeBeat === 0
      ? 'ink'
      : 'dark-outline'
    : 'light-outline';

  // Continuous 3D Hardware Rotation & Translation Tracks
  const openUnTilt = easeInOut(rise(u, 0, 0.15));
  const stage1Rock = Math.sin(rise(u, 0.15, 0.45) * Math.PI);
  const stage2Rock = Math.sin(rise(u, 0.45, 0.75) * Math.PI);
  const stage3Rock = Math.sin(rise(u, 0.75, 0.98) * Math.PI);

  const rotX = lerp(5, 0, openUnTilt);
  const rotY = lerp(-18, 0, openUnTilt) + stage1Rock * 6.5 - stage2Rock * 5.5 + stage3Rock * 4.5;
  const rotZ = lerp(1.5, 0, openUnTilt);
  const phScale = lerp(0.95, 1.0, openUnTilt);
  const phTranslateY = lerp(8, -10, openUnTilt);

  // Continuous Horizontal Giant Typography Tracks
  const word1Op = rise(u, 0.1, 0.18) * (1 - rise(u, 0.37, 0.44));
  const word1X = lerp(34, -28, rise(u, 0.1, 0.44));

  const word2Op = rise(u, 0.4, 0.48) * (1 - rise(u, 0.67, 0.74));
  const word2X = lerp(34, -28, rise(u, 0.4, 0.74));

  const word3Op = rise(u, 0.7, 0.78) * (1 - rise(u, 0.92, 0.98));
  const word3X = lerp(34, -28, rise(u, 0.7, 0.98));

  // Cross-fade opaquely between the real hardware visual layers inside the 3D screen
  const screenVideoOp = 1 - rise(u, 0.11, 0.19);
  const screenIdeOp = rise(u, 0.11, 0.19) * (1 - rise(u, 0.41, 0.49));
  const screenClassOp = rise(u, 0.41, 0.49) * (1 - rise(u, 0.71, 0.79));
  const screenLockOp = rise(u, 0.71, 0.79);

  // Opening cord fades gracefully once showcase enters
  const cordOpacity = 1 - rise(u, 0.03, 0.14);
  const copy = SUITE_BEAT_COPY[activeBeat];
  const progressBarTranslate = -100 + clamp(u, 0, 1) * 100;

  return (
    <section
      id="top"
      ref={sectionRef}
      data-active-beat={activeBeat}
      className="relative lg:h-[493svh] bg-[#E2D4BE]"
      style={{ color: fgColor }}
    >
      <div className="lg:sticky lg:top-0 lg:h-[100svh] min-h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-20 pb-5 sm:pt-24 sm:pb-6 lg:pt-[90px] lg:pb-5">
        {/* Continuous Stacked Surface Layers (.vt-bgs i) */}
        <div className="pointer-events-none absolute inset-0 bg-[#E2D4BE]" aria-hidden="true">
          {/* 1. Espresso (#161311) + Warm Glow */}
          <div
            className="absolute inset-0"
            style={{
              opacity: bgEspressoOp,
              backgroundColor: '#161311',
              backgroundImage:
                'radial-gradient(60% 55% at 50% 42%, rgba(58, 51, 45, 0.88) 0%, rgba(22, 19, 17, 0) 100%)',
            }}
          />
          {/* 2. Greige (#CBC5BB) */}
          <div
            className="absolute inset-0"
            style={{ opacity: bgGreigeOp, backgroundColor: '#CBC5BB' }}
          />
          {/* 3. Deep Teal (#173C46) */}
          <div
            className="absolute inset-0"
            style={{
              opacity: bgTealOp,
              backgroundColor: '#173C46',
              backgroundImage:
                'radial-gradient(60% 55% at 50% 42%, rgba(44, 102, 118, 0.45) 0%, rgba(23, 60, 70, 0) 100%)',
            }}
          />
          {/* 4. Paper (#FFFFFF) */}
          <div
            className="absolute inset-0"
            style={{ opacity: bgPaperOp, backgroundColor: '#FFFFFF' }}
          />
        </div>

        {/* Opening Sand Sweeping Architectural Cord Ribbon */}
        <svg
          viewBox="0 0 1440 520"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 top-[18%] h-[52%] w-full"
          style={{ opacity: cordOpacity }}
        >
          <path
            pathLength={1}
            className="arcord-cord-draw"
            d="M 190 365 C 210 135, 390 85, 585 95 C 790 105, 920 185, 935 305 C 948 395, 1085 415, 1465 408"
            fill="none"
            stroke="#121010"
            strokeWidth="128"
            strokeLinecap="round"
          />
        </svg>

        {/* Continuous Horizontally Gliding Giant Typography Behind 3D Hardware */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none"
        >
          <span
            className="arcord-display absolute top-1/2 whitespace-nowrap text-[#E2D4BE] will-change-transform"
            style={{
              fontSize: 'clamp(96px, 16.5vw, 340px)',
              lineHeight: 0.8,
              letterSpacing: '-0.055em',
              opacity: word1Op * 0.24,
              transform: `translate3d(${word1X.toFixed(2)}vw, -50%, 0)`,
            }}
          >
            CLOUD IDE
          </span>

          <span
            className="arcord-display absolute top-1/2 whitespace-nowrap text-[#0B0B0B] will-change-transform"
            style={{
              fontSize: 'clamp(96px, 16.5vw, 340px)',
              lineHeight: 0.8,
              letterSpacing: '-0.055em',
              opacity: word2Op * 0.14,
              transform: `translate3d(${word2X.toFixed(2)}vw, -50%, 0)`,
            }}
          >
            CLASSROOM
          </span>

          <span
            className="arcord-display absolute top-1/2 whitespace-nowrap text-[#FFC58C] will-change-transform"
            style={{
              fontSize: 'clamp(96px, 16.5vw, 340px)',
              lineHeight: 0.8,
              letterSpacing: '-0.055em',
              opacity: word3Op * 0.24,
              transform: `translate3d(${word3X.toFixed(2)}vw, -50%, 0)`,
            }}
          >
            LOCKDOWN
          </span>
        </div>

        {/* Acoustic Sound Toggle on Right */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex items-center justify-end">
          <SoundTogglePill
            tone={isLightInkSurface ? (activeBeat === 2 ? 'stone' : 'light') : 'dark'}
          />
        </div>

        {/* Centerpiece: 12-Plate Extruded 3D Obsidian Desktop Hardware Frame */}
        <div className="relative z-20 mx-auto my-2 w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 flex items-center justify-center min-h-0">
          <div
            className="w-full max-w-[620px] xl:max-w-[680px] will-change-transform"
            style={{
              transform: `translate3d(0, ${phTranslateY.toFixed(1)}px, 0) scale(${phScale.toFixed(3)})`,
            }}
          >
            <ArcordBevelFrame rotX={rotX} rotY={rotY} rotZ={rotZ}>
              {/* Hardware Browser Bezel Header */}
              <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#45413C]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#45413C]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#8BC79A]" />
                  <span className="ml-2 font-mono text-[11px] text-[#A49F98]">
                    {activeBeat === 0
                      ? 'cortex.platform · Live Walkthrough'
                      : activeBeat === 1
                        ? 'cortex.dev/ide · Monaco Cloud Workspace'
                        : activeBeat === 2
                          ? 'cortex.dev/classroom · CS-322 Live Lab'
                          : 'cortex.dev/lockdown · Candidate Kiosk'}
                  </span>
                </div>

                <span className="hidden sm:inline font-mono text-[10.5px] text-[#8BC79A]">
                  16 Runtimes · Live Preview
                </span>
              </div>

              {/* 16:10 Hardware Display Aperture with Real Video & Real Cortex Screenshots */}
              <div className="relative aspect-[16/10] w-full bg-[#0E0D0C] overflow-hidden">
                {/* Opening Beat (00): Auto-looping muted real walkthrough inside 3D Monitor */}
                <div
                  className="absolute inset-0 transition-opacity duration-200"
                  style={{ opacity: screenVideoOp }}
                >
                  <video
                    src="/videos/finalcortex.mp4"
                    poster="/screenshots/ide-workspace.png"
                    muted
                    autoPlay
                    loop
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Beat 01: Real Cloud IDE Screenshot (/ide) */}
                <img
                  src="/screenshots/ide-workspace.png"
                  alt="Cortex Cloud IDE interface with file explorer, Monaco editor, and output console"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: screenIdeOp }}
                />

                {/* Beat 02: Real Virtual Classroom Screenshot (CS-322 Labs) */}
                <img
                  src="/screenshots/classroom-labs.jpg"
                  alt="Cortex Virtual Classroom with CS-322 AVL rotation assignment and solution editor"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: screenClassOp }}
                />

                {/* Beat 03: Real Lockdown Examination Kiosk Screenshot */}
                <img
                  src="/screenshots/lockdown-kiosk.png"
                  alt="Cortex Lockdown candidate exam readiness and restricted assessment console"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: screenLockOp }}
                />
              </div>
            </ArcordBevelFrame>
          </div>
        </div>

        {/* Bottom Typography Lockup, Vertical Animated Scroll Gauge, Pill CTA & Progress Line */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="max-w-2xl space-y-2">
              {activeBeat > 0 && (
                <div
                  className="text-[13px] font-medium uppercase tracking-wide"
                  style={{ color: mutedColor }}
                >
                  {copy.kicker}
                </div>
              )}
              {activeBeat === 0 ? (
                <h1 className="arcord-display-m">{copy.title}</h1>
              ) : (
                <div className="arcord-display-m" role="heading" aria-level={2}>
                  {copy.title}
                </div>
              )}
              <p className="arcord-body max-w-xl" style={{ color: mutedColor }}>
                {copy.subtitle}
              </p>
            </div>

            <div className="flex items-center gap-5 shrink-0">
              {/* Signature Animated Vertical Scroll Gauge (.hp-go) */}
              {activeBeat === 0 && (
                <div
                  className="hidden sm:flex items-center gap-3 pr-1 text-[13px]"
                  style={{ color: mutedColor, opacity: cordOpacity }}
                >
                  <div
                    className="relative h-10 w-[2px] overflow-hidden rounded-full bg-[#0B0B0B]/20"
                    aria-hidden="true"
                  >
                    <span className="arcord-scroll-line absolute inset-0 rounded-full bg-[#0B0B0B]" />
                  </div>
                  <span>Scroll</span>
                </div>
              )}

              <ArcordPillLink
                href={copy.ctaHref}
                prefetch={copy.ctaPrefetch}
                variant={effectivePillVariant}
              >
                {copy.ctaLabel}
              </ArcordPillLink>
            </div>
          </div>

          {/* Masked Continuous Bottom Progress Line (.gp / .gp-m) + Clickable Beat Tabs */}
          <div className="space-y-2.5">
            <div className="relative h-[2px] w-full overflow-hidden bg-current/20" aria-hidden="true">
              <div
                className="h-full w-full bg-current will-change-transform"
                style={{ transform: `translate3d(${progressBarTranslate.toFixed(2)}%, 0, 0)` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Hero showcase stages" className="flex flex-wrap items-center gap-1.5">
                {([0, 1, 2, 3] as HeroBeat[]).map((beat) => {
                  const selected = activeBeat === beat;
                  return (
                    <button
                      key={beat}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectBeat(beat)}
                      className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? isLightInkSurface
                            ? 'bg-[#0B0B0B] text-white'
                            : 'bg-[#F4F2EE] text-[#0B0B0B]'
                          : isLightInkSurface
                            ? 'text-[#45413C] hover:text-[#0B0B0B]'
                            : 'text-[#C8C3BC] hover:text-white'
                      }`}
                    >
                      {SUITE_BEAT_COPY[beat].tabLabel}
                    </button>
                  );
                })}
              </div>

              <span className="hidden sm:inline font-mono text-[12px]" style={{ color: mutedColor }}>
                {activeBeat === 0 ? 'Scroll down to transform stage' : `Stage ${activeBeat} of 3`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
