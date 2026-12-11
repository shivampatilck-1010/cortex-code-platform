'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArcordBevelFrame,
  ArcordPillLink,
  ArcordSplitHeading,
  ArcordWordReveal,
  CortexArcMark,
  SoundTogglePill,
} from './ArcordPrimitives';
import { arcordAudio } from './ArcordAudioEngine';
import { useTheme } from './ThemeContext';

type HeroBeat = 0 | 1 | 2 | 3;

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const rise = (v: number, a: number, b: number) => clamp((v - a) / Math.max(0.0001, b - a));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const CORD_TAIL_X0 = 1095;
const CORD_TAIL_X1 = 2900;
const CORD_TAIL_Y = 535;
const CORD_TAIL_PTS = 33;

const REST_CORD_POINTS = Array.from({ length: CORD_TAIL_PTS }, (_, i) => {
  const x = CORD_TAIL_X0 + (i / (CORD_TAIL_PTS - 1)) * (CORD_TAIL_X1 - CORD_TAIL_X0);
  return `${x.toFixed(1)},${CORD_TAIL_Y}`;
}).join(' ');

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
  const { soundEnabled } = useTheme();
  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const cordTailRef = useRef<SVGPolylineElement>(null);
  const soundRiderRef = useRef<HTMLDivElement>(null);
  const bezelWrapRef = useRef<HTMLDivElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);

  const manualPinUntilRef = useRef(0);
  const targetURef = useRef(0);
  const smoothURef = useRef(0);
  const lastReportedURef = useRef(0);
  const [u, setU] = useState(0);
  const [skipCordIntro, setSkipCordIntro] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.scrollY > 24) {
      setSkipCordIntro(true);
    }
  }, []);

  // Zero-re-render pointer depth on Beat 00 hardware card (mutated directly on bezelWrapRef)
  const targetPtrRef = useRef({ x: 0, y: 0 });
  const smoothPtrRef = useRef({ x: 0, y: 0 });

  // Single-rAF scroll + pointer depth scheduler
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    const applyBezelDepth = (curU: number) => {
      const wrap = bezelWrapRef.current;
      if (!wrap) return;
      const openUnTilt = easeInOut(rise(curU, 0, 0.16));
      const zoomT = easeInOut(rise(curU, 0, 0.16));
      const ptrWeight = 1 - zoomT;
      const phScale = lerp(1.0, 1.38, openUnTilt);
      const tx = smoothPtrRef.current.x * 26 * ptrWeight;
      const ty = lerp(2, -10, openUnTilt) + smoothPtrRef.current.y * 18 * ptrWeight;
      const rz = ptrWeight * smoothPtrRef.current.x * 2.4;
      wrap.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${phScale.toFixed(3)}) rotateZ(${rz.toFixed(2)}deg)`;
    };

    const tick = () => {
      const el = sectionRef.current;
      if (el && performance.now() >= manualPinUntilRef.current) {
        const rect = el.getBoundingClientRect();
        const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
        targetURef.current = clamp(-rect.top / scrollable, 0, 1);
      }

      if (reduced || Math.abs(targetURef.current - smoothURef.current) > 0.55) {
        smoothURef.current = targetURef.current;
      } else {
        smoothURef.current += (targetURef.current - smoothURef.current) * 0.16;
      }

      const nextU = smoothURef.current;
      if (Math.abs(nextU - lastReportedURef.current) > 0.0005) {
        lastReportedURef.current = nextU;
        setU(nextU);
      }

      if (!reduced && finePointer) {
        smoothPtrRef.current.x += (targetPtrRef.current.x - smoothPtrRef.current.x) * 0.07;
        smoothPtrRef.current.y += (targetPtrRef.current.y - smoothPtrRef.current.y) * 0.07;
      }
      applyBezelDepth(nextU);

      const uDiff = Math.abs(targetURef.current - smoothURef.current);
      const pDiff =
        Math.abs(targetPtrRef.current.x - smoothPtrRef.current.x) +
        Math.abs(targetPtrRef.current.y - smoothPtrRef.current.y);

      if (uDiff > 0.0005 || (!reduced && finePointer && pDiff > 0.002)) {
        rafId = requestAnimationFrame(tick);
      } else {
        smoothURef.current = targetURef.current;
        smoothPtrRef.current = { ...targetPtrRef.current };
        applyBezelDepth(smoothURef.current);
        rafId = null;
      }
    };

    const kick = () => {
      if (rafId === null) rafId = requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!finePointer || reduced) return;
      if (e.pointerType && e.pointerType !== 'mouse') return;
      targetPtrRef.current = {
        x: e.clientX / (window.innerWidth || 1440) - 0.5,
        y: e.clientY / (window.innerHeight || 900) - 0.5,
      };
      kick();
    };

    const onPointerLeave = () => {
      targetPtrRef.current = { x: 0, y: 0 };
      kick();
    };

    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  // Interactive Pluckable Hero Horizontal Cord (.hp-cord) + Synced Sound Button Vertical Bounce
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId: number | null = null;
    const state = {
      pluckT: 0.45,
      bend: 0,
      amp: 0,
      vel: 0,
      lastSvgY: null as number | null,
      lastTime: 0,
      lastAudioMs: 0,
    };

    const setRiderY = (dySvg: number, meetScale: number) => {
      const rider = soundRiderRef.current;
      if (!rider) return;
      const py = dySvg * meetScale;
      rider.style.transform = Math.abs(py) < 0.08 ? '' : `translate3d(0, ${py.toFixed(2)}px, 0)`;
    };

    const getMeetMetrics = () => {
      const svg = svgRef.current;
      if (!svg) return null;
      const r = svg.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      const scale = Math.min(r.width / 1440, r.height / 900);
      const offsetX = r.left + (r.width - 1440 * scale) / 2;
      const offsetY = r.top + (r.height - 900 * scale) / 2;
      return { r, scale, offsetX, offsetY };
    };

    const evalCordYAt = (t: number) => {
      const qRaw = Math.min(1, t / 0.22);
      const q = qRaw * qRaw * (3 - 2 * qRaw);
      let dy = 0;
      if (state.bend !== 0) {
        const env =
          t <= state.pluckT
            ? t / Math.max(0.08, state.pluckT)
            : (1 - t) / Math.max(0.08, 1 - state.pluckT);
        dy += state.bend * env;
      }
      if (Math.abs(state.amp) > 0.02) {
        const wave =
          Math.sin(Math.PI * t) +
          0.32 * Math.sin(2 * Math.PI * t) * (state.pluckT - 0.5) * 2 +
          0.14 * Math.sin(3 * Math.PI * t);
        dy += state.amp * wave;
      }
      return CORD_TAIL_Y + q * dy;
    };

    const renderTail = (meetScale: number) => {
      const poly = cordTailRef.current;
      if (!poly) return;
      const pts: string[] = [];
      for (let i = 0; i < CORD_TAIL_PTS; i++) {
        const t = i / (CORD_TAIL_PTS - 1);
        const x = CORD_TAIL_X0 + t * (CORD_TAIL_X1 - CORD_TAIL_X0);
        const y = evalCordYAt(t);
        pts.push(`${x.toFixed(1)},${y.toFixed(2)}`);
      }
      poly.setAttribute('points', pts.join(' '));
      const riderDy = evalCordYAt(0.22) - CORD_TAIL_Y;
      setRiderY(riderDy, meetScale);
    };

    const stepCordPhysics = () => {
      const m = getMeetMetrics();
      const k = -0.22 * state.amp;
      state.vel = (state.vel + k) * 0.89;
      state.amp += state.vel;
      if (m) renderTail(m.scale);

      if (Math.abs(state.amp) > 0.1 || Math.abs(state.vel) > 0.1 || Math.abs(state.bend) > 0.05) {
        rafId = requestAnimationFrame(stepCordPhysics);
      } else {
        state.amp = 0;
        state.vel = 0;
        state.bend = 0;
        if (cordTailRef.current) cordTailRef.current.setAttribute('points', REST_CORD_POINTS);
        setRiderY(0, 1);
        rafId = null;
      }
    };

    const triggerCordAudio = (relT: number, speedNorm: number) => {
      if (!soundEnabledRef.current) return;
      const now = performance.now();
      if (now - state.lastAudioMs < 160) return;
      state.lastAudioMs = now;
      arcordAudio.playPluck(130.81, Math.max(0.32, speedNorm), 0, 0.72, relT);
    };

    const handleCoordMove = (clientX: number, clientY: number, timeStamp: number) => {
      if (smoothURef.current > 0.025 || window.scrollY > 18) return;
      const m = getMeetMetrics();
      if (!m) return;

      const svgX = (clientX - m.offsetX) / m.scale;
      const svgY = (clientY - m.offsetY) / m.scale;
      const relY = svgY - CORD_TAIL_Y;
      const inCordX = svgX >= CORD_TAIL_X0 + 10 && clientX <= window.innerWidth + 10;

      const now = timeStamp || performance.now();
      const dt = Math.max(1, now - state.lastTime);

      if (!inCordX) {
        if (Math.abs(state.bend) > 2) {
          const vNorm = Math.max(0.3, Math.min(1, Math.abs(state.bend) / 28));
          state.vel = -state.bend * 0.42;
          triggerCordAudio(state.pluckT, vNorm);
          if (rafId === null) rafId = requestAnimationFrame(stepCordPhysics);
        }
        state.bend = 0;
        state.lastSvgY = null;
        return;
      }

      const relT = clamp((svgX - CORD_TAIL_X0) / 560, 0.12, 0.85);
      const dy = state.lastSvgY === null ? 0 : relY - state.lastSvgY;
      const speedPxPerMs = Math.abs(dy * m.scale) / dt;
      const crossedCenter =
        state.lastSvgY !== null &&
        ((state.lastSvgY < 0 && relY >= 0) || (state.lastSvgY > 0 && relY <= 0));

      state.pluckT = relT;
      state.lastSvgY = relY;
      state.lastTime = now;

      if (crossedCenter) {
        const vNorm = Math.max(0.28, Math.min(1, speedPxPerMs / 1.7));
        state.vel = (dy >= 0 ? 1 : -1) * Math.max(7.0, vNorm * 17.0);
        state.bend = 0;
        triggerCordAudio(relT, vNorm);
        if (rafId === null) rafId = requestAnimationFrame(stepCordPhysics);
      } else if (Math.abs(relY) <= 72) {
        state.bend = Math.max(-28, Math.min(28, relY * 0.42));
        renderTail(m.scale);
        if (rafId === null) rafId = requestAnimationFrame(stepCordPhysics);
      } else if (Math.abs(state.bend) > 2) {
        const vNorm = Math.max(0.3, Math.min(1, Math.abs(state.bend) / 28));
        state.vel = -state.bend * 0.42;
        state.bend = 0;
        triggerCordAudio(relT, vNorm);
        if (rafId === null) rafId = requestAnimationFrame(stepCordPhysics);
      }
    };

    const onPointerMove = (e: PointerEvent) => handleCoordMove(e.clientX, e.clientY, e.timeStamp);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) handleCoordMove(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp);
    };

    const syncSoundRiderPosition = () => {
      const rider = soundRiderRef.current;
      const stage = stageRef.current;
      const m = getMeetMetrics();
      if (!rider || !stage || !m || smoothURef.current > 0.02) return;
      const stageTop = stage.getBoundingClientRect().top;
      const cordCenterY = m.offsetY + CORD_TAIL_Y * m.scale - stageTop;
      if (cordCenterY > 80) {
        rider.style.top = `${cordCenterY.toFixed(1)}px`;
      }
    };

    syncSoundRiderPosition();
    window.addEventListener('resize', syncSoundRiderPosition, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      window.removeEventListener('resize', syncSoundRiderPosition);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const activeBeat: HeroBeat = u < 0.14 ? 0 : u < 0.45 ? 1 : u < 0.74 ? 2 : 3;

  // 1. Signature Arcord Central Growth from Top Apex Stroke Center (695, 175) = (48.26% 19.44%)
  const zoomT = easeInOut(rise(u, 0, 0.16));
  const cordScale = Math.pow(15, clamp(zoomT / 0.56, 0, 1));

  // Arch stroke bounds in 0..900 SVG height: top edge moves up from (175 - 56 = 119) as cordScale expands
  const archTopScreenYNorm = (175 - 56 * cordScale) / 900;
  const navLight = u < 0.16 && archTopScreenYNorm <= 0.055;
  const cordCoversScreen = cordScale >= 7.5;

  // Opening text & sound fade out quickly before zooming arch crosses bottom copy
  const openCopyOp = 1 - rise(u, 0.005, 0.042);
  const openCopyLiftY = -rise(u, 0, 0.06) * 32;

  // 2. Layered Background Crossfades (.vt-bgs i) taking over after black arch covers viewport
  const bgEspressoOp = rise(u, 0.095, 0.16);
  const bgGreigeOp = rise(u, 0.39, 0.49);
  const bgTealOp = rise(u, 0.69, 0.79);
  const bgPaperOp = rise(u, 0.96, 1.0);

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (u > 0.16) {
      if (!vid.paused) vid.pause();
    } else if (vid.paused) {
      vid.play().catch(() => {});
    }
  }, [u]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tone =
      !cordCoversScreen && bgEspressoOp < 0.5
        ? 'sand'
        : activeBeat === 1 || activeBeat === 3 || cordCoversScreen
          ? 'dark'
          : u > 0.96
            ? 'light'
            : activeBeat === 2
              ? 'stone'
              : 'dark';
    window.dispatchEvent(
      new CustomEvent('cortex-hero-beat-change', {
        detail: { beat: activeBeat, tone, navLight },
      })
    );
  }, [activeBeat, bgEspressoOp, cordCoversScreen, navLight, u]);

  const inEspressoZoom = (cordCoversScreen || bgEspressoOp >= 0.45) && bgGreigeOp < 0.45;
  const inTealBeat = bgTealOp > 0.45 && bgPaperOp <= 0.45;
  const isLightInkSurface =
    bgPaperOp > 0.45 ||
    (!inEspressoZoom && ((bgGreigeOp > 0.45 && bgTealOp < 0.45) || (!cordCoversScreen && bgEspressoOp < 0.45)));
  const fgColor = isLightInkSurface ? '#0B0B0B' : inTealBeat ? '#FBF1E4' : '#F4F2EE';
  const mutedColor = isLightInkSurface
    ? '#45413C'
    : inTealBeat
      ? 'rgba(251, 241, 228, 0.8)'
      : '#A49F98';
  const effectivePillVariant: 'ink' | 'light-outline' | 'dark-outline' = isLightInkSurface
    ? activeBeat === 0
      ? 'ink'
      : 'dark-outline'
    : 'light-outline';

  const handleSelectBeat = (beat: HeroBeat) => {
    const targets: Record<HeroBeat, number> = { 0: 0, 1: 0.28, 2: 0.58, 3: 0.86 };
    const nextU = targets[beat];

    if (typeof window !== 'undefined' && sectionRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetURef.current = nextU;
      setU(nextU);
      const topOffset = sectionRef.current.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(0, sectionRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + scrollable * nextU, behavior: 'smooth' });
    } else {
      targetURef.current = nextU;
      smoothURef.current = nextU;
      setU(nextU);
    }
  };

  // 3. Continuous Central 3D Hardware Kinematics + Pointer Parallax (hx, hy) + Smooth Beat Sway
  const openUnTilt = easeInOut(rise(u, 0, 0.16));
  const swayWindow = clamp((u - 0.16) / 0.27, 0, 3);
  const swayEnv =
    swayWindow <= 0 || swayWindow >= 3
      ? 0
      : easeInOut(clamp(swayWindow / 0.5, 0, 1)) * easeInOut(clamp((3 - swayWindow) / 0.5, 0, 1));
  const beatSwayY = -7 * Math.cos(Math.PI * swayWindow) * swayEnv;

  const rotX = lerp(5, 0, openUnTilt);
  const rotY = lerp(-18, 0, openUnTilt) + beatSwayY;
  const rotZ = lerp(1.5, 0, openUnTilt);
  const phScale = lerp(1.0, 1.24, openUnTilt);
  const phTranslateY = lerp(2, -10, openUnTilt);

  // 4. Giant Sliding Background Display Titles Behind Centered Monitor (Exact Arcord .vt-name opacity & palette)
  const word1Op = rise(u, 0.12, 0.2) * (1 - rise(u, 0.37, 0.44));
  const word1X = lerp(24, -22, rise(u, 0.12, 0.44));

  const word2Op = rise(u, 0.41, 0.49) * (1 - rise(u, 0.67, 0.74));
  const word2X = lerp(24, -22, rise(u, 0.41, 0.74));

  const word3Op = rise(u, 0.71, 0.79) * (1 - rise(u, 0.92, 0.98));
  const word3X = lerp(24, -22, rise(u, 0.71, 0.98));

  // 5. Real Vertical Slide Screen Carousel (.vt-s + .vt-dim) + Night End Screen (.vt-off)
  const scIn1 = easeInOut(rise(u, 0.12, 0.2));
  const scIn2 = easeInOut(rise(u, 0.42, 0.5));
  const scIn3 = easeInOut(rise(u, 0.72, 0.8));

  const screenY0 = -scIn1 * 22;
  const dim0 = scIn1 * 0.55;

  const screenY1 = (1 - scIn1) * 102 - scIn2 * 22;
  const dim1 = scIn2 * 0.55;

  const screenY2 = (1 - scIn2) * 102 - scIn3 * 22;
  const dim2 = scIn3 * 0.55;

  const screenY3 = (1 - scIn3) * 102;
  const screenOffOp = easeInOut(rise(u, 0.94, 0.995));

  const showcaseCopyOp = rise(u, 0.14, 0.21);
  const copy = SUITE_BEAT_COPY[activeBeat];
  const progressNorm = clamp(rise(u, 0.14, 0.95), 0, 1);

  return (
    <section
      id="top"
      ref={sectionRef}
      data-active-beat={activeBeat}
      className="relative h-[440svh] md:h-[470svh] lg:h-[493svh] bg-[#E2D4BE]"
      style={{ color: fgColor }}
    >
      <div
        ref={stageRef}
        className="sticky top-0 h-[100svh] min-h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-14 pb-3 sm:pt-24 sm:pb-6 lg:pt-[88px] lg:pb-5"
      >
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

        {/* SIGNATURE ARCORD CENTRAL BACK RIBBON (.hp-w): Scales Outward from Top Apex Stroke Core (695, 175) */}
        {bgEspressoOp < 0.98 && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 flex items-center justify-center -translate-y-12 sm:-translate-y-6 md:translate-y-0 ${
              skipCordIntro ? 'arcord-cord-skip' : 'arcord-cord-stage-in'
            }`}
          >
            <div
              className="relative w-[700px] sm:w-[920px] md:w-[min(100vw,calc(100svh*1.6))] aspect-[16/10] max-w-none shrink-0"
              style={
                cordScale > 1.001
                  ? {
                      transformOrigin: '48.26% 19.44%',
                      transform: `scale(${cordScale.toFixed(4)})`,
                    }
                  : undefined
              }
            >
              <svg
                ref={svgRef}
                viewBox="0 0 1440 900"
                preserveAspectRatio="xMidYMid meet"
                className="h-full w-full block overflow-visible"
              >
                {/* Semi-circular Left Arch -> Shoulder Elbow at (1095, 535) */}
                <path
                  d="M 405 518 C 360 445, 365 320, 445 245 C 515 180, 610 175, 695 175 C 865 175, 1005 250, 1005 420 L 1005 445 Q 1005 535 1095 535"
                  fill="none"
                  stroke="#121010"
                  strokeWidth="112"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Live 33-Vertex Pluckable Horizontal Black Tail (.hp-cord) Extending Off Right Edge */}
                <polyline
                  ref={cordTailRef}
                  points={REST_CORD_POINTS}
                  fill="none"
                  stroke="#121010"
                  strokeWidth="112"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        )}

        {/* Embedded "Sound" Control Riding Directly Inside the Vibrating Horizontal Black Cord */}
        {activeBeat === 0 && (
          <div
            ref={soundRiderRef}
            className={`hidden md:block absolute right-12 lg:right-16 top-[59.4%] -translate-y-1/2 z-30 transition-opacity duration-200 ${
              skipCordIntro ? 'arcord-cord-skip' : 'arcord-sound-cord-enter'
            }`}
            style={{ opacity: openCopyOp }}
          >
            <SoundTogglePill tone="cord" />
          </div>
        )}

        {/* Top Bar Inside Stage: "Suites" Kicker Left (Beats 1-3) + Sound Toggle */}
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

        {/* Centerpiece: Giant Sliding Beat Typography + Extruded 3D Obsidian Frame Sharing Stage Vertical Center */}
        <div className="relative z-10 mx-auto my-2 w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 flex items-center justify-center min-h-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-screen z-0 flex items-center justify-center overflow-hidden select-none"
          >
            <span
              className="arcord-display absolute top-1/2 whitespace-nowrap text-[#E2D4BE]"
              style={{
                fontSize: 'clamp(112px, 21vw, 370px)',
                lineHeight: 0.84,
                letterSpacing: '-0.055em',
                fontVariationSettings: '"wdth" 85',
                opacity: word1Op,
                transform: `translate3d(${word1X.toFixed(2)}vw, -50%, 0)`,
              }}
            >
              Cloud IDE
            </span>
            <span
              className="arcord-display absolute top-1/2 whitespace-nowrap text-[#161514]"
              style={{
                fontSize: 'clamp(112px, 21vw, 370px)',
                lineHeight: 0.84,
                letterSpacing: '-0.055em',
                fontVariationSettings: '"wdth" 85',
                opacity: word2Op,
                transform: `translate3d(${word2X.toFixed(2)}vw, -50%, 0)`,
              }}
            >
              Classroom
            </span>
            <span
              className="arcord-display absolute top-1/2 whitespace-nowrap text-[#E8855A]"
              style={{
                fontSize: 'clamp(112px, 21vw, 370px)',
                lineHeight: 0.84,
                letterSpacing: '-0.055em',
                fontVariationSettings: '"wdth" 85',
                opacity: word3Op,
                transform: `translate3d(${word3X.toFixed(2)}vw, -50%, 0)`,
              }}
            >
              Lockdown
            </span>
          </div>

          <div
            ref={bezelWrapRef}
            className="relative z-10 w-[min(212px,29vh)] sm:w-[min(340px,44vh)] lg:w-[min(420px,50vh)] xl:w-[min(450px,50vh)]"
            style={{
              transform: `translate3d(0px, ${phTranslateY.toFixed(1)}px, 0) scale(${phScale.toFixed(3)})`,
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

              {/* Vertical Sliding Screen Layers (.vt-s + .vt-dim + .vt-off) */}
              <div className="relative aspect-[16/10] w-full bg-[#0E0D0C] overflow-hidden">
                <div
                  className="absolute inset-0"
                  style={{ transform: `translate3d(0, ${screenY0.toFixed(2)}%, 0)` }}
                >
                  <video
                    ref={heroVideoRef}
                    src="/videos/finalcortex.mp4"
                    poster="/screenshots/ide-workspace.png"
                    muted
                    autoPlay
                    loop
                    playsInline
                    disablePictureInPicture
                    disableRemotePlayback
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-black"
                    style={{ opacity: dim0 }}
                    aria-hidden="true"
                  />
                </div>

                <div
                  className="absolute inset-0"
                  style={{ transform: `translate3d(0, ${screenY1.toFixed(2)}%, 0)` }}
                >
                  <img
                    src="/screenshots/ide-workspace.png"
                    alt="Cortex Cloud IDE interface with file explorer, Monaco editor, and output console"
                    className="h-full w-full object-cover object-top"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-black"
                    style={{ opacity: dim1 }}
                    aria-hidden="true"
                  />
                </div>

                <div
                  className="absolute inset-0"
                  style={{ transform: `translate3d(0, ${screenY2.toFixed(2)}%, 0)` }}
                >
                  <img
                    src="/screenshots/classroom-labs.jpg"
                    alt="Cortex Virtual Classroom with CS-322 AVL rotation assignment and solution editor"
                    className="h-full w-full object-cover object-top"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-black"
                    style={{ opacity: dim2 }}
                    aria-hidden="true"
                  />
                </div>

                <div
                  className="absolute inset-0"
                  style={{ transform: `translate3d(0, ${screenY3.toFixed(2)}%, 0)` }}
                >
                  <img
                    src="/screenshots/lockdown-kiosk.png"
                    alt="Cortex Lockdown candidate exam readiness and restricted assessment console"
                    className="h-full w-full object-cover object-top"
                  />
                </div>

                {/* Final Night Sign-off Overlay Inside Hardware Screen (.vt-off) */}
                <div
                  className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#121010] text-[#F4F2EE]"
                  style={{ opacity: screenOffOp }}
                  aria-hidden="true"
                >
                  <CortexArcMark className="h-14 w-16" />
                </div>
              </div>
            </ArcordBevelFrame>
          </div>
        </div>

        {/* Bottom Editorial Lockup (Masked Line Entrance) + Arc Progress Line (.gp) */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-3">
          <div
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-5"
            style={{
              opacity: activeBeat === 0 ? openCopyOp : showcaseCopyOp,
              transform: activeBeat === 0 ? `translate3d(0, ${openCopyLiftY.toFixed(1)}px, 0)` : undefined,
            }}
          >
            <div className="max-w-2xl space-y-1.5">
              {activeBeat > 0 && (
                <div
                  key={`beat-kicker-${activeBeat}`}
                  className="arcord-beat-ln text-[13px] font-medium"
                  style={{ color: mutedColor }}
                >
                  <span>{copy.kicker}</span>
                </div>
              )}
              {activeBeat === 0 ? (
                <ArcordSplitHeading
                  as="h1"
                  immediate
                  lines={['Write, teach,', 'and assess code.']}
                  className="arcord-display-m"
                />
              ) : (
                <div
                  key={`beat-title-${activeBeat}`}
                  className="arcord-display-m arcord-beat-ln"
                  role="heading"
                  aria-level={2}
                >
                  <span>{copy.title}</span>
                </div>
              )}
              {activeBeat === 0 ? (
                <p className="arcord-body max-w-xl arcord-hero-enter" style={{ color: mutedColor }}>
                  {copy.subtitle}
                </p>
              ) : (
                <ArcordWordReveal
                  key={`beat-sub-${activeBeat}`}
                  as="p"
                  immediate
                  text={copy.subtitle}
                  className="arcord-body max-w-xl"
                />
              )}
            </div>

            <div
              className={`flex items-center gap-5 shrink-0 ${activeBeat === 0 ? 'arcord-hero-enter-late' : ''}`}
            >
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

          {/* Signature Frame 5 Arch-Bump Bottom Progress Line (.gp / .gp-m) */}
          <div className="pt-1 space-y-2">
            <div className="relative h-6 w-full overflow-hidden" aria-hidden="true">
              <svg
                viewBox="0 0 1200 28"
                preserveAspectRatio="none"
                className="h-full w-full block overflow-visible"
              >
                <path
                  d="M 0 24 L 28 24 A 14 14 0 0 1 56 24 L 1200 24"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.22"
                  strokeWidth="1.4"
                  vectorEffect="non-scaling-stroke"
                />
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
              <div
                role="tablist"
                aria-label="Hero showcase stages"
                className="flex flex-nowrap items-center gap-0.5 sm:gap-1.5 overflow-x-auto max-w-full"
              >
                {([0, 1, 2, 3] as HeroBeat[]).map((beat) => {
                  const selected = activeBeat === beat;
                  return (
                    <button
                      key={beat}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => handleSelectBeat(beat)}
                      className={`whitespace-nowrap shrink-0 rounded-full px-2 sm:px-3 py-1 text-[10.5px] sm:text-[12px] font-medium transition-colors cursor-pointer ${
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
                {activeBeat === 0 ? 'Scroll down · Pluck cord right' : `Stage ${activeBeat} of 3`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
