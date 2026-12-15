'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronDown, ClipboardCheck, Radio } from 'lucide-react';
import { ArcordRevealBlock, ArcordSplitHeading, ArcordStringRule, ArcordWordReveal } from './ArcordPrimitives';

type ClassroomTabId = 'studio' | 'whiteboard' | 'assignments';

const CLASSROOM_TABS: { id: ClassroomTabId; label: string }[] = [
  { id: 'studio', label: 'Code Studio' },
  { id: 'whiteboard', label: 'Whiteboard & Stage' },
  { id: 'assignments', label: 'Rubric Grading' },
];

export const ClassroomProductShowcase: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ClassroomTabId>('studio');

  return (
    <section
      id="cortex-classroom"
      aria-label="Virtual Classroom Capabilities"
      className="text-[#0B0B0B] scroll-mt-40"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="group py-10 sm:py-14">
          <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            <div className="min-w-0 lg:col-span-6 space-y-5">
              <div className="text-[13px] font-medium text-[#6F6A64]">
                For university CS courses &amp; instructors
              </div>
              <ArcordSplitHeading
                as="h2"
                lines={['Virtual labs &', 'live broadcasts']}
                className="arcord-display-m text-[#0B0B0B] transition-transform duration-300 group-hover:translate-x-2"
              />
              <Link
                href="/suites/classroom"
                className="block max-w-[360px] overflow-hidden rounded-[12px] border border-[#D9D6D0] bg-[#121010] shadow-sm"
              >
                <img
                  src="/screenshots/classroom-labs.png"
                  alt="Cortex Classroom CS 201 Project Teams workspace screen capture"
                  width={2560}
                  height={1600}
                  decoding="sync"
                  className="aspect-[16/10] w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                />
              </Link>
            </div>

            <div className="min-w-0 lg:col-span-6 space-y-5 lg:pt-6">
              <ArcordWordReveal
                as="p"
                text="Synchronize instructor code buffers in real time, sketch algorithm diagrams on the shared whiteboard, host peer WebRTC streams, and grade lab submissions automatically inside one unified room."
                className="arcord-body text-[#45413C] max-w-xl"
              />

              <div className="flex flex-wrap items-center gap-6 text-[15px] font-medium">
                <Link
                  href="/suites/classroom"
                  className="arcord-u arcord-u-static text-[#0B0B0B]"
                >
                  Explore Classroom features
                </Link>
                <Link
                  href="/classroom"
                  prefetch={false}
                  className="arcord-u arcord-u-static text-[#45413C]"
                >
                  Enter Classroom Portal
                </Link>
                <Link
                  href="/classroom?tab=teams"
                  prefetch={false}
                  className="arcord-u arcord-u-static text-[#45413C]"
                >
                  Project Teams
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen((p) => !p)}
                  aria-expanded={drawerOpen}
                  className="inline-flex items-center gap-1.5 text-[14px] text-[#0B0B0B] arcord-u cursor-pointer bg-transparent"
                >
                  <span>{drawerOpen ? 'Hide room preview' : 'Inspect room stack'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${drawerOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {drawerOpen && (
                <div className="overflow-hidden rounded-[16px] border border-[#D9D6D0] bg-white p-4 sm:p-5 shadow-md space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E1DD] pb-3">
                    <div role="tablist" aria-label="Classroom Features" className="flex flex-wrap gap-1">
                      {CLASSROOM_TABS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === t.id}
                          onClick={() => setActiveTab(t.id)}
                          className={`rounded-full px-3 py-1 text-[12px] font-medium cursor-pointer ${
                            activeTab === t.id
                              ? 'bg-[#0B0B0B] text-white'
                              : 'bg-[#F2F1EE] text-[#45413C]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#173C46]">
                      <Radio className="h-3 w-3 text-[#8BC79A]" />
                      <span>Durable Object Sync</span>
                    </span>
                  </div>

                  {activeTab === 'studio' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-xs text-[#0B0B0B]">
                      <div className="sm:col-span-5 overflow-hidden rounded-lg border border-[#E3E1DD] bg-[#121010]">
                        <img
                          src="/screenshots/classroom-live-studio.png"
                          alt="Live Class Code Studio preview"
                          width={2560}
                          height={1600}
                          decoding="sync"
                          className="aspect-[16/10] w-full object-cover object-top"
                        />
                      </div>
                      <div className="sm:col-span-7 space-y-2 font-mono">
                        <div className="rounded-lg bg-[#FAF9F7] border border-[#E3E1DD] p-3 overflow-x-auto">
                          <pre className="min-w-max">
                            {`function rotateRight(y: AVLNode): AVLNode {\n  const x = y.left!;\n  y.left = x.right; x.right = y;\n}`}
                          </pre>
                        </div>
                        <div className="text-[11px] text-[#6F6A64]">
                          CRDT state converged across connected sockets · Exportable as ZIP bundle
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'whiteboard' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-[13px] text-[#45413C]">
                      <div className="sm:col-span-5 overflow-hidden rounded-lg border border-[#E3E1DD] bg-[#121010]">
                        <img
                          src="/screenshots/classroom-live-whiteboard.png"
                          alt="Live Classroom collaborative dark-grid whiteboard preview"
                          className="aspect-[16/10] w-full object-cover object-top"
                        />
                      </div>
                      <div className="sm:col-span-7 space-y-2">
                        <div className="font-medium text-[#0B0B0B]">
                          Presenter Screen Guard + Versioned Whiteboard
                        </div>
                        <p>
                          Enforces single-presenter screen locks, cleans stale pins on disconnect, and
                          batches vector stroke deltas smoothly at 60fps.
                        </p>
                      </div>
                    </div>
                  )}

                  {activeTab === 'assignments' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center text-xs">
                      <div className="sm:col-span-5 overflow-hidden rounded-lg border border-[#E3E1DD] bg-[#121010]">
                        <img
                          src="/screenshots/classroom-assignments.png"
                          alt="Course problem sets and autograder view"
                          width={2560}
                          height={1600}
                          decoding="sync"
                          className="aspect-[16/10] w-full object-cover object-top"
                        />
                      </div>
                      <div className="sm:col-span-7 flex flex-col gap-2 rounded-lg bg-[#FAF9F7] border border-[#E3E1DD] p-3">
                        <span className="inline-flex items-center gap-2 font-medium text-[#0B0B0B]">
                          <ClipboardCheck className="h-4 w-4" />
                          <span>Lab 04 · 3/3 Public + Hidden Cases</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[#173C46] font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#8BC79A]" />
                          <span>100 / 100 pts · Autograded</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </ArcordRevealBlock>
        </div>

        <ArcordStringRule noteIndex={2} baseFreq={220.0} tone="stone" />
      </div>
    </section>
  );
};
