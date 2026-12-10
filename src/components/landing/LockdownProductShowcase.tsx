'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  CheckCircle2,
  EyeOff,
  FileKey2,
  Keyboard,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { ArcordPillLink, ArcordStringRule } from './ArcordPrimitives';

interface SecurityEvent {
  id: string;
  time: string;
  type: string;
  severity: 'BLOCKED' | 'LOGGED' | 'RECOVERED';
  detail: string;
}

const INITIAL_LOGS: SecurityEvent[] = [
  {
    id: 'evt-1',
    time: '00:00:01',
    type: 'WDA_EXCLUDEFROMCAPTURE',
    severity: 'BLOCKED',
    detail: 'Hardware display affinity mask applied to active exam window.',
  },
  {
    id: 'evt-2',
    time: '00:00:02',
    type: 'WH_KEYBOARD_LL Hook',
    severity: 'LOGGED',
    detail: 'Low-level OS shortcut filter active (Alt+Tab / PrintScreen / WinKey).',
  },
];

export const LockdownProductShowcase: React.FC = () => {
  const [logs, setLogs] = useState<SecurityEvent[]>(INITIAL_LOGS);
  const [triggerCount, setTriggerCount] = useState(0);
  const [selectedTrigger, setSelectedTrigger] = useState<string>('capture');

  const pushSimulatedEvent = (
    key: string,
    type: string,
    severity: 'BLOCKED' | 'LOGGED' | 'RECOVERED',
    detail: string
  ) => {
    setSelectedTrigger(key);
    const nextNum = triggerCount + 1;
    setTriggerCount(nextNum);
    const nowStr = new Date().toISOString().substring(11, 19);
    setLogs((prev) => [{ id: `evt-${Date.now()}-${nextNum}`, time: nowStr, type, severity, detail }, ...prev.slice(0, 4)]);
  };

  return (
    <section
      id="cortex-browser"
      aria-label="Exam Lockdown Kiosk Capabilities"
      className="bg-[#F2F1EE] text-[#0B0B0B] scroll-mt-40 pb-16 sm:pb-24"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Editorial Column */}
          <div className="min-w-0 lg:col-span-5 space-y-5">
            <div className="text-[13px] font-medium text-[#6F6A64]">
              03 · Proctored Examination Suite
            </div>
            <h2 className="arcord-display-m text-[#0B0B0B]">
              Exam Lockdown &amp; Kiosk Engine
            </h2>
            <p className="arcord-body text-[#45413C]">
              Conduct fair technical exams with Safe Exam Browser header validation, display-capture
              blocking, low-level shortcut filtering, and 10-second offline answer checkpointing.
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <ArcordPillLink href="/lockdown" variant="ink">
                Open Lockdown Portal
              </ArcordPillLink>
              <Link
                href="/lockdown/download"
                className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#0B0B0B]"
              >
                Download Client
              </Link>
              <Link
                href="/lockdown/workspace"
                className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#45413C]"
              >
                Exam Workspace
              </Link>
            </div>
          </div>

          {/* Interactive Obsidian Security Telemetry Console */}
          <div className="min-w-0 lg:col-span-7 overflow-hidden rounded-[20px] border border-[#0B0B0B]/15 bg-[#121010] p-5 sm:p-6 text-[#F4F2EE] shadow-[0_24px_54px_-18px_rgba(11,11,11,0.2)]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] pb-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#FFC58C]">
                  Integrity Simulation Console
                </div>
                <div className="mt-0.5 text-sm font-medium text-[#F4F2EE]">
                  Test native kiosk defenses interactively
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1916] px-3 py-1 font-mono text-[11px] text-[#8BC79A] border border-[rgba(244,242,238,0.12)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{triggerCount > 0 ? `${triggerCount} Events Neutralized` : 'Standby'}</span>
              </span>
            </div>

            {/* Trigger Buttons */}
            <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  pushSimulatedEvent(
                    'capture',
                    'CAPTURE_ATTEMPT',
                    'BLOCKED',
                    'External screenshot utility received blacked framebuffer via display affinity.'
                  )
                }
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selectedTrigger === 'capture'
                    ? 'border-[#8BC79A] bg-[#1C1916]'
                    : 'border-[rgba(244,242,238,0.12)] bg-[#161412] hover:border-[rgba(244,242,238,0.3)]'
                }`}
              >
                <EyeOff className="mt-0.5 h-4 w-4 text-[#FFC58C] shrink-0" />
                <div>
                  <div className="text-xs font-medium text-[#F4F2EE]">Window Capture Guard</div>
                  <div className="text-[11px] text-[#A49F98]">Screen capture blacked out</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  pushSimulatedEvent(
                    'hotkey',
                    'SHORTCUT_BLOCK',
                    'BLOCKED',
                    'System key chord intercepted at kernel hook before OS window focus transfer.'
                  )
                }
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selectedTrigger === 'hotkey'
                    ? 'border-[#8BC79A] bg-[#1C1916]'
                    : 'border-[rgba(244,242,238,0.12)] bg-[#161412] hover:border-[rgba(244,242,238,0.3)]'
                }`}
              >
                <Keyboard className="mt-0.5 h-4 w-4 text-[#FFC58C] shrink-0" />
                <div>
                  <div className="text-xs font-medium text-[#F4F2EE]">Keystroke Guard</div>
                  <div className="text-[11px] text-[#A49F98]">Intercepts OS switch keys</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  pushSimulatedEvent(
                    'process',
                    'PROCESS_AUDIT',
                    'BLOCKED',
                    'Unauthorized overlay process detected in 1,500ms scan and signed alert logged.'
                  )
                }
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selectedTrigger === 'process'
                    ? 'border-[#8BC79A] bg-[#1C1916]'
                    : 'border-[rgba(244,242,238,0.12)] bg-[#161412] hover:border-[rgba(244,242,238,0.3)]'
                }`}
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 text-[#F0B9A2] shrink-0" />
                <div>
                  <div className="text-xs font-medium text-[#F4F2EE]">Process Watchdog</div>
                  <div className="text-[11px] text-[#A49F98]">1,500ms 40+ tool scan</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  pushSimulatedEvent(
                    'offline',
                    'OFFLINE_BUFFER',
                    'RECOVERED',
                    'Candidate buffer persisted every 10s locally and synced seamlessly on reconnect.'
                  )
                }
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  selectedTrigger === 'offline'
                    ? 'border-[#8BC79A] bg-[#1C1916]'
                    : 'border-[rgba(244,242,238,0.12)] bg-[#161412] hover:border-[rgba(244,242,238,0.3)]'
                }`}
              >
                <RefreshCw className="mt-0.5 h-4 w-4 text-[#8BC79A] shrink-0" />
                <div>
                  <div className="text-xs font-medium text-[#F4F2EE]">10s Auto-Save Buffer</div>
                  <div className="text-[11px] text-[#A49F98]">Offline reconnect recovery</div>
                </div>
              </button>
            </div>

            {/* Signed Event Stream */}
            <div className="rounded-xl border border-[rgba(244,242,238,0.1)] bg-[#181513] p-4 font-mono text-xs">
              <div className="mb-3 flex items-center justify-between border-b border-[rgba(244,242,238,0.08)] pb-2 text-[11px] text-[#A49F98]">
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-[#8BC79A]" />
                  <span>Tamper-Evident Audit Stream</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[#FFC58C]">
                  <FileKey2 className="h-3.5 w-3.5" />
                  <span>SHA-256 Chain</span>
                </span>
              </div>

              <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                {logs.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[rgba(244,242,238,0.08)] bg-[#121010] px-3 py-2 text-[11px]"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="shrink-0 text-[#6F6A64]">[{evt.time}]</span>
                      <span className="shrink-0 font-semibold text-[#F4F2EE]">{evt.type}</span>
                      <span className="text-[#A49F98] truncate">{evt.detail}</span>
                    </div>
                    <span
                      className={`shrink-0 self-start sm:self-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        evt.severity === 'BLOCKED'
                          ? 'bg-[#8BC79A]/15 text-[#8BC79A]'
                          : 'bg-[#FFC58C]/15 text-[#FFC58C]'
                      }`}
                    >
                      {evt.severity}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[rgba(244,242,238,0.08)] pt-2.5 text-[11px] text-[#A49F98]">
                <span className="inline-flex items-center gap-1.5 text-[#8BC79A]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>SEB Header + Replay Protection Verified</span>
                </span>
                <span>Zero False-Positive Lockouts</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 sm:mt-14">
          <ArcordStringRule noteIndex={3} tone="stone" />
        </div>
      </div>
    </section>
  );
};
