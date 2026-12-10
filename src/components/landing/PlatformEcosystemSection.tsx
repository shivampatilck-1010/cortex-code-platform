'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { ArcordStringRule, SoundTogglePill } from './ArcordPrimitives';

interface EcosystemRow {
  id: string;
  name: string;
  category: string;
  href: string;
  prefetch?: boolean;
  previewSummary: string;
  metric: string;
}

const ECOSYSTEM_ROWS: EcosystemRow[] = [
  {
    id: 'challenges',
    name: 'Practice & DSA Arena',
    category: 'Algorithm Drills · Automated Judge',
    href: '/challenges',
    previewSummary: 'Timed problem sets with test-case verification, complexity checks, and streaks.',
    metric: '16 Languages · Instant Verdict',
  },
  {
    id: 'learn',
    name: 'Structured CS Courses',
    category: 'Video Curriculum · Inline Compilers',
    href: '/learn',
    previewSummary: 'Modular computer science lessons paired with live editable code sandboxes.',
    metric: 'Interactive Lessons & Quizzes',
  },
  {
    id: 'classroom-rooms',
    name: 'Live Coursework & Teams',
    category: 'Shared Repos · Submission Queues',
    href: '/classroom',
    prefetch: false,
    previewSummary: 'Turn assignments, group coding rooms, and rubric grades into one streamlined workflow.',
    metric: 'Teacher & Student Views',
  },
  {
    id: 'walkthrough',
    name: 'Platform Video Walkthrough',
    category: 'End-to-End Recording',
    href: '#demo-video',
    previewSummary: 'Watch Cloud IDE compilation, live CRDT classroom broadcast, and lockdown proctoring.',
    metric: 'Full Demo Below',
  },
];

export const PlatformEcosystemSection: React.FC = () => {
  const [hoveredRow, setHoveredRow] = useState<EcosystemRow | null>(null);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    setCursorPos({ x: e.clientX, y: e.clientY });
  };

  return (
    <section
      id="altri"
      className="relative bg-white text-[#0B0B0B] pt-20 sm:pt-28 pb-12"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoveredRow(null)}
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="mb-8 flex items-center justify-between gap-4">
          <span className="arcord-label text-[#6F6A64]">Platform surfaces &amp; hubs</span>
          <SoundTogglePill tone="light" />
        </div>

        <div>
          <ArcordStringRule noteIndex={0} tone="light" />
          {ECOSYSTEM_ROWS.map((row, idx) => (
            <React.Fragment key={row.id}>
              <Link
                href={row.href}
                prefetch={row.prefetch}
                onMouseEnter={() => setHoveredRow(row)}
                onFocus={() => setHoveredRow(row)}
                onBlur={() => setHoveredRow(null)}
                className="group grid grid-cols-1 md:grid-cols-12 items-baseline gap-2 md:gap-6 py-5 sm:py-6 transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0B0B0B]"
              >
                <div className="md:col-span-5 flex items-baseline justify-between gap-4">
                  <span className="arcord-display-m text-[#0B0B0B] transition-transform duration-300 group-hover:translate-x-2">
                    {row.name}
                  </span>
                </div>
                <div className="md:col-span-5 text-[16px] text-[#45413C]">{row.category}</div>
                <div className="md:col-span-2 flex items-center md:justify-end gap-2 text-[14.5px] font-medium text-[#0B0B0B]">
                  <span className="arcord-u">{row.metric}</span>
                  <ArrowUpRight
                    className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
              <ArcordStringRule noteIndex={idx + 1} tone="light" />
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Desktop Pointer-Following Editorial Preview Card (just like Arcord's .ot-pv) */}
      {hoveredRow && cursorPos.x > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-40 hidden lg:flex w-[310px] flex-col justify-between rounded-2xl border border-[#0B0B0B]/10 bg-[#121010] p-5 text-[#F4F2EE] shadow-2xl"
          style={{
            left: Math.min(cursorPos.x + 22, typeof window !== 'undefined' ? window.innerWidth - 340 : 900),
            top: Math.max(96, cursorPos.y - 84),
            transition: 'left 0.14s ease-out, top 0.14s ease-out',
          }}
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-[#FFC58C]">
            <span>{hoveredRow.metric}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
          <div className="mt-4">
            <div className="text-lg font-medium tracking-tight text-white">{hoveredRow.name}</div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#A49F98]">
              {hoveredRow.previewSummary}
            </p>
          </div>
        </div>
      )}
    </section>
  );
};
