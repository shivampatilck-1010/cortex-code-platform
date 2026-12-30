'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { arcordAudio } from './ArcordAudioEngine';
import { useTheme } from './ThemeContext';

/* Original Cortex C1 + </> monoline sketch monogram (fits surface currentColor, supports stroke-dashoffset reveal) */
export const CortexArcMark: React.FC<{
  className?: string;
  strokeDashoffset?: number;
}> = ({ className = 'h-7 w-9', strokeDashoffset }) => {
  const animated = strokeDashoffset !== undefined;
  const hiddenDash = animated && strokeDashoffset > 0.5 ? 1.08 : (strokeDashoffset ?? 0);
  const drawStyle: React.CSSProperties | undefined = animated
    ? {
        strokeDasharray: '1 2',
        strokeDashoffset: hiddenDash,
        transition:
          strokeDashoffset > 0.5
            ? 'none'
            : 'stroke-dashoffset 0.9s cubic-bezier(0.65, 0, 0.2, 1)',
      }
    : undefined;
  const innerStyle: React.CSSProperties | undefined = animated
    ? {
        strokeDasharray: '1 2',
        strokeDashoffset: hiddenDash,
        opacity: strokeDashoffset > 0.5 ? 0 : 1,
        transition:
          strokeDashoffset > 0.5
            ? 'none'
            : 'stroke-dashoffset 0.65s cubic-bezier(0.65, 0, 0.2, 1) 0.25s, opacity 0.35s ease 0.25s',
      }
    : undefined;

  return (
    <svg
      viewBox="0 0 44 34"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M24.2 7.2C21.4 4.8 18.2 4.0 14.5 4.0C8.2 4.0 4.4 9.5 4.4 17.0C4.4 24.5 8.2 30.0 14.5 30.0C18.2 30.0 21.4 29.0 24.2 26.8"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={!animated ? 'arcord-logo-arc' : undefined}
        style={drawStyle}
      />
      <path
        d="M28.6 11.6L37.2 4.6V29.4"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={!animated ? 'arcord-logo-arc' : undefined}
        style={drawStyle}
      />
      <path
        d="M14.2 14.1L11.2 17.0L14.2 19.9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={!animated ? 'arcord-logo-arc' : undefined}
        style={innerStyle}
      />
      <path
        d="M19.1 13.0L16.9 21.0"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={!animated ? 'arcord-logo-arc' : undefined}
        style={innerStyle}
      />
      <path
        d="M21.8 14.1L24.8 17.0L21.8 19.9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        className={!animated ? 'arcord-logo-arc' : undefined}
        style={innerStyle}
      />
    </svg>
  );
};

export const SoundTogglePill: React.FC<{
  tone?: 'light' | 'dark' | 'stone' | 'cord';
  className?: string;
}> = ({ tone = 'light', className = '' }) => {
  const { soundEnabled, toggleSound } = useTheme();

  const toneStyle =
    tone === 'cord'
      ? 'border-transparent bg-transparent text-[#F4F2EE] hover:bg-white/10 !px-3 !py-1.5 text-[15px]'
      : tone === 'dark'
        ? 'border-[rgba(244,242,238,0.22)] bg-[#1C1916]/85 text-[#F4F2EE] hover:bg-[#1C1916]'
        : tone === 'stone'
          ? 'border-[#D9D6D0] bg-white/80 text-[#0B0B0B] hover:bg-white'
          : 'border-[#0B0B0B]/15 bg-white/75 text-[#0B0B0B] hover:bg-white';

  return (
    <button
      type="button"
      onClick={toggleSound}
      aria-pressed={soundEnabled}
      aria-label={soundEnabled ? 'Mute acoustic string feedback' : 'Enable acoustic string feedback'}
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium backdrop-blur-sm transition-colors cursor-pointer ${toneStyle} ${className}`}
    >
      {soundEnabled ? (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <VolumeX className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
      )}
      <span>{soundEnabled ? 'Sound on' : 'Sound'}</span>
      {soundEnabled && (
        <span className="inline-flex items-end gap-0.5 h-2.5" aria-hidden="true">
          <span className="w-0.5 h-2.5 bg-current rounded-full animate-pulse" />
          <span className="w-0.5 h-1.5 bg-current rounded-full" />
          <span className="w-0.5 h-2 bg-current rounded-full animate-pulse" />
        </span>
      )}
    </button>
  );
};

interface ArcordPillLinkProps {
  href: string;
  children: React.ReactNode;
  variant?: 'ink' | 'inverted' | 'light-outline' | 'dark-outline';
  prefetch?: boolean;
  className?: string;
  tabIndex?: number;
  onClick?: () => void;
}

export const ArcordPillLink: React.FC<ArcordPillLinkProps> = ({
  href,
  children,
  variant = 'ink',
  prefetch,
  className = '',
  tabIndex,
  onClick,
}) => {
  const variantClass =
    variant === 'inverted'
      ? 'arcord-pill-inverted'
      : variant === 'light-outline'
        ? 'arcord-pill-light-outline'
        : variant === 'dark-outline'
          ? 'arcord-pill-dark-outline'
          : '';

  return (
    <Link
      href={href}
      prefetch={prefetch}
      tabIndex={tabIndex}
      onClick={onClick}
      className={`arcord-pill ${variantClass} ${className}`}
    >
      <span>{children}</span>
      <ArrowRight className="arcord-arrow h-4 w-4 shrink-0" aria-hidden="true" />
    </Link>
  );
};

interface ArcordPillButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'ink' | 'inverted' | 'light-outline' | 'dark-outline';
  showArrow?: boolean;
}

export const ArcordPillButton: React.FC<ArcordPillButtonProps> = ({
  variant = 'ink',
  showArrow = true,
  children,
  className = '',
  ...props
}) => {
  const variantClass =
    variant === 'inverted'
      ? 'arcord-pill-inverted'
      : variant === 'light-outline'
        ? 'arcord-pill-light-outline'
        : variant === 'dark-outline'
          ? 'arcord-pill-dark-outline'
          : '';

  return (
    <button {...props} className={`arcord-pill ${variantClass} ${className}`}>
      <span>{children}</span>
      {showArrow && <ArrowRight className="arcord-arrow h-4 w-4 shrink-0" aria-hidden="true" />}
    </button>
  );
};

/* Masked Line-by-Line Rising Typography (Arcord [data-split] .ln > span) */
export const ArcordSplitHeading: React.FC<{
  lines: string[];
  as?: 'h1' | 'h2' | 'h3' | 'div';
  className?: string;
  baseDelayMs?: number;
  immediate?: boolean;
}> = ({ lines, as: Tag = 'h2', className = '', baseDelayMs = 0, immediate = false }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(immediate);

  useEffect(() => {
    if (immediate) return;
    const el = ref.current;
    if (!el || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setReady(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.98) {
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setReady(true);
          io.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '0px 0px -1% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [immediate]);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLHeadingElement>}
      className={`${immediate ? '' : ready ? 'arcord-ln-ready' : ''} ${className}`}
      style={{ '--ac-delay': `${baseDelayMs}ms` } as React.CSSProperties}
    >
      {lines.map((line, idx) => (
        <span
          key={`${line}-${idx}`}
          className={immediate ? 'arcord-hero-ln block' : 'arcord-ln'}
        >
          <span style={{ '--ac-line': idx } as React.CSSProperties}>
            {line}
            {idx < lines.length - 1 ? ' ' : ''}
          </span>
        </span>
      ))}
    </Tag>
  );
};

/* Masked Word-by-Word Rising Typography (Arcord .wr .w > span) */
export const ArcordWordReveal: React.FC<{
  text: string;
  as?: 'p' | 'div' | 'span' | 'h3';
  className?: string;
  baseDelayMs?: number;
  immediate?: boolean;
}> = ({ text, as: Tag = 'p', className = '', baseDelayMs = 0, immediate = false }) => {
  const ref = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(immediate);

  useEffect(() => {
    if (immediate) {
      setReady(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setReady(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.98) {
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setReady(true);
          io.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '0px 0px -1% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [immediate]);

  const words = text.split(' ').filter(Boolean);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLParagraphElement>}
      className={`${immediate ? '' : ready ? 'arcord-wr-ready' : ''} ${className}`}
      style={{ '--ac-delay': `${baseDelayMs}ms` } as React.CSSProperties}
    >
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <span className={immediate ? 'arcord-w arcord-w-immediate' : 'arcord-w'}>
            <span style={{ '--ac-word': Math.min(idx, 14) } as React.CSSProperties}>{word}</span>
          </span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </Tag>
  );
};

/* Scroll-Triggered Stagger Wrapper (.rv) */
export const ArcordRevealBlock: React.FC<{
  delayMs?: number;
  className?: string;
  children: React.ReactNode;
}> = ({ delayMs = 0, className = '', children }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setVisible(true);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.98) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.02, rootMargin: '0px 0px -1% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`arcord-rv ${visible ? 'is-visible' : ''} ${className}`}
      style={{ '--ac-delay': `${delayMs}ms` } as React.CSSProperties}
    >
      {children}
    </div>
  );
};

/* Interactive 33-point SVG Standing-Wave Guitar String + Scroll Wipe-In (exact Arcord SBEND=14px / SH=3) */
const STRING_POINTS = 33;
const SBEND = 14;
const MID_Y = 20;

export const ArcordStringRule: React.FC<{
  baseFreq?: number;
  noteIndex?: number;
  isChordStrum?: boolean;
  tone?: 'light' | 'stone' | 'dark';
  animateWipe?: boolean;
  className?: string;
}> = ({
  baseFreq,
  noteIndex = 0,
  isChordStrum = false,
  tone = 'light',
  animateWipe = false,
  className = '',
}) => {
  const { soundEnabled, playChordNote, playChordStrum } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const polylineRef = useRef<SVGPolylineElement>(null);
  const rafRef = useRef<number | null>(null);
  const [wipedIn, setWipedIn] = useState(!animateWipe);
  const soundEnabledRef = useRef(soundEnabled);
  const playChordNoteRef = useRef(playChordNote);
  const playChordStrumRef = useRef(playChordStrum);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    playChordNoteRef.current = playChordNote;
    playChordStrumRef.current = playChordStrum;
  }, [soundEnabled, playChordNote, playChordStrum]);

  const stateRef = useRef({
    pluckX: 0.5,
    bend: 0,
    amp: 0,
    vel: 0,
    lastRelY: null as number | null,
    lastTime: 0,
    lastAudioMs: 0,
  });

  const restPoints = Array.from({ length: STRING_POINTS }, (_, i) => {
    const x = ((i / (STRING_POINTS - 1)) * 1000).toFixed(1);
    return `${x} ${MID_Y}`;
  }).join(' ');

  const strokeRest = isChordStrum
    ? '#0B0B0B'
    : tone === 'dark'
      ? 'rgba(244, 242, 238, 0.28)'
      : tone === 'stone'
        ? 'rgba(11, 11, 11, 0.85)'
        : 'rgba(11, 11, 11, 0.34)';
  const strokeActive = tone === 'dark' ? '#F4F2EE' : '#0B0B0B';

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') {
      setWipedIn(true);
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rippled = false;

    const renderPolyline = () => {
      const poly = polylineRef.current;
      if (!poly) return;
      const s = stateRef.current;
      const pts: string[] = [];

      for (let i = 0; i < STRING_POINTS; i++) {
        const t = i / (STRING_POINTS - 1);
        const x = t * 1000;
        let dy = 0;
        if (s.bend !== 0) {
          const env =
            t <= s.pluckX
              ? t / Math.max(0.05, s.pluckX)
              : (1 - t) / Math.max(0.05, 1 - s.pluckX);
          dy += s.bend * env;
        }
        if (Math.abs(s.amp) > 0.01) {
          const wave =
            Math.sin(Math.PI * t) +
            0.35 * Math.sin(2 * Math.PI * t) * (s.pluckX - 0.5) * 2 +
            0.15 * Math.sin(3 * Math.PI * t);
          dy += s.amp * wave;
        }
        pts.push(`${x.toFixed(1)} ${(MID_Y + dy).toFixed(2)}`);
      }
      poly.setAttribute('points', pts.join(' '));
    };

    const stepPhysics = () => {
      const s = stateRef.current;
      const k = -0.26 * s.amp;
      s.vel = (s.vel + k) * 0.905;
      s.amp += s.vel;
      renderPolyline();

      if (Math.abs(s.amp) > 0.06 || Math.abs(s.vel) > 0.06 || Math.abs(s.bend) > 0.05) {
        rafRef.current = requestAnimationFrame(stepPhysics);
      } else {
        s.amp = 0;
        s.vel = 0;
        s.bend = 0;
        if (polylineRef.current) {
          polylineRef.current.setAttribute('points', restPoints);
          polylineRef.current.setAttribute('stroke', strokeRest);
        }
        rafRef.current = null;
      }
    };

    const triggerEntranceRipple = () => {
      if (rippled || reduced || isChordStrum) return;
      rippled = true;
      const s = stateRef.current;
      if (Math.abs(s.amp) > 0.1 || Math.abs(s.vel) > 0.1) return;
      s.pluckX = 0.34 + ((noteIndex % 3) * 0.16);
      s.amp = (noteIndex % 2 === 0 ? 1 : -1) * 7.2;
      s.vel = (noteIndex % 2 === 0 ? -1 : 1) * 1.4;
      if (rafRef.current === null) rafRef.current = requestAnimationFrame(stepPhysics);
    };

    const targetEl = el.parentElement ?? el;
    const rectInit = targetEl.getBoundingClientRect();
    if (rectInit.top <= window.innerHeight * 1.1 && rectInit.bottom >= -40) {
      setWipedIn(true);
      triggerEntranceRipple();
    }

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            setWipedIn(true);
            triggerEntranceRipple();
            io?.disconnect();
          }
        },
        { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
      );
      io.observe(targetEl);
    } else {
      setWipedIn(true);
    }

    const triggerSound = (relX: number, speedNorm: number) => {
      if (!soundEnabledRef.current) return;
      const now = performance.now();
      if (now - stateRef.current.lastAudioMs < 130) return;
      stateRef.current.lastAudioMs = now;

      const rect = containerRef.current?.getBoundingClientRect();
      const pan = rect
        ? Math.max(
            -0.75,
            Math.min(0.75, (((rect.left + relX * rect.width) / (window.innerWidth || 1440)) * 2 - 1) * 0.75)
          )
        : 0;

      if (isChordStrum) {
        playChordStrumRef.current(1, Math.max(0.35, speedNorm), 1);
      } else if (baseFreq) {
        const snapped = arcordAudio.snapToScale(baseFreq, relX);
        arcordAudio.playPluck(snapped, Math.max(0.25, speedNorm), 0, pan, relX);
      } else {
        playChordNoteRef.current(noteIndex, Math.max(0.25, speedNorm), relX, pan);
      }
    };

    const handleMoveCoord = (clientX: number, clientY: number, timeStamp: number) => {
      if (reduced) return;
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.bottom < -40 || rect.top > window.innerHeight + 40) return;

      const midY = rect.top + rect.height / 2;
      const relY = clientY - midY;
      const inX = clientX >= rect.left && clientX <= rect.right;
      const s = stateRef.current;
      const now = timeStamp || performance.now();

      if (!inX) {
        if (Math.abs(s.bend) > 1.5) {
          const vNorm = Math.max(0.25, Math.min(1, Math.abs(s.bend) / SBEND));
          s.vel = -s.bend * 0.48;
          triggerSound(s.pluckX, vNorm);
          if (rafRef.current === null) rafRef.current = requestAnimationFrame(stepPhysics);
        }
        s.bend = 0;
        s.lastRelY = null;
        return;
      }

      const relX = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
      const dt = Math.max(1, now - s.lastTime);
      const dy = s.lastRelY === null ? 0 : relY - s.lastRelY;
      const speedPxPerMs = Math.abs(dy) / dt;
      const crossedCenter =
        s.lastRelY !== null && ((s.lastRelY < 0 && relY >= 0) || (s.lastRelY > 0 && relY <= 0));

      s.pluckX = relX;
      s.lastRelY = relY;
      s.lastTime = now;

      if (crossedCenter) {
        if (polylineRef.current) {
          polylineRef.current.setAttribute('stroke', strokeActive);
        }
        const vNorm = Math.max(0.28, Math.min(1, speedPxPerMs / 1.6));
        s.vel = (dy >= 0 ? 1 : -1) * Math.max(5.5, vNorm * 13.5);
        s.bend = 0;
        triggerSound(relX, vNorm);
        if (rafRef.current === null) rafRef.current = requestAnimationFrame(stepPhysics);
      } else if (Math.abs(relY) <= 24) {
        if (polylineRef.current) {
          polylineRef.current.setAttribute('stroke', strokeActive);
        }
        s.bend = Math.max(-SBEND, Math.min(SBEND, relY * 0.72));
        if (rafRef.current === null) rafRef.current = requestAnimationFrame(stepPhysics);
      } else if (Math.abs(s.bend) > 1.5) {
        const vNorm = Math.max(0.25, Math.min(1, Math.abs(s.bend) / SBEND));
        s.vel = -s.bend * 0.48;
        s.bend = 0;
        triggerSound(relX, vNorm);
        if (rafRef.current === null) rafRef.current = requestAnimationFrame(stepPhysics);
      }
    };

    const onPointerMove = (e: PointerEvent) => handleMoveCoord(e.clientX, e.clientY, e.timeStamp);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) handleMoveCoord(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp);
    };

    const onPointerLeaveDoc = () => {
      const s = stateRef.current;
      s.bend = 0;
      s.lastRelY = null;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeaveDoc);
    return () => {
      io?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('mouseleave', onPointerLeaveDoc);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [baseFreq, isChordStrum, noteIndex, restPoints, strokeActive, strokeRest]);

  return (
    <div
      ref={containerRef}
      className={`pointer-events-none relative z-10 h-10 -my-5 w-full select-none overflow-visible transition-transform duration-700 origin-left ${className}`}
      style={{
        transform: wipedIn ? 'scaleX(1)' : 'scaleX(0)',
        transitionTimingFunction: 'cubic-bezier(0.65, 0, 0.2, 1)',
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1000 40"
        preserveAspectRatio="none"
        className="h-full w-full block overflow-visible"
      >
        <polyline
          ref={polylineRef}
          points={restPoints}
          fill="none"
          stroke={strokeRest}
          strokeWidth={isChordStrum ? 2.4 : 1.45}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
};

/* Extruded 3D Obsidian Hardware Frame with Bronze Rim Edge Highlights */
export const ArcordBevelFrame: React.FC<{
  rotX: number;
  rotY: number;
  rotZ: number;
  rimScale?: number;
  className?: string;
  children: React.ReactNode;
}> = ({ rotX, rotY, rotZ, rimScale = 1, className = '', children }) => {
  const rimHighlight = Math.min(0.45, Math.max(0.14, (Math.abs(rotY) + Math.abs(rotX)) * 0.015 * rimScale));

  return (
    <div className={`arcord-stage-perspective ${className}`}>
      <div
        className="arcord-rot-frame"
        style={{
          transform: `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`,
        }}
      >
        <div className="arcord-ph-plates" aria-hidden="true">
          <i style={{ '--k': 1 } as React.CSSProperties} />
          <i style={{ '--k': 2 } as React.CSSProperties} />
        </div>

        <div className="arcord-ph-rim" aria-hidden="true">
          <i className="base" style={{ opacity: rimHighlight }} />
        </div>

        <div className="arcord-screen-glare relative overflow-hidden rounded-[22px] border border-[rgba(255,197,140,0.22)] bg-[#101010] text-[#F4F2EE] shadow-[0_38px_90px_-20px_rgba(11,11,11,0.58)]">
          {children}
        </div>
      </div>
    </div>
  );
};

/* Editorial Scroll-Fill Manifesto Statement + Strummable Chord Underline */
export const ScrollFillStatement: React.FC<{
  words: string[];
  accentPhrase: string;
}> = ({ words, accentPhrase }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [fillProgress, setFillProgress] = useState(0.25);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFillProgress(1);
      return;
    }

    let rafId: number | null = null;

    const update = () => {
      rafId = null;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const raw = (vh * 0.86 - rect.top) / Math.max(1, rect.height + vh * 0.3);
      setFillProgress(Math.max(0.0, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  const totalTokens = words.length + 1;
  const activeCount = Math.round(fillProgress * totalTokens * 1.12);
  const accentReady = activeCount >= totalTokens;

  return (
    <section
      ref={sectionRef}
      className="py-20 sm:py-28 lg:py-36 text-[#0B0B0B]"
      aria-label="Platform statement"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 pt-2 space-y-2">
            <span className="arcord-label text-[#6F6A64] block">In short</span>
            <span className="hidden lg:block text-[12px] text-[#8E8983]">
              Scroll to illuminate · Pluck chord line
            </span>
          </div>
          <div className="lg:col-span-9 min-w-0">
            <h2 className="arcord-display-l text-left">
              {words.map((word, idx) => {
                const isLit = idx < activeCount;
                return (
                  <span
                    key={`${word}-${idx}`}
                    className="transition-colors duration-200"
                    style={{ color: isLit ? '#0B0B0B' : '#8A857F' }}
                  >
                    {word}{' '}
                  </span>
                );
              })}
              <span className="relative inline-block whitespace-nowrap align-baseline pb-2">
                <span
                  className="transition-colors duration-200"
                  style={{ color: accentReady ? '#0B0B0B' : '#8A857F' }}
                >
                  {accentPhrase}
                </span>
                <span
                  className="block absolute left-0 right-0 -bottom-2 origin-left transition-transform duration-700"
                  style={{
                    transform: `scaleX(${accentReady ? 1 : 0})`,
                    transitionTimingFunction: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
                  }}
                >
                  <ArcordStringRule isChordStrum tone="light" className="!h-6 !-my-3" />
                </span>
              </span>
            </h2>
          </div>
        </div>
      </div>
    </section>
  );
};
