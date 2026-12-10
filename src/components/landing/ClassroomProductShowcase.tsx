'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Mic,
  PenTool,
  Radio,
  Users,
  Video,
} from 'lucide-react';
import { ArcordPillLink, ArcordStringRule } from './ArcordPrimitives';

type ClassroomTabId = 'studio' | 'whiteboard' | 'assignments';

const CLASSROOM_TABS: {
  id: ClassroomTabId;
  label: string;
}[] = [
  { id: 'studio', label: 'Code Studio Sync' },
  { id: 'whiteboard', label: 'Whiteboard & Stage' },
  { id: 'assignments', label: 'Labs & Auto-Grading' },
];

export const ClassroomProductShowcase: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ClassroomTabId>('studio');

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const ids = CLASSROOM_TABS.map((t) => t.id);
    const idx = ids.indexOf(activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(ids[(idx + 1) % ids.length]);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(ids[(idx - 1 + ids.length) % ids.length]);
    }
  };

  return (
    <section
      id="cortex-classroom"
      aria-label="Virtual Classroom Capabilities"
      className="bg-[#F2F1EE] text-[#0B0B0B] scroll-mt-40"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Editorial Column */}
          <div className="min-w-0 lg:col-span-5 space-y-5">
            <div className="text-[13px] font-medium text-[#6F6A64]">
              02 · Synchronous Virtual Labs
            </div>
            <h2 className="arcord-display-m text-[#0B0B0B]">
              Virtual CS Classroom
            </h2>
            <p className="arcord-body text-[#45413C]">
              Run live lectures and supervised lab sessions in one room: broadcast code buffers,
              collaborate on the vector whiteboard, host peer WebRTC streams, and export attendance
              or rubric grades cleanly.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <ArcordPillLink href="/classroom" prefetch={false} variant="ink">
                Enter Classroom
              </ArcordPillLink>
              <Link
                href="/classroom?tab=teams"
                prefetch={false}
                className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#0B0B0B]"
              >
                Project Teams Mode
              </Link>
            </div>
          </div>

          {/* Interactive Tabbed Preview Frame */}
          <div className="min-w-0 lg:col-span-7 overflow-hidden rounded-[20px] border border-[#D9D6D0] bg-white shadow-[0_20px_48px_-20px_rgba(11,11,11,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E1DD] px-4 py-3 sm:px-5">
              <div
                role="tablist"
                aria-label="Classroom Features"
                onKeyDown={handleTabKeyDown}
                className="flex flex-wrap items-center gap-1.5"
              >
                {CLASSROOM_TABS.map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      id={`cls-tab-${tab.id}`}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0B0B0B] text-white'
                          : 'bg-[#F2F1EE] text-[#45413C] hover:text-[#0B0B0B]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <span className="font-mono text-[11px] text-[#6F6A64]">
                CRDT + Durable Object WebSocket
              </span>
            </div>

            <div className="p-4 sm:p-6">
              {activeTab === 'studio' && (
                <div
                  role="tabpanel"
                  aria-labelledby="cls-tab-studio"
                  className="grid grid-cols-1 md:grid-cols-12 gap-5"
                >
                  <div className="min-w-0 md:col-span-7 rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 flex flex-col justify-between min-h-[240px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E1DD] pb-2.5 text-xs">
                      <span className="font-mono font-medium text-[#0B0B0B]">
                        AVLRotationLab.cpp
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0B0B] px-2.5 py-0.5 font-mono text-[10.5px] text-[#F4F2EE]">
                        <Radio className="h-3 w-3 text-[#8BC79A]" />
                        <span>34 Synced Peers</span>
                      </span>
                    </div>

                    <div className="my-3 overflow-x-auto">
                      <pre className="font-mono text-[12px] leading-6 text-[#0B0B0B] min-w-max">
                        {[
                          'Node* rotateLeftRight(Node* z) {',
                          '    z->left = rotateLeft(z->left);',
                          '    return rotateRight(z);',
                          '}',
                        ].join('\n')}
                      </pre>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E3E1DD] pt-2.5 font-mono text-[11px] text-[#6F6A64]">
                      <span>Mode: Instructor Lead + Peer Delta</span>
                      <span>D1 Snapshot Saved</span>
                    </div>
                  </div>

                  <div className="min-w-0 md:col-span-5 space-y-3">
                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#0B0B0B]">
                        <Code2 className="h-4 w-4 text-[#0B0B0B]" />
                        <span>Live Code Broadcast</span>
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[#45413C]">
                        Push updates or fork instructor files into every connected student workspace
                        with conflict-free merge state.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#0B0B0B]">
                        <Users className="h-4 w-4 text-[#0B0B0B]" />
                        <span>Attendance &amp; Replay Export</span>
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[#45413C]">
                        One-click export packages attendance CSVs, poll logs, chat threads, and room
                        code snapshots into a single archive.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'whiteboard' && (
                <div
                  role="tabpanel"
                  aria-labelledby="cls-tab-whiteboard"
                  className="grid grid-cols-1 md:grid-cols-12 gap-5"
                >
                  <div className="min-w-0 md:col-span-7 rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 flex flex-col justify-between min-h-[240px]">
                    <div className="flex items-center justify-between border-b border-[#E3E1DD] pb-2.5 font-mono text-[11px] text-[#6F6A64]">
                      <span>Shared Vector Whiteboard</span>
                      <span>Versioned Stroke State</span>
                    </div>

                    <div className="my-4 grid grid-cols-3 gap-3 text-center font-mono text-[11px]">
                      <div className="rounded-lg border border-[#D9D6D0] bg-white p-3">
                        <div className="text-[#6F6A64]">Step 1</div>
                        <div className="mt-1 font-semibold text-[#0B0B0B]">Edge Root (30)</div>
                      </div>
                      <div className="rounded-lg border border-[#0B0B0B] bg-[#0B0B0B] p-3 text-[#F4F2EE]">
                        <div className="text-[#FFC58C]">Step 2</div>
                        <div className="mt-1 font-semibold">Left-Right</div>
                      </div>
                      <div className="rounded-lg border border-[#D9D6D0] bg-white p-3">
                        <div className="text-[#6F6A64]">Step 3</div>
                        <div className="mt-1 font-semibold text-[#0B0B0B]">Balanced (20)</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E3E1DD] pt-2.5 font-mono text-[11px] text-[#6F6A64]">
                      <span>Single-Presenter Lock Active</span>
                      <span>Stale-Pin Cleanup Verified</span>
                    </div>
                  </div>

                  <div className="min-w-0 md:col-span-5 space-y-3">
                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#0B0B0B]">
                        <Video className="h-4 w-4 text-[#0B0B0B]" />
                        <span>WebRTC Stage &amp; Screen Share</span>
                      </div>
                      <p className="text-[12.5px] text-[#45413C]">
                        Conflict-free media pinning and presenter lock controls prevent colliding
                        student screenshares during class demos.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 flex items-center justify-between text-xs font-mono">
                      <span className="inline-flex items-center gap-2 text-[#0B0B0B]">
                        <Mic className="h-4 w-4" />
                        <span>Teacher Stage Control</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#173C46] font-semibold">
                        <PenTool className="h-3.5 w-3.5" />
                        <span>Synced</span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'assignments' && (
                <div role="tabpanel" aria-labelledby="cls-tab-assignments" className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-3.5">
                      <div className="text-[#6F6A64] text-[11px]">Visible Test Cases</div>
                      <div className="mt-1 text-base font-semibold text-[#0B0B0B]">3 / 3 Passed</div>
                    </div>
                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-3.5">
                      <div className="text-[#6F6A64] text-[11px]">Hidden Edge Cases</div>
                      <div className="mt-1 text-base font-semibold text-[#0B0B0B]">
                        Sanitized Pre-Submit
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-3.5">
                      <div className="text-[#6F6A64] text-[11px]">Score Ledger</div>
                      <div className="mt-1 text-base font-semibold text-[#0B0B0B]">100 / 100 pts</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E3E1DD] bg-[#FAF9F7] p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#0B0B0B]">
                        <ClipboardCheck className="h-4 w-4" />
                        <span>Lab 04 · AVL Double Rotation Rubric</span>
                      </div>
                      <p className="text-[12.5px] text-[#45413C]">
                        Teacher gradebooks sync immediately as students submit inside the room.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0B0B] px-3 py-1 font-mono text-[11px] text-[#8BC79A]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Graded &amp; Synced</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 sm:mt-16">
          <ArcordStringRule noteIndex={2} tone="stone" />
        </div>
      </div>
    </section>
  );
};
