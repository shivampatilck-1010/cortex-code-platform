'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Cpu,
  Database,
  Globe2,
  HardDrive,
  Lock,
  Radio,
} from 'lucide-react';
import { ArcordPillLink } from './ArcordPrimitives';

interface ArchStep {
  id: 'compute' | 'state' | 'collab' | 'lockdown';
  num: string;
  label: string;
  title: string;
  description: string;
  metricValue: string;
  metricUnit: string;
  details: string[];
  mockRoute: string;
  mockStatus: string;
}

const ARCH_STEPS: ArchStep[] = [
  {
    id: 'compute',
    num: '01',
    label: 'Edge Execution Engine',
    title: 'Code compiles at the nearest edge node in under 50ms.',
    description:
      'Distributed Cloudflare Workers and sandboxed compiler pools eliminate local toolchain installation and cold-start queue spikes across entire lecture halls.',
    metricValue: '<50ms',
    metricUnit: 'Worker Dispatch Latency',
    details: [
      '16 pre-warmed language runtimes with deterministic resource limits',
      'Client WASM runners for instant Python, SQLite, and JS execution',
      'Interactive stdin pipelines and structured memory telemetry',
    ],
    mockRoute: 'edge-runner / python-3.12 · worker-iad',
    mockStatus: 'Compiled · Exit 0 · 24ms',
  },
  {
    id: 'state',
    num: '02',
    label: 'Relational D1 & Durable State',
    title: 'Database queries stay under 15ms even under exam concurrency.',
    description:
      'Every classroom file, submission score, poll vote, and attendance log persists transactionally in edge D1 SQL with zero split-brain race conditions.',
    metricValue: '<15ms',
    metricUnit: 'D1 SQL Read Latency',
    details: [
      'Durable Object alarms flush atomic D1 checkpoints cleanly',
      'Idempotent attempt ledgers prevent double-submit anomalies',
      'One-click CSV and ZIP archive export for department records',
    ],
    mockRoute: 'd1-sqlite / classroom_state · primary',
    mockStatus: 'Snapshot Synced · 11ms',
  },
  {
    id: 'collab',
    num: '03',
    label: 'Real-Time CRDT & WebRTC',
    title: 'Shared buffers, voice, video, and canvas in one room.',
    description:
      'Conflict-free CRDT text synchronization pairs with peer-to-peer WebRTC media, single-presenter screen-share guards, and versioned whiteboard strokes.',
    metricValue: '0ms',
    metricUnit: 'Leading Edge Frame Push',
    details: [
      'Leading + trailing sync throttle eliminates keystroke stalls',
      'Presenter screen-share conflict defense prevents student overrides',
      'Unified whiteboard + slide annotations preserved per lecture',
    ],
    mockRoute: 'durable-object / room-cs322 · 34 peers',
    mockStatus: 'CRDT & Stage Connected',
  },
  {
    id: 'lockdown',
    num: '04',
    label: 'Tamper-Resistant Exam Layer',
    title: 'Strict kiosk isolation without losing a single student line.',
    description:
      'Safe Exam Browser (.seb) request verification pairs with hardware display-capture masks, keystroke filtering, and encrypted 10-second offline buffers.',
    metricValue: '10s',
    metricUnit: 'Local Recovery Interval',
    details: [
      'Hardware display affinity (WDA_EXCLUDEFROMCAPTURE) enforcement',
      'HMAC key separation and replay-protected quit verification',
      'Cryptographic SHA-256 chain across proctor audit events',
    ],
    mockRoute: 'kiosk-engine / win32-seb-verified',
    mockStatus: 'Integrity Chain Verified',
  },
];

const BENCHMARKS = [
  { label: 'Worker Edge Latency', value: '<50ms', icon: Globe2 },
  { label: 'D1 SQL Read Latency', value: '<15ms', icon: Database },
  { label: 'Supported Runtimes', value: '16+', icon: Cpu },
  { label: 'Room Sync Guarantee', value: 'CRDT', icon: HardDrive },
];

export const TechnicalArchitectureGrid: React.FC = () => {
  const [selectedId, setSelectedId] = useState<ArchStep['id']>('compute');
  const activeStep = ARCH_STEPS.find((s) => s.id === selectedId) ?? ARCH_STEPS[0];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const ids = ARCH_STEPS.map((s) => s.id);
    const idx = ids.indexOf(selectedId);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedId(ids[(idx + 1) % ids.length]);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedId(ids[(idx - 1 + ids.length) % ids.length]);
    }
  };

  return (
    <section
      id="architecture"
      aria-label="System Workflow and Edge Architecture"
      className="bg-white text-[#0B0B0B] py-20 sm:py-28 lg:py-32 scroll-mt-40"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-20 sm:space-y-28">
        {/* Part A: System Workflow Header (Arcord #metodo intro) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 pt-2">
            <span className="arcord-label text-[#6F6A64]">System workflow</span>
          </div>
          <div className="lg:col-span-9 min-w-0 space-y-4">
            <h2 className="arcord-display-l text-[#0B0B0B]">
              Built from lecture to gradebook.
            </h2>
            <p className="arcord-lead max-w-2xl text-[#45413C]">
              Every subsystem runs on deterministic edge compute and relational persistence—fast
              enough for instant student practice and reliable enough for live examinations.
            </p>
          </div>
        </div>

        {/* Benchmark Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#E3E1DD] py-8">
          {BENCHMARKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="min-w-0 space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[13px] font-medium text-[#6F6A64]">
                  <Icon className="h-4 w-4 text-[#0B0B0B]" aria-hidden="true" />
                  <span>{item.label}</span>
                </div>
                <div className="arcord-display-m text-[#0B0B0B]">{item.value}</div>
              </div>
            );
          })}
        </div>

        {/* Part B: 4-Step Interactive Workflow + Sticky Architectural Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Interactive Step List */}
          <div
            role="tablist"
            aria-label="Architecture workflow stages"
            onKeyDown={handleTabKeyDown}
            className="min-w-0 lg:col-span-6 divide-y divide-[#E3E1DD] border-y border-[#E3E1DD]"
          >
            {ARCH_STEPS.map((step) => {
              const selected = step.id === selectedId;
              return (
                <button
                  key={step.id}
                  id={`arch-tab-${step.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setSelectedId(step.id)}
                  className={`w-full py-6 sm:py-7 text-left transition-colors cursor-pointer flex items-start justify-between gap-4 ${
                    selected ? 'opacity-100' : 'opacity-55 hover:opacity-85'
                  }`}
                >
                  <div className="space-y-2 pr-4">
                    <div className="flex items-center gap-3 font-mono text-[12px] text-[#6F6A64]">
                      <span>{step.num}</span>
                      <span>·</span>
                      <span>{step.label}</span>
                    </div>
                    <div className="text-xl sm:text-2xl font-medium tracking-tight text-[#0B0B0B]">
                      {step.title}
                    </div>
                    {selected && (
                      <p className="arcord-body pt-1 text-[#45413C]">{step.description}</p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 font-mono text-[12px] font-medium ${
                      selected
                        ? 'bg-[#0B0B0B] text-white'
                        : 'bg-[#F2F1EE] text-[#45413C]'
                    }`}
                  >
                    {step.metricValue}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Sticky Hardware/System Inspector */}
          <div
            role="tabpanel"
            aria-labelledby={`arch-tab-${activeStep.id}`}
            tabIndex={0}
            className="min-w-0 lg:col-span-6 lg:sticky lg:top-36 rounded-[22px] border border-[#D9D6D0] bg-[#F2F1EE] p-6 sm:p-8"
          >
            <div className="overflow-hidden rounded-[16px] border border-[#0B0B0B]/15 bg-[#121010] text-[#F4F2EE] shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(244,242,238,0.12)] bg-[#1C1916] px-4 py-3 font-mono text-[11px]">
                <span className="inline-flex items-center gap-2 text-[#A49F98]">
                  <Radio className="h-3.5 w-3.5 text-[#8BC79A]" />
                  <span>{activeStep.mockRoute}</span>
                </span>
                <span className="text-[#8BC79A]">{activeStep.mockStatus}</span>
              </div>

              <div className="p-5 sm:p-6 space-y-6">
                <div className="flex items-end justify-between border-b border-[rgba(244,242,238,0.1)] pb-5">
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[#FFC58C]">
                      {activeStep.metricUnit}
                    </div>
                    <div className="mt-1 arcord-display-xl text-[#F4F2EE]">
                      {activeStep.metricValue}
                    </div>
                  </div>
                  <div className="rounded-full border border-[rgba(244,242,238,0.2)] px-3 py-1 font-mono text-[11px] text-[#A49F98]">
                    {activeStep.num} / 04
                  </div>
                </div>

                <ul className="space-y-3 text-[14px] text-[#F4F2EE]">
                  {activeStep.details.map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#8BC79A]" />
                      <span className="text-[#E2D4BE]">{line}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center justify-between border-t border-[rgba(244,242,238,0.1)] pt-4 font-mono text-[11px] text-[#A49F98]">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[#8BC79A]" />
                    <span>Zero-Trust Route Isolation</span>
                  </span>
                  <span>Cloudflare Workers + D1</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Part C: Asymmetric Editorial Principle Statement (Arcord #studio) */}
        <div className="border-t border-[#E3E1DD] pt-16 sm:pt-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-3 pt-2">
              <span className="arcord-label text-[#6F6A64]">Design philosophy</span>
            </div>

            <div className="lg:col-span-9 space-y-10 min-w-0">
              <h3 className="arcord-display-l text-[#0B0B0B]">
                Before building another playground, we fixed what breaks real CS courses.
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                <div className="md:col-span-7">
                  <p className="arcord-lead text-[#0B0B0B]">
                    Students shouldn&apos;t spend the first week of semester fighting local path
                    variables, broken screen shares, or lost exam answers—and professors
                    shouldn&apos;t juggle five separate tools to run one lab.
                  </p>
                </div>

                <div className="md:col-span-5 space-y-5 text-[16.5px] leading-relaxed text-[#45413C]">
                  <p>
                    Cortex keeps the IDE, classroom rooms, rubric evaluator, and kiosk security in
                    one coherent platform backed by Cloudflare Workers (&lt;50ms compute) and D1
                    SQL (&lt;15ms queries).
                  </p>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <ArcordPillLink href="/learn" variant="dark-outline">
                      Browse Courses
                    </ArcordPillLink>
                    <Link
                      href="/challenges"
                      className="arcord-u arcord-u-static text-[14.5px] font-medium text-[#0B0B0B]"
                    >
                      Practice Hub
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
