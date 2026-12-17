'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import {
  ArcordBevelFrame,
  ArcordPillLink,
  ArcordSplitHeading,
  CortexArcMark,
  SoundTogglePill,
} from './ArcordPrimitives';
import { arcordAudio } from './ArcordAudioEngine';
import { useTheme } from './ThemeContext';

type HeroBeat = 0 | 1 | 2 | 3;

const HERO_S = 0.182;
const HERO_D = 0.236;
const HERO_E0 = 0.93;
const HERO_E1 = 1.0;
const HERO_MIN_SCALE = 0.9;
const HERO_TY_START = 0;
const HERO_TY_END = -4;

const GIANT_BEAT_NAMES: readonly [string, string, string] = [
  'Cortex IDE',
  'Virtual Classroom',
  'Live Classroom',
];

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
    liveHref?: string;
    liveLabel?: string;
    livePrefetch?: boolean;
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
    ctaHref: '/suites/ide',
    liveHref: '/ide',
    liveLabel: 'Open IDE',
    tabLabel: '01 · Cloud IDE',
  },
  2: {
    kicker: 'Virtual Classroom · Live Synchronized Labs',
    title: 'Classroom',
    subtitle:
      'Shared instructor code buffers, WebRTC video stage, collaborative whiteboard, project teams, and automated rubric test grading.',
    ctaLabel: 'See Classroom',
    ctaHref: '/suites/classroom',
    liveHref: '/classroom',
    liveLabel: 'Open Classroom',
    livePrefetch: false,
    tabLabel: '02 · Classroom',
  },
  3: {
    kicker: 'Live Classroom · Broadcast Studio & Whiteboard',
    title: 'Live Class',
    subtitle:
      'Synchronized Teaching & Observe code buffers, multi-page vector whiteboard, split-screen coding labs, and WebRTC lectures.',
    ctaLabel: 'Explore Live Class',
    ctaHref: '/suites/classroom#classroom-walkthrough',
    liveHref: '/classroom',
    liveLabel: 'Open Live Class',
    livePrefetch: false,
    tabLabel: '03 · Live Class',
  },
};

export const LandingHero: React.FC = () => {
  const router = useRouter();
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
  const nameRefs = useRef<[HTMLSpanElement | null, HTMLSpanElement | null, HTMLSpanElement | null]>([
    null,
    null,
    null,
  ]);
  const [nameMetrics, setNameMetrics] = useState<{ vw: number; widths: [number, number, number] }>({
    vw: 1440,
    widths: [1040, 1680, 1420],
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const measureNames = () => {
      const vw = document.documentElement.clientWidth || window.innerWidth || 1440;
      const widths: [number, number, number] = [
        nameRefs.current[0]?.offsetWidth || Math.round(vw * 0.72),
        nameRefs.current[1]?.offsetWidth || Math.round(vw * 1.15),
        nameRefs.current[2]?.offsetWidth || Math.round(vw * 0.96),
      ];
      setNameMetrics({ vw, widths });
    };
    measureNames();
    let ro: ResizeObserver | null = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(measureNames);
      nameRefs.current.forEach((el) => {
        if (el) ro?.observe(el);
      });
    }
    window.addEventListener('resize', measureNames, { passive: true });
    if (document.fonts && 'ready' in document.fonts) {
      document.fonts.ready.then(measureNames).catch(() => {});
    }
    return () => {
      window.removeEventListener('resize', measureNames);
      ro?.disconnect();
    };
  }, []);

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
      const zoomT = easeInOut(clamp(curU / HERO_S, 0, 1));
      const ptrWeight = 1 - zoomT;
      const phScale = lerp(HERO_MIN_SCALE, 1.0, zoomT);
      const tx = smoothPtrRef.current.x * 26 * ptrWeight;
      const ty = lerp(HERO_TY_START, HERO_TY_END, zoomT) + smoothPtrRef.current.y * 18 * ptrWeight;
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

  // 1. Arcord Window Timing Constants: S=0.182 (Opening Zoom), D=0.236 (Each Suite), E0..E1=0.93..1.0 (Paper Fade)
  const a = easeInOut(clamp(u / HERO_S, 0, 1));
  const inT = (i: number) =>
    i === 0 ? 1 : easeInOut(clamp((u - HERO_S - i * HERO_D) / (HERO_D * 0.3), 0, 1));
  const e = easeInOut(clamp((u - HERO_E0) / (HERO_E1 - HERO_E0), 0, 1));
  const endK = clamp(1 - e / 0.25, 0, 1);

  const bgEspressoOp = a;
  const bgGreigeOp = inT(1);
  const bgTealOp = inT(2);
  const bgPaperOp = e;

  const activeBeat: HeroBeat =
    a < 0.55 ? 0 : bgTealOp >= 0.5 ? 3 : bgGreigeOp >= 0.5 ? 2 : 1;

  // Signature Arcord Central Zoom from Apex Center (695, 175) = (48.26% 19.44%)
  const cordScale = Math.pow(15, clamp(a / 0.6, 0, 1));
  const cordOpacity = clamp((1 - a) / 0.25, 0, 1);

  // Arch top edge relative to viewport height for desktop header light inversion during opening zoom
  const archTopScreenYNorm = (175 - 56 * cordScale) / 900;
  const navLight = u < HERO_S && archTopScreenYNorm <= 0.055;
  const cordCoversScreen = cordScale >= 7.5 || a >= 0.55;

  // Opening Beat 00 copy exits smoothly upward (Arcord track(vhero): op = 1-a*1.9, y = -a*70)
  const openCopyOp = clamp(1 - a * 1.9, 0, 1);
  const openCopyLiftY = -a * 70;
  const openGone = openCopyOp <= 0.01;

  // Exact Arcord capOf(j): outgoing fades completely to 0 in first 50% BEFORE incoming enters in second 50%
  const capOp = ([0, 1, 2] as const).map((j) => {
    const vin = j === 0 ? clamp((a - 0.55) / 0.45, 0, 1) : u < HERO_S ? 0 : inT(j);
    const vout = j < 2 && u >= HERO_S ? inT(j + 1) : 0;
    return clamp(j === 0 ? vin : vin * 2 - 1, 0, 1) * clamp(1 - vout * 2, 0, 1) * endK;
  }) as [number, number, number];

  const uiChromeOp = clamp((a - 0.55) / 0.45, 0, 1) * endK;

  useEffect(() => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    if (u > HERO_S) {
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
        : bgPaperOp >= 0.5
          ? 'light'
          : bgTealOp >= 0.5
            ? 'dark'
            : bgGreigeOp >= 0.5
              ? 'stone'
              : 'dark';
    const bandColor =
      bgPaperOp >= 0.5
        ? 'rgba(255, 255, 255, 0.92)'
        : bgTealOp >= 0.5
          ? 'rgba(23, 60, 70, 0.90)'
          : bgGreigeOp >= 0.5
            ? 'rgba(203, 197, 187, 0.90)'
            : 'rgba(22, 19, 17, 0.90)';
    window.dispatchEvent(
      new CustomEvent('cortex-hero-beat-change', {
        detail: { beat: activeBeat, tone, navLight, bandColor, inOpening: u < HERO_S * 0.45 },
      })
    );
  }, [activeBeat, bgEspressoOp, bgGreigeOp, bgPaperOp, bgTealOp, cordCoversScreen, navLight, u]);

  const inEspressoZoom = (cordCoversScreen || bgEspressoOp >= 0.5) && bgGreigeOp < 0.5;
  const inTealBeat = bgTealOp >= 0.5 && bgPaperOp < 0.5;
  const isLightInkSurface =
    bgPaperOp >= 0.5 ||
    (!inEspressoZoom && ((bgGreigeOp >= 0.5 && bgTealOp < 0.5) || (!cordCoversScreen && bgEspressoOp < 0.5)));
  const fgColor = isLightInkSurface ? '#0B0B0B' : inTealBeat ? '#FBF1E4' : '#F4F2EE';
  const mutedColor = isLightInkSurface
    ? '#45413C'
    : inTealBeat
      ? 'rgba(251, 241, 228, 0.8)'
      : '#A49F98';

  const handleSelectBeat = (beat: HeroBeat) => {
    const targets: Record<HeroBeat, number> = {
      0: 0,
      1: HERO_S + HERO_D * 0.48,
      2: HERO_S + HERO_D * 1.48,
      3: HERO_S + HERO_D * 2.48,
    };
    const nextU = targets[beat];

    if (typeof window !== 'undefined' && sectionRef.current) {
      manualPinUntilRef.current = performance.now() + 750;
      targetURef.current = nextU;
      smoothURef.current = nextU;
      lastReportedURef.current = nextU;
      setU(nextU);
      const topOffset = sectionRef.current.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(0, sectionRef.current.offsetHeight - window.innerHeight);
      window.scrollTo({ top: topOffset + scrollable * nextU, behavior: 'smooth' });
    } else {
      targetURef.current = nextU;
      smoothURef.current = nextU;
      lastReportedURef.current = nextU;
      setU(nextU);
    }
  };

  // 2. Continuous Central 3D Hardware Kinematics (Exact Arcord sway + openUnTilt)
  const swayWindow = clamp((u - HERO_S) / HERO_D, 0, 3);
  const swayEnv =
    swayWindow <= 0 || swayWindow >= 3
      ? 0
      : easeInOut(clamp(swayWindow / 0.5, 0, 1)) * easeInOut(clamp((3 - swayWindow) / 0.5, 0, 1));
  const beatSwayY = -7 * Math.cos(Math.PI * swayWindow) * swayEnv;

  const rotX = lerp(5, 0, a);
  const rotY = lerp(-18, 0, a) + beatSwayY;
  const rotZ = lerp(1.5, 0, a);
  const phScale = lerp(HERO_MIN_SCALE, 1.0, a);
  const phTranslateY = lerp(HERO_TY_START, HERO_TY_END, a);

  // 3. Giant Sliding Background Display Titles (.vt-name: left: 0, width-measured x0..x1 parallax)
  const desk = nameMetrics.vw > 960;
  const nameX = ([0, 1, 2] as const).map((j) => {
    const lj = clamp((u - HERO_S - j * HERO_D) / HERO_D, -0.35, 1.25);
    const pr = (lj + 0.35) / 1.6;
    const x0 = nameMetrics.vw * (desk ? 0.42 : 0.18);
    const x1 = nameMetrics.vw * (desk ? 0.58 : 0.9) - nameMetrics.widths[j];
    return x0 + (x1 - x0) * pr;
  }) as [number, number, number];

  // 4. Real Vertical Slide Screen Carousel (.vt-s + .vt-dim) + Night End Screen (.vt-off)
  const scIn1 = easeInOut(rise(u, HERO_S * 0.44, HERO_S));
  const scIn2 = inT(1);
  const scIn3 = inT(2);

  const screenY0 = -scIn1 * 22;
  const dim0 = scIn1 * 0.55;

  const screenY1 = (1 - scIn1) * 102 - scIn2 * 22;
  const dim1 = scIn2 * 0.55;

  const screenY2 = (1 - scIn2) * 102 - scIn3 * 22;
  const dim2 = scIn3 * 0.55;

  const screenY3 = (1 - scIn3) * 102;
  const screenOffOp = easeInOut(rise(u, HERO_E0 + 0.02, HERO_E1));

  const progressNorm = clamp((u - HERO_S) / (3 * HERO_D), 0, 1);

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
        className="sticky top-0 h-[100svh] min-h-[100svh] w-full overflow-hidden flex flex-col justify-between pt-14 pb-3 sm:pt-24 sm:pb-6 lg:pt-[84px] lg:pb-4"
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
                cordScale > 1.001 || cordOpacity < 0.999
                  ? {
                      transformOrigin: '48.26% 19.44%',
                      transform: cordScale > 1.001 ? `scale(${cordScale.toFixed(4)})` : undefined,
                      opacity: cordOpacity,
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
            className="arcord-label"
            style={{
              opacity: uiChromeOp,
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

        {/* Centerpiece: Exact Arcord .vt-names (left:0, width-measured x0..x1 parallax) + 3D Obsidian Frame */}
        <div className="relative z-10 mx-auto my-1 w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 flex-1 flex items-center justify-center min-h-0">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-screen z-0 overflow-hidden select-none"
          >
            {GIANT_BEAT_NAMES.map((name, j) => {
              const colors = ['#E2D4BE', '#161514', '#E8855A'] as const;
              return (
                <span
                  key={name}
                  ref={(el) => {
                    nameRefs.current[j] = el;
                  }}
                  className="font-medium whitespace-nowrap will-change-transform block"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: desk ? '50%' : '18%',
                    fontFamily: "'Instrument Sans', 'Inter', sans-serif",
                    fontSize: desk ? 'clamp(120px, 17vw, 380px)' : 'clamp(86px, 28vw, 220px)',
                    lineHeight: 0.8,
                    letterSpacing: '-0.055em',
                    color: colors[j],
                    opacity: capOp[j],
                    transform: `translate3d(${nameX[j].toFixed(1)}px, ${desk ? '-50%' : '0'}, 0)`,
                  }}
                >
                  {name}
                </span>
              );
            })}
          </div>

          <div
            ref={bezelWrapRef}
            role={activeBeat > 0 ? 'link' : undefined}
            tabIndex={activeBeat > 0 ? 0 : undefined}
            aria-label={activeBeat > 0 ? `Open ${SUITE_BEAT_COPY[activeBeat].title} showcase page` : undefined}
            onClick={() => {
              if (activeBeat > 0) router.push(SUITE_BEAT_COPY[activeBeat].ctaHref);
            }}
            onKeyDown={(evt) => {
              if (activeBeat > 0 && (evt.key === 'Enter' || evt.key === ' ')) {
                evt.preventDefault();
                router.push(SUITE_BEAT_COPY[activeBeat].ctaHref);
              }
            }}
            className={`relative z-10 arcord-hero-bezel ${
              activeBeat > 0 ? 'cursor-pointer' : ''
            }`}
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
                          : 'cortex.dev/classroom/live'}
                  </span>
                </div>
                <span className="hidden sm:inline font-mono text-[10px] text-[#8BC79A] whitespace-nowrap shrink-0">
                  {activeBeat === 0
                    ? '16 Runtimes'
                    : activeBeat === 1
                      ? 'Monaco Cloud'
                      : activeBeat === 2
                        ? 'CS 201 Sync'
                        : 'CS-322 Live'}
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
                    src="/screenshots/classroom-labs.png"
                    alt="Cortex Virtual Classroom CS 201 Data Structures and Algorithms Project Teams workspace"
                    width={2560}
                    height={1600}
                    decoding="sync"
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
                    src="/screenshots/classroom-live-studio.png"
                    alt="Cortex Live Classroom Code Studio showing CS-322 TypeScript AVL Tree, Broadcast Code, Teaching/Observe/Split modes, and WebRTC stage"
                    width={2560}
                    height={1600}
                    decoding="sync"
                    className="h-full w-full object-cover object-top"
                  />
                </div>

                {/* Final Night Sign-off Overlay Inside Hardware Screen (.vt-off) */}
                <div
                  className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#121010] text-[#F4F2EE]"
                  style={{ opacity: screenOffOp }}
                  aria-hidden="true"
                >
                  <CortexArcMark className="h-14 w-[72px]" />
                </div>
              </div>
            </ArcordBevelFrame>
          </div>
        </div>

        {/* Bottom Editorial Lockup: Arcord vhero (Beat 0) + Stacked caps[j] Fade & 16px Drift (Beats 1-3) */}
        <div className="relative z-20 mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-3">
          <div className="relative grid">
            {/* Beat 00 Opening Lockup (Fades and drifts up -70px once arch zoom begins) */}
            <div
              aria-hidden={openGone || undefined}
              className={`col-start-1 row-start-1 flex flex-col lg:flex-row lg:items-end justify-between gap-5 will-change-transform ${
                openGone ? 'pointer-events-none invisible z-0' : 'pointer-events-auto relative z-20'
              }`}
              style={{
                opacity: openCopyOp,
                transform: openGone
                  ? 'translate3d(-300vw, -70px, 0)'
                  : `translate3d(0, ${openCopyLiftY.toFixed(1)}px, 0)`,
              }}
            >
              <div className="max-w-2xl space-y-1.5">
                <ArcordSplitHeading
                  as="h1"
                  immediate
                  lines={['Write, teach,', 'and assess code.']}
                  className="arcord-display-m"
                />
                <p className="arcord-body max-w-xl arcord-hero-enter" style={{ color: '#45413C' }}>
                  {SUITE_BEAT_COPY[0].subtitle}
                </p>
              </div>

              <div className="flex items-center gap-5 shrink-0 arcord-hero-enter-late">
                <div
                  className="hidden sm:flex items-center gap-3 pr-1 text-[13px]"
                  style={{ color: '#45413C' }}
                >
                  <div
                    className="relative h-9 w-[2px] overflow-hidden rounded-full bg-[#0B0B0B]/20"
                    aria-hidden="true"
                  >
                    <span className="arcord-scroll-line absolute inset-0 rounded-full bg-[#0B0B0B]" />
                  </div>
                  <span>Scroll</span>
                </div>

                <ArcordPillLink
                  href={SUITE_BEAT_COPY[0].ctaHref}
                  prefetch={SUITE_BEAT_COPY[0].ctaPrefetch}
                  variant="ink"
                >
                  {SUITE_BEAT_COPY[0].ctaLabel}
                </ArcordPillLink>
              </div>
            </div>

            {/* Beats 01-03 Suite Captions: Zero Overlap Fade + 16px Vertical Drift Matching .vt-cap */}
            {([1, 2, 3] as const).map((b, idx) => {
              const v = capOp[idx];
              const beatCopy = SUITE_BEAT_COPY[b];
              const hidden = v <= 0.005;
              const isInteractable = !hidden && (activeBeat === b || v >= 0.25);
              const beatLightInk = b === 2;
              const beatFg = b === 2 ? '#161514' : b === 3 ? '#FBF1E4' : '#F4F2EE';
              const beatMuted =
                b === 2
                  ? 'rgba(22, 21, 20, 0.72)'
                  : b === 3
                    ? 'rgba(251, 241, 228, 0.78)'
                    : 'rgba(244, 242, 238, 0.72)';

              return (
                <div
                  key={b}
                  aria-hidden={hidden || undefined}
                  className={`col-start-1 row-start-1 flex flex-col lg:flex-row lg:items-end justify-between gap-5 will-change-transform ${
                    isInteractable ? 'pointer-events-auto relative z-20' : 'pointer-events-none z-0'
                  } ${hidden ? 'invisible' : ''}`}
                  style={{
                    color: beatFg,
                    opacity: v,
                    transform: hidden
                      ? 'translate3d(-300vw, 16px, 0)'
                      : `translate3d(0, ${((1 - v) * 16).toFixed(1)}px, 0)`,
                  }}
                >
                  <div className="max-w-2xl space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium" style={{ color: beatMuted }}>
                      <span>{beatCopy.kicker}</span>
                      {beatCopy.liveHref && beatCopy.liveLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <Link
                            href={beatCopy.liveHref}
                            prefetch={beatCopy.livePrefetch}
                            tabIndex={hidden ? -1 : undefined}
                            style={{ color: beatFg }}
                            className="arcord-u inline-flex items-center gap-1"
                          >
                            <span>{beatCopy.liveLabel}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </>
                      )}
                    </div>
                    <h2 className="arcord-display-m">{beatCopy.title}</h2>
                    <p className="arcord-body max-w-xl" style={{ color: beatMuted }}>
                      {beatCopy.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-5 shrink-0">
                    <ArcordPillLink
                      href={beatCopy.ctaHref}
                      prefetch={beatCopy.ctaPrefetch}
                      tabIndex={hidden ? -1 : undefined}
                      variant={beatLightInk ? 'dark-outline' : 'light-outline'}
                    >
                      {beatCopy.ctaLabel}
                    </ArcordPillLink>
                  </div>
                </div>
              );
            })}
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
