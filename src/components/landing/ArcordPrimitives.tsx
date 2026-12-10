'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { useTheme } from './ThemeContext';

/* Original Cortex architectural arc-and-bracket monogram */
export const CortexArcMark: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 36 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M4 22C4 11.5066 10.7157 4 19 4C27.2843 4 32 10.2 32 18.5"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <circle cx="19" cy="18" r="2.8" fill="currentColor" />
  </svg>
);

export const SoundTogglePill: React.FC<{
  tone?: 'light' | 'dark' | 'stone';
  className?: string;
}> = ({ tone = 'light', className = '' }) => {
  const { soundEnabled, toggleSound } = useTheme();

  const toneStyle =
    tone === 'dark'
      ? 'border-[rgba(244,242,238,0.22)] bg-[#1C1916]/80 text-[#F4F2EE] hover:bg-[#1C1916]'
      : tone === 'stone'
        ? 'border-[#D9D6D0] bg-white/75 text-[#0B0B0B] hover:bg-white'
        : 'border-[#0B0B0B]/15 bg-white/60 text-[#0B0B0B] hover:bg-white';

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
    </button>
  );
};

interface ArcordPillLinkProps {
  href: string;
  children: React.ReactNode;
  variant?: 'ink' | 'inverted' | 'light-outline' | 'dark-outline';
  prefetch?: boolean;
  className?: string;
  onClick?: () => void;
}

export const ArcordPillLink: React.FC<ArcordPillLinkProps> = ({
  href,
  children,
  variant = 'ink',
  prefetch,
  className = '',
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
    <button
      {...props}
      className={`arcord-pill ${variantClass} ${className}`}
    >
      <span>{children}</span>
      {showArrow && <ArrowRight className="arcord-arrow h-4 w-4 shrink-0" aria-hidden="true" />}
    </button>
  );
};

/* Interactive elastic SVG guitar/chord string divider (plucks when crossed by cursor) */
export const ArcordStringRule: React.FC<{
  noteIndex?: number;
  tone?: 'light' | 'stone' | 'dark';
  className?: string;
}> = ({ noteIndex = 0, tone = 'light', className = '' }) => {
  const { playChordNote } = useTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({
    deflectX: 500,
    amp: 0,
    vel: 0,
    active: false,
    lastPlayMs: 0,
  });

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const strokeColor =
    tone === 'dark'
      ? 'rgba(244, 242, 238, 0.22)'
      : tone === 'stone'
        ? '#D9D6D0'
        : '#D9D5CF';

  const tick = () => {
    const s = stateRef.current;
    // Damped spring oscillator
    const force = -0.22 * s.amp;
    s.vel = (s.vel + force) * 0.86;
    s.amp += s.vel;

    if (pathRef.current) {
      const clampedX = Math.max(80, Math.min(920, s.deflectX));
      const cy = 12 + s.amp;
      pathRef.current.setAttribute('d', `M 0 12 Q ${clampedX.toFixed(1)} ${cy.toFixed(2)} 1000 12`);
    }

    if (Math.abs(s.amp) > 0.08 || Math.abs(s.vel) > 0.08) {
      rafRef.current = requestAnimationFrame(tick);
    } else {
      s.amp = 0;
      s.vel = 0;
      if (pathRef.current) {
        pathRef.current.setAttribute('d', 'M 0 12 Q 500 12 1000 12');
      }
      rafRef.current = null;
    }
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    const relX = ((e.clientX - rect.left) / rect.width) * 1000;
    const fromTop = e.clientY - rect.top < rect.height / 2;
    const s = stateRef.current;
    s.deflectX = relX;
    s.vel = fromTop ? 5.5 : -5.5;
    s.active = true;

    const now = performance.now();
    if (now - s.lastPlayMs > 160) {
      s.lastPlayMs = now;
      playChordNote(noteIndex);
    }

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    stateRef.current.deflectX = ((e.clientX - rect.left) / rect.width) * 1000;
  };

  return (
    <div
      ref={containerRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      className={`relative h-6 w-full select-none overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1000 24"
        preserveAspectRatio="none"
        className="h-full w-full block overflow-visible"
      >
        <path
          ref={pathRef}
          d="M 0 12 Q 500 12 1000 12"
          fill="none"
          stroke={strokeColor}
          strokeWidth="1.25"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
};

/* Editorial Scroll-Fill Manifesto Statement (words illuminate from #8A857F -> #0B0B0B on scroll) */
export const ScrollFillStatement: React.FC<{
  words: string[];
  accentPhrase: string;
}> = ({ words, accentPhrase }) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [fillProgress, setFillProgress] = useState(0.35);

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
      // Reveal from top=85% down to top=28% of viewport
      const start = vh * 0.86;
      const end = vh * 0.24;
      const raw = (start - rect.top) / Math.max(1, start - end);
      setFillProgress(Math.max(0.08, Math.min(1, raw)));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(update);
      }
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
  const activeCount = Math.round(fillProgress * totalTokens);

  return (
    <section
      ref={sectionRef}
      className="bg-white text-[#0B0B0B] py-20 sm:py-28 lg:py-36"
      aria-label="Platform statement"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 pt-2">
            <span className="arcord-label text-[#6F6A64]">In short</span>
          </div>
          <div className="lg:col-span-9 min-w-0">
            <h2 className="arcord-display-l text-left">
              {words.map((word, idx) => {
                const isLit = idx < activeCount;
                return (
                  <span
                    key={`${word}-${idx}`}
                    className="transition-colors duration-300"
                    style={{ color: isLit ? '#0B0B0B' : '#8A857F' }}
                  >
                    {word}{' '}
                  </span>
                );
              })}
              <span className="relative inline-block whitespace-nowrap">
                <span
                  className="transition-colors duration-300"
                  style={{ color: fillProgress > 0.86 ? '#0B0B0B' : '#8A857F' }}
                >
                  {accentPhrase}
                </span>
                <svg
                  viewBox="0 0 260 18"
                  preserveAspectRatio="none"
                  className="absolute -bottom-2 left-0 w-full h-3.5 pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M 2 10 Q 130 2 258 10"
                    fill="none"
                    stroke="#0B0B0B"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    style={{
                      strokeDasharray: 270,
                      strokeDashoffset: fillProgress > 0.82 ? 0 : 270,
                      transition: 'stroke-dashoffset 0.75s cubic-bezier(0.2, 0.7, 0.2, 1)',
                    }}
                  />
                </svg>
              </span>
            </h2>
          </div>
        </div>
      </div>
    </section>
  );
};
