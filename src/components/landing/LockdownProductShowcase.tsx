'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, EyeOff, Keyboard, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { ArcordRevealBlock, ArcordSplitHeading, ArcordStringRule, ArcordWordReveal } from './ArcordPrimitives';

interface SecurityEvent {
  id: string;
  type: string;
  severity: 'BLOCKED' | 'RECOVERED';
  detail: string;
}

const INITIAL_LOGS: SecurityEvent[] = [
  {
    id: 'evt-1',
    type: 'WDA_EXCLUDEFROMCAPTURE',
    severity: 'BLOCKED',
    detail: 'Display capture affinity active on candidate exam window.',
  },
  {
    id: 'evt-2',
    type: 'WH_KEYBOARD_LL Hook',
    severity: 'BLOCKED',
    detail: 'System shortcut guard active (Alt+Tab / PrintScreen / WinKey).',
  },
];

export const LockdownProductShowcase: React.FC = () => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logs, setLogs] = useState<SecurityEvent[]>(INITIAL_LOGS);
  const [triggerCount, setTriggerCount] = useState(0);

  const pushTrigger = (type: string, severity: 'BLOCKED' | 'RECOVERED', detail: string) => {
    const next = triggerCount + 1;
    setTriggerCount(next);
    setLogs((prev) => [{ id: `evt-${Date.now()}-${next}`, type, severity, detail }, ...prev.slice(0, 3)]);
  };

  return (
    <section
      id="cortex-browser"
      aria-label="Exam Lockdown Capabilities"
      className="text-[#0B0B0B] scroll-mt-40 pb-20 sm:pb-28"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <div className="group py-10 sm:py-14">
          <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
            <div className="min-w-0 lg:col-span-6 space-y-5">
              <div className="text-[13px] font-medium text-[#6F6A64]">
                For controlled technical examinations
              </div>
              <ArcordSplitHeading
                as="h2"
                lines={['Exam lockdown', '& audit engine']}
                className="arcord-display-m text-[#0B0B0B] transition-transform duration-300 group-hover:translate-x-2"
              />
              <Link
                href="/suites/lockdown"
                className="block max-w-[360px] overflow-hidden rounded-[12px] border border-[#D9D6D0] bg-[#121010] shadow-sm"
              >
                <img
                  src="/screenshots/lockdown-kiosk.png"
                  alt="Cortex Lockdown Proctored Examination Dashboard capture"
                  className="aspect-[16/10] w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </Link>
            </div>

            <div className="min-w-0 lg:col-span-6 space-y-5 lg:pt-6">
              <ArcordWordReveal
                as="p"
                text="Conduct high-stakes exams with Safe Exam Browser header validation, hardware capture exclusion, low-level key interception, and 10-second offline candidate recovery buffers."
                className="arcord-body text-[#45413C] max-w-xl"
              />

              <div className="flex flex-wrap items-center gap-6 text-[15px] font-medium">
                <Link href="/suites/lockdown" className="arcord-u arcord-u-static text-[#0B0B0B]">
                  Explore Lockdown features
                </Link>
                <Link href="/lockdown" className="arcord-u arcord-u-static text-[#45413C]">
                  Lockdown Portal
                </Link>
                <Link href="/lockdown/download" className="arcord-u arcord-u-static text-[#45413C]">
                  Download Client
                </Link>
                <Link href="/lockdown/workspace" className="arcord-u arcord-u-static text-[#45413C]">
                  Exam Workspace
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen((p) => !p)}
                  aria-expanded={drawerOpen}
                  className="inline-flex items-center gap-1.5 text-[14px] text-[#0B0B0B] arcord-u cursor-pointer bg-transparent"
                >
                  <span>{drawerOpen ? 'Hide security simulator' : 'Simulate kiosk guards'}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${drawerOpen ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              {drawerOpen && (
                <div className="overflow-hidden rounded-[16px] border border-[#0B0B0B]/15 bg-[#121010] p-4 sm:p-5 text-[#F4F2EE] shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] pb-3 text-xs">
                    <span className="font-mono text-[#FFC58C]">Integrity Simulation Console</span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[#8BC79A]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{triggerCount > 0 ? `${triggerCount} Blocked` : 'Standby'}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        pushTrigger('CAPTURE_ATTEMPT', 'BLOCKED', 'Framebuffer blacked out.')
                      }
                      className="rounded-lg border border-[rgba(244,242,238,0.14)] bg-[#1C1916] p-2.5 text-left hover:border-[#8BC79A] cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5 text-[#FFC58C] mb-1" />
                      <div className="font-medium">Capture</div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushTrigger('SHORTCUT_BLOCK', 'BLOCKED', 'Alt+Tab blocked at hook.')
                      }
                      className="rounded-lg border border-[rgba(244,242,238,0.14)] bg-[#1C1916] p-2.5 text-left hover:border-[#8BC79A] cursor-pointer"
                    >
                      <Keyboard className="h-3.5 w-3.5 text-[#FFC58C] mb-1" />
                      <div className="font-medium">Hotkeys</div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushTrigger('PROCESS_AUDIT', 'BLOCKED', '1,500ms scan alert signed.')
                      }
                      className="rounded-lg border border-[rgba(244,242,238,0.14)] bg-[#1C1916] p-2.5 text-left hover:border-[#8BC79A] cursor-pointer"
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-[#F0B9A2] mb-1" />
                      <div className="font-medium">Watchdog</div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        pushTrigger('OFFLINE_BUFFER', 'RECOVERED', '10s candidate state synced.')
                      }
                      className="rounded-lg border border-[rgba(244,242,238,0.14)] bg-[#1C1916] p-2.5 text-left hover:border-[#8BC79A] cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-[#8BC79A] mb-1" />
                      <div className="font-medium">Recovery</div>
                    </button>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px]">
                    {logs.map((evt) => (
                      <div
                        key={evt.id}
                        className="flex items-center justify-between gap-2 rounded bg-[#181513] px-2.5 py-1.5"
                      >
                        <span className="truncate text-[#E2D4BE]">
                          <strong className="text-white">{evt.type}</strong> · {evt.detail}
                        </span>
                        <span className="shrink-0 text-[#8BC79A]">{evt.severity}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ArcordRevealBlock>
        </div>

        <ArcordStringRule noteIndex={3} baseFreq={164.81} tone="stone" />
      </div>
    </section>
  );
};
