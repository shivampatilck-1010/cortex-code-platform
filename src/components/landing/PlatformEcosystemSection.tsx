'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ArcordRevealBlock, ArcordStringRule, SoundTogglePill } from './ArcordPrimitives';

interface EcosystemRow {
  id: string;
  name: string;
  category: string;
  href: string;
  prefetch?: boolean;
  screenshot: string;
  screenshotAlt: string;
  metric: string;
  freq: number;
}

const ECOSYSTEM_ROWS: EcosystemRow[] = [
  {
    id: 'challenges',
    name: 'Practice & DSA Arena',
    category: 'Algorithm Drills · Automated Judge',
    href: '/challenges',
    screenshot: '/screenshots/challenges-arena.png',
    screenshotAlt: 'Cortex coding challenges list with Two Sum and difficulty filters',
    metric: '16 Languages · Instant Verdict',
    freq: 329.63,
  },
  {
    id: 'learn',
    name: 'Structured CS Courses',
    category: 'Video Curriculum · Inline Compilers',
    href: '/learn',
    screenshot: '/screenshots/learn-courses.png',
    screenshotAlt: 'CortexLearn structured Python DSA, ML, and systems course tracks',
    metric: 'Interactive Tracks',
    freq: 261.63,
  },
  {
    id: 'classroom-rooms',
    name: 'Classroom Suite Deep-Dive',
    category: 'Shared Code · Project Teams · WebRTC Stage',
    href: '/suites/classroom',
    screenshot: '/screenshots/classroom-labs.jpg',
    screenshotAlt: 'Cortex Classroom CS 201 Project Teams and coursework workspace',
    metric: 'Explore Features & Labs',
    freq: 220.0,
  },
  {
    id: 'walkthrough',
    name: 'Full IDE Sandbox',
    category: 'Monaco Editor · Debugger · Shell',
    href: '/ide',
    screenshot: '/screenshots/ide-workspace.png',
    screenshotAlt: 'Cortex Cloud IDE with explorer, Python code editor, and stdout console',
    metric: 'Zero Setup Required',
    freq: 164.81,
  },
];

export const PlatformEcosystemSection: React.FC = () => {
  const [hoveredRow, setHoveredRow] = useState<EcosystemRow | null>(null);
  const targetPosRef = useRef({ x: -500, y: -500 });
  const smoothPosRef = useRef({ x: -500, y: -500 });
  const previewCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const tick = () => {
      smoothPosRef.current.x += (targetPosRef.current.x - smoothPosRef.current.x) * 0.22;
      smoothPosRef.current.y += (targetPosRef.current.y - smoothPosRef.current.y) * 0.22;

      if (previewCardRef.current) {
        const clampedX = Math.max(
          16,
          Math.min(smoothPosRef.current.x + 26, window.innerWidth - 360)
        );
        const clampedY = Math.max(96, smoothPosRef.current.y - 105);
        previewCardRef.current.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
      }

      if (
        Math.abs(targetPosRef.current.x - smoothPosRef.current.x) > 0.3 ||
        Math.abs(targetPosRef.current.y - smoothPosRef.current.y) > 0.3
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const onMove = (e: PointerEvent) => {
      targetPosRef.current.x = e.clientX;
      targetPosRef.current.y = e.clientY;
      if (smoothPosRef.current.x < -100) {
        smoothPosRef.current = { x: e.clientX, y: e.clientY };
      }
      if (rafId === null) rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      id="altri"
      className="relative pt-20 sm:pt-28 pb-12 text-[#0B0B0B]"
      onPointerLeave={() => setHoveredRow(null)}
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <ArcordRevealBlock className="mb-8 flex items-center justify-between gap-4">
          <span className="arcord-label text-[#6F6A64]">Platform surfaces &amp; banners</span>
          <SoundTogglePill tone="light" />
        </ArcordRevealBlock>

        <div>
          <ArcordStringRule noteIndex={0} baseFreq={392.0} tone="light" />
          {ECOSYSTEM_ROWS.map((row, idx) => (
            <React.Fragment key={row.id}>
              <ArcordRevealBlock delayMs={idx * 65}>
                <Link
                  href={row.href}
                  prefetch={row.prefetch}
                  onMouseEnter={() => setHoveredRow(row)}
                  onFocus={() => setHoveredRow(row)}
                  onBlur={() => setHoveredRow(null)}
                  className="group grid grid-cols-1 md:grid-cols-12 items-baseline gap-2 md:gap-6 py-6 sm:py-7 transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B0B0B]"
                >
                  <div className="md:col-span-5 flex items-baseline justify-between gap-4">
                    <span className="text-[20px] sm:text-[22px] font-medium tracking-[-0.025em] text-[#0B0B0B] transition-transform duration-300 group-hover:translate-x-2">
                      {row.name}
                    </span>
                  </div>
                  <div className="md:col-span-5 text-[17px] text-[#45413C]">{row.category}</div>
                  <div className="md:col-span-2 flex items-center md:justify-end gap-2 text-[14.5px] font-medium text-[#6F6A64] group-hover:text-[#0B0B0B] transition-colors">
                    <span>{row.metric}</span>
                    <ArrowUpRight
                      className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </ArcordRevealBlock>
              <ArcordStringRule noteIndex={idx + 1} baseFreq={row.freq} tone="light" />
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Desktop Pointer-Following Floating Real Screenshot Banner (Arcord .ot-pv) */}
      <div
        ref={previewCardRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-50 hidden lg:block w-[336px] will-change-transform"
        style={{
          opacity: hoveredRow ? 1 : 0,
          transition: 'opacity 0.22s ease',
        }}
      >
        <div
          className="overflow-hidden rounded-[12px] border border-[#0B0B0B]/15 bg-[#121010] shadow-[0_18px_44px_-12px_rgba(11,11,11,0.38)] transition-transform duration-300"
          style={{ transform: hoveredRow ? 'scale(1)' : 'scale(0.92)' }}
        >
          {hoveredRow && (
            <>
              <div className="relative aspect-[16/10] w-full bg-[#121010]">
                <img
                  src={hoveredRow.screenshot}
                  alt={hoveredRow.screenshotAlt}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5 text-[12px] text-[#F4F2EE]">
                <span className="font-medium truncate">{hoveredRow.name}</span>
                <span className="font-mono text-[11px] text-[#FFC58C] shrink-0">
                  {hoveredRow.metric}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
