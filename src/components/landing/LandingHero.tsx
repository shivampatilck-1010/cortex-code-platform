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
    tabLabel: string;
  }
> = {
  0: {
    kicker: '',
    title: 'Write, teach, and assess code.',
    subtitle:
      'From individual compilers to full department labs: cloud IDE, virtual classrooms, and exam lockdown software.',
    ctaLabel: 'Open Cloud IDE',
    ctaHref: '/ide',
    tabLabel: 'Overview',
  },
  1: {
    kicker: 'Cloud IDE · 16 Runtimes & Debugger',
    title: 'Cortex IDE',
    subtitle:
      'Sandboxed execution, Monaco IntelliSense, step debugger, SQL table view, and interactive shell with sub-50ms startup.',
    ctaLabel: 'See Cloud IDE',
    ctaHref: '/ide',
    tabLabel: '01 · Cloud IDE',
  },
  2: {
    kicker: 'Virtual Classroom · Live Synchronized Labs',
    title: 'Classroom',
    subtitle:
      'Shared instructor code buffers, WebRTC video stage, collaborative whiteboard, and automated rubric test grading.',
    ctaLabel: 'See Classroom',
    ctaHref: '/classroom',
    ctaPrefetch: false,
    tabLabel: '02 · Classroom',
  },
  3: {
    kicker: 'Exam Lockdown · Hardware Isolation & Audit',
    title: 'Lockdown',
    subtitle:
      'Display capture exclusion, low-level key interception, 10s offline recovery buffers, and signed integrity trails.',
    ctaLabel: 'See Lockdown',
    ctaHref: '/lockdown',
    tabLabel: '03 · Lockdown',
  },
};

export const LandingHero: React.FC = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const manualPinUntilRef = useRef(0);
  const targetURef = useRef(0);
  const smoothURef = useRef(0);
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

      if (reduced || Math.abs(targetURef.current - smoothURef.current) > 0.55) {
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

  const activeBeat: HeroBeat = u < 0.14 ? 0 : u < 0.45 ? 1 : u < 0.74 ? 2 : 3;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const espressoOp = rise(u, 0.09, 0.16);
    const tone =
      espressoOp < 0.5
        ? 'sand'
        : activeBeat === 1 || activeBeat === 3
          ? 'dark'
          : u > 0.96
            ? 'light'
            : activeBeat === 2
              ? 'stone'
              : 'dark';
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

  // 1. Signature Arcord Back Animation (.hp-w): giant zoom-portal scaling the black curved cord behind hardware until it fills the screen with dark Espresso!
  const zoomT = easeInOut(rise(u, 0, 0.16));
  const cordScale = 1 + Math.pow(zoomT, 1.28) * 6.4;
  const cordShiftY = zoomT * -10;
  const cordShiftX = zoomT * -4;

  // Opening text & sound fade completely out before Espresso dark flood switches text to white
  const openCopyOp = 1 - rise(u, 0.02, 0.085);

  // 2. Layered Background Crossfades (.vt-bgs i) taking over after cord swallows screen
  const bgEspressoOp = rise(u, 0.09, 0.16);
  const bgGreigeOp = rise(u, 0.39, 0.49);
  const bgTealOp = rise(u, 0.69, 0.79);
  const bgPaperOp = rise(u, 0.96, 1.0);

  // Determine luminance strictly from actual visible overlay opacity so light/dark ink never mismatches sand
  const inEspressoZoom = bgEspressoOp >= 0.45 && bgGreigeOp < 0.45;
  const isLightInkSurface =
    bgPaperOp > 0.45 || (!inEspressoZoom && (bgGreigeOp > 0.45 && bgTealOp < 0.45 || bgEspressoOp < 0.45));
  const fgColor = isLightInkSurface ? '#0B0B0B' : '#F4F2EE';
  const mutedColor = isLightInkSurface ? '#45413C' : '#C8C3BC';
  const effectivePillVariant: 'ink' | 'light-outline' | 'dark-outline' = isLightInkSurface
    ? activeBeat === 0
      ? 'ink'
      : 'dark-outline'
    : 'light-outline';

  // 3. Continuous 3D Hardware Rotation & Size Expansion Tracks
  const openUnTilt = easeInOut(rise(u, 0, 0.16));
  const stage1Rock = Math.sin(rise(u, 0.16, 0.45) * Math.PI);
  const stage2Rock = Math.sin(rise(u, 0.45, 0.75) * Math.PI);
  const stage3Rock = Math.sin(rise(u, 0.75, 0.98) * Math.PI);

  const rotX = lerp(5, 0, openUnTilt);
  const rotY = lerp(-18, 0, openUnTilt) + stage1Rock * 6.5 - stage2Rock * 5.5 + stage3Rock * 4.5;
  const rotZ = lerp(1.5, 0, openUnTilt);
  // Start compact inside the unobstructed cord arch (u=0), then scale smoothly to 1.38x in showcase stages
  const phScale = lerp(1.0, 1.38, openUnTilt);
  const phTranslateY = lerp(2, -10, openUnTilt);

  // 4. Giant Sliding Background Display Titles Behind 3D Monitor (just like Studio 96 in Frame 5)
  const word1Op = rise(u, 0.12, 0.19) * (1 - rise(u, 0.37, 0.44));
  const word1X = lerp(36, -30, rise(u, 0.12, 0.44));

  const word2Op = rise(u, 0.41, 0.48) * (1 - rise(u, 0.67, 0.74));
  const word2X = lerp(36, -30, rise(u, 0.41, 0.74));

  const word3Op = rise(u, 0.71, 0.78) * (1 - rise(u, 0.92, 0.98));
  const word3X = lerp(36, -30, rise(u, 0.71, 0.98));

  // 5. Real Video + High-Res Cortex Screen Layer Crossfades
  const screenVideoOp = 1 - rise(u, 0.12, 0.19);
  const screenIdeOp = rise(u, 0.12, 0.19) * (1 - rise(u, 0.41, 0.49));
  const screenClassOp = rise(u, 0.41, 0.49) * (1 - rise(u, 0.71, 0.79));
  const screenLockOp = rise(u, 0.71, 0.79);

  // Bottom Work copy fade-in (only after cord zoom finishes, u >= 0.14)
  const showcaseCopyOp = rise(u, 0.14, 0.21);
  const copy = SUITE_BEAT_COPY[activeBeat];
  const progressNorm = clamp(rise(u, 0.14, 0.95), 0, 1);

  return (
    <section
      id="top"
      ref={sectionRef}
      data-active-beat={activeBeat}
      className="relative lg:h-[493svh] bg-[#E2D4BE]"
      style={{ color: fgColor }}
    >
      <div className="lg:sticky lg:top-0 lg:h-[100svh] min-h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-20 pb-5 sm:pt-24 sm:pb-6 lg:pt-[88px] lg:pb-5">
        {/* Continuous Stacked Surface Layers (.vt-bgs i) */}
        <div className="pointer-events-none absolute inset-0 bg-[#E2D4BE]" aria-hidden="true">
          <div
            className="absolute inset-0"
            style={{
              opacity: bgEspressoOp,
              backgroundColor: '#161311',
              backgroundImage:
                'radial-gradient(60% 55% at 50% 42%, rgba(58, 51, 45, 0.88) 0%, rgba(22, 19, 17, 0) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{ opacity: bgGreigeOp, backgroundColor: '#CBC5BB' }}
          />
          <div
            className="absolute inset-0"
            style={{
              opacity: bgTealOp,
              backgroundColor: '#173C46',
              backgroundImage:
                'radial-gradient(60% 55% at 50% 42%, rgba(44, 102, 118, 0.45) 0%, rgba(23, 60, 70, 0) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{ opacity: bgPaperOp, backgroundColor: '#FFFFFF' }}
          />
        </div>

        {/* SIGNATURE ARCORD BACK ANIMATION (.hp-w): True Circular Arch + Right S-Turn & Horizontal Cord */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center will-change-transform -translate-y-14 sm:-translate-y-8 md:translate-y-0"
          style={{
            opacity: bgEspressoOp >= 0.99 ? 0 : 1,
            transformOrigin: '48% 36%',
            transform: `translate3d(${cordShiftX.toFixed(2)}%, ${cordShiftY.toFixed(2)}%, 0) scale(${cordScale.toFixed(3)})`,
          }}
        >
          <div className="relative w-[700px] sm:w-[920px] aspect-[16/10] md:aspect-auto md:w-full md:h-full max-w-none shrink-0">
            <svg
              viewBox="0 0 1440 900"
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full block overflow-visible"
            >
              <path
                pathLength={1}
                className="arcord-cord-draw"
                d="M 405 518 C 360 445, 365 320, 445 245 C 515 180, 610 175, 695 175 C 865 175, 1005 250, 1005 420 L 1005 445 Q 1005 535 1095 535 L 2400 535"
                fill="none"
                stroke="#121010"
                strokeWidth="112"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Embedded "Sound" Control Living Directly Inside the Right Black Ribbon Bar (Opening Beat on Desktop) */}
        {activeBeat === 0 && (
          <div
            className="hidden md:block absolute right-12 lg:right-16 top-[59.4%] -translate-y-1/2 z-30 transition-opacity duration-200"
            style={{ opacity: openCopyOp }}
          >
            <SoundTogglePill tone="cord" />
          </div>
        )}

        {/* Giant Sliding Background Typography Behind 3D Monitor */}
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
              opacity: word1Op * 0.25,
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
              opacity: word3Op * 0.25,
              transform: `translate3d(${word3X.toFixed(2)}vw, -50%, 0)`,
            }}
          >
            LOCKDOWN
          </span>
        </div>

        {/* Top Bar Inside Stage: "Suites" Kicker Left (Beats 1-3) + Sound Toggle (Mobile Always, Desktop During Beats 1-3) */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex items-center justify-between pt-2">
          <span
            className="arcord-label transition-opacity duration-200"
            style={{
              opacity: activeBeat > 0 ? showcaseCopyOp : 0,
              color: mutedColor,
            }}
          >
            Suites
          </span>
          <div className={activeBeat === 0 ? 'md:hidden' : ''}>
            <SoundTogglePill
              tone={isLightInkSurface ? (activeBeat === 2 ? 'stone' : 'light') : 'dark'}
            />
          </div>
        </div>

        {/* Centerpiece: 12-Plate Extruded 3D Obsidian Desktop Hardware Frame */}
        <div className="relative z-20 mx-auto my-2 w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 flex items-center justify-center min-h-0">
          <div
            className="w-full max-w-[250px] sm:max-w-[360px] lg:max-w-[430px] will-change-transform"
            style={{
              transform: `translate3d(0, ${phTranslateY.toFixed(1)}px, 0) scale(${phScale.toFixed(3)})`,
            }}
          >
            <ArcordBevelFrame rotX={rotX} rotY={rotY} rotZ={rotZ}>
              <div className="flex items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-3.5 py-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-[#45413C] shrink-0" />
                  <span className="h-2 w-2 rounded-full bg-[#45413C] shrink-0" />
                  <span className="h-2 w-2 rounded-full bg-[#8BC79A] shrink-0" />
                  <span className="ml-1.5 font-mono text-[10.5px] text-[#A49F98] whitespace-nowrap truncate">
                    {activeBeat === 0
                      ? 'cortex.platform'
                      : activeBeat === 1
                        ? 'cortex.dev/ide'
                        : activeBeat === 2
                          ? 'cortex.dev/classroom'
                          : 'cortex.dev/lockdown'}
                  </span>
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-[#8BC79A] whitespace-nowrap shrink-0">
                  {activeBeat === 0
                    ? '16 Runtimes'
                    : activeBeat === 1
                      ? 'Monaco Cloud'
                      : activeBeat === 2
                        ? 'CS-322 Sync'
                        : 'Kiosk Guard'}
                </span>
              </div>

              <div className="relative aspect-[16/10] w-full bg-[#0E0D0C] overflow-hidden">
                <div className="absolute inset-0" style={{ opacity: screenVideoOp }}>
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
                <img
                  src="/screenshots/ide-workspace.png"
                  alt="Cortex Cloud IDE interface with file explorer, Monaco editor, and output console"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: screenIdeOp }}
                />
                <img
                  src="/screenshots/classroom-labs.jpg"
                  alt="Cortex Virtual Classroom with CS-322 AVL rotation assignment and solution editor"
                  className="absolute inset-0 h-full w-full object-cover object-top"
                  style={{ opacity: screenClassOp }}
                />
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

        {/* Bottom Editorial Lockup + Arc Progress Line (.gp) */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-3">
          <div
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 arcord-hero-enter"
            style={{ opacity: activeBeat === 0 ? openCopyOp : showcaseCopyOp }}
          >
            <div className="max-w-2xl space-y-1.5">
              {activeBeat > 0 && (
                <div className="text-[13px] font-medium" style={{ color: mutedColor }}>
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
              {activeBeat === 0 && (
                <div
                  className="hidden sm:flex items-center gap-3 pr-1 text-[13px]"
                  style={{ color: mutedColor }}
                >
                  <div
                    className="relative h-9 w-[2px] overflow-hidden rounded-full bg-[#0B0B0B]/20"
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

          {/* Signature Frame 5 Arch-Bump Bottom Progress Line (.gp / .gp-m) + Clean Stage Controls */}
          <div className="pt-1 space-y-2">
            <div className="relative h-6 w-full overflow-hidden" aria-hidden="true">
              <svg
                viewBox="0 0 1200 28"
                preserveAspectRatio="none"
                className="h-full w-full block overflow-visible"
              >
                {/* Resting 22% Track */}
                <path
                  d="M 0 24 L 28 24 A 14 14 0 0 1 56 24 L 1200 24"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1.4"
                  vectorEffect="non-scaling-stroke"
                />
                {/* Masked Progress Sweep */}
                <path
                  d="M 0 24 L 28 24 A 14 14 0 0 1 56 24 L 1200 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                  style={{
                    clipPath: `inset(0 ${((1 - progressNorm) * 100).toFixed(2)}% 0 0)`,
                  }}
                />
              </svg>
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
                      className={`rounded-full px-3 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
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

              <span className="hidden sm:inline font-mono text-[11.5px]" style={{ color: mutedColor }}>
                {activeBeat === 0 ? 'Scroll down for cord zoom reveal' : `Stage ${activeBeat} of 3`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
