'use client';

import React, { useState } from 'react';
import { CheckCircle2, Layers } from 'lucide-react';
import { useTheme } from './ThemeContext';

interface TierData {
  id: string;
  name: string;
  tagline: string;
  specs: { label: string; value: string }[];
  description: string;
  technologies: string[];
}

const ARCHITECTURE_TIERS: TierData[] = [
  {
    id: 'client',
    name: '01 · Client Tier',
    tagline: 'Next.js Web Workspace & Native OS Kiosk Agent',
    description:
      'Combines a responsive React/Next.js frontend and Monaco editor with a Windows 10/11 x64 Kiosk Agent that enforces display capture exclusion and OS shortcut hooks directly on candidate machines.',
    specs: [
      { label: 'Web Framework', value: 'Next.js 15 App Router + React 19' },
      { label: 'Native Kiosk Agent', value: 'C# .NET / Win32 Hooks' },
      { label: 'Display Affinity', value: 'WDA_EXCLUDEFROMCAPTURE' },
      { label: 'Code Editor', value: 'Monaco Language Service' },
    ],
    technologies: ['Next.js', 'React 19', 'TypeScript', 'Monaco Editor', 'C# / WPF', 'WebView2'],
  },
  {
    id: 'edge',
    name: '02 · Edge Tier',
    tagline: 'Cloudflare Workers Routing & Edge SQLite',
    description:
      'Routes requests across global edge points of presence with TLS termination, low-latency SQL queries (< 15ms D1 SQL latency), and Durable Objects rooms for classroom coordination.',
    specs: [
      { label: 'Database Query Speed', value: '< 15ms D1 SQL latency' },
      { label: 'Global Edge Network', value: 'Cloudflare Workers & Anycast' },
      { label: 'Room Coordination', value: 'Durable Objects WebSockets' },
      { label: 'Transport', value: 'HTTP/3 & TLS 1.3' },
    ],
    technologies: ['Cloudflare Workers', 'Cloudflare D1', 'Durable Objects', 'V8 Isolates', 'TLS 1.3'],
  },
  {
    id: 'compute',
    name: '03 · Execution Sandboxes',
    tagline: 'Ephemeral Multi-Language Compilation & Evaluation',
    description:
      'Executes submissions in isolated sandboxes with memory caps, syscall filters, and timeout watchdogs so student programs compile quickly with < 50ms worker latency.',
    specs: [
      { label: 'Worker Execution Overhead', value: '< 50ms worker latency' },
      { label: 'Language Coverage', value: '16+ Runtimes' },
      { label: 'Memory Limit', value: 'Bounded Per-Run Envelope' },
      { label: 'Security Isolation', value: 'Seccomp & Worker Sandboxes' },
    ],
    technologies: ['LLVM Clang', 'CPython', 'Rustc', 'OpenJDK', 'Go', 'WebAssembly'],
  },
  {
    id: 'state',
    name: '04 · Collaboration & Audit',
    tagline: 'Real-Time Sync & Tamper-Evident Audit Chain',
    description:
      'Supports WebRTC classroom media streams alongside synchronized code buffers and cryptographic event ledgers for grading transparency and academic exam integrity.',
    specs: [
      { label: 'Realtime Sync', value: 'CRDT & WebSocket Rooms' },
      { label: 'Audit Chain', value: 'SHA-256 Event Signatures' },
      { label: 'Edge Database', value: 'D1 SQL (< 15ms D1 SQL latency)' },
      { label: 'Reliability', value: '99.99% Availability SLA' },
    ],
    technologies: ['WebRTC Mesh', 'Yjs CRDT', 'Cloudflare D1', 'WebSockets', 'SHA-256 Audit Log'],
  },
];

export const TechnicalArchitectureGrid: React.FC = () => {
  const { isDark } = useTheme();
  const [selectedTierId, setSelectedTierId] = useState<string>('client');
  const activeTier =
    ARCHITECTURE_TIERS.find((t) => t.id === selectedTierId) || ARCHITECTURE_TIERS[0];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = ARCHITECTURE_TIERS.findIndex((t) => t.id === selectedTierId);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedTierId(ARCHITECTURE_TIERS[(idx + 1) % ARCHITECTURE_TIERS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedTierId(
        ARCHITECTURE_TIERS[(idx - 1 + ARCHITECTURE_TIERS.length) % ARCHITECTURE_TIERS.length].id
      );
    }
  };

  return (
    <section
      id="architecture"
      className={`border-b py-20 sm:py-24 scroll-mt-32 transition-colors duration-200 ${
        isDark
          ? 'border-white/[0.08] bg-[#0D0F13] text-zinc-100'
          : 'border-zinc-200/80 bg-white text-zinc-950'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center mb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-[11px] font-semibold text-zinc-700 dark:border-white/[0.1] dark:bg-zinc-900 dark:text-zinc-300">
            <Layers className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>System Architecture</span>
          </div>
          <h2 className="mt-4 font-heading text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
            Modular Edge Architecture Built for Reliability
          </h2>
          <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            Independent web workspaces, isolated execution sandboxes, Durable Objects classroom
            coordination, and native assessment security.
          </p>
        </div>

        {/* 4 Benchmark Metric Cards */}
        <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-2xl font-bold text-amber-700 sm:text-3xl dark:text-amber-400">
              &lt; 15ms
            </div>
            <div className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-white">
              Edge SQL Latency
            </div>
            <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              Distributed Cloudflare D1 reads near every campus region.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-2xl font-bold text-sky-700 sm:text-3xl dark:text-sky-400">
              16+
            </div>
            <div className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-white">
              Supported Languages
            </div>
            <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              Zero-install sandboxes with &lt;50ms worker overhead.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-2xl font-bold text-indigo-700 sm:text-3xl dark:text-indigo-400">
              SHA-256
            </div>
            <div className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-white">
              Cryptographic Audit
            </div>
            <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              Verifiable event signatures for academic exam integrity.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 dark:border-white/[0.08] dark:bg-[#111216]">
            <div className="font-mono text-2xl font-bold text-emerald-700 sm:text-3xl dark:text-emerald-400">
              99.99%
            </div>
            <div className="mt-1.5 text-xs font-semibold text-zinc-900 dark:text-white">
              Session Resilience
            </div>
            <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
              Offline answer buffers protect submissions on weak Wi-Fi.
            </p>
          </div>
        </div>

        {/* 4-Tier Interactive Architecture Breakdown */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-white/[0.08] dark:bg-[#111216]">
          <div
            role="tablist"
            aria-label="Architecture Layers"
            onKeyDown={handleKeyDown}
            className="grid grid-cols-2 md:grid-cols-4 border-b border-zinc-200 bg-zinc-50 dark:border-white/[0.08] dark:bg-[#161821]"
          >
            {ARCHITECTURE_TIERS.map((tier) => {
              const selected = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  id={`arch-tab-${tier.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`p-4 text-left font-mono transition-colors border-r last:border-r-0 border-zinc-200 dark:border-white/[0.08] cursor-pointer ${
                    selected
                      ? 'bg-white text-zinc-950 font-semibold border-b-2 border-b-amber-600 dark:bg-[#111216] dark:text-white dark:border-b-amber-400'
                      : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 border-b-2 border-b-transparent dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold">{tier.name}</div>
                  <div className="mt-0.5 text-[10.5px] text-zinc-500 truncate dark:text-zinc-400">
                    {tier.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            aria-labelledby={`arch-tab-${activeTier.id}`}
            className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12"
          >
            <div className="min-w-0 lg:col-span-7 space-y-4">
              <h3 className="text-xl font-bold text-zinc-950 sm:text-2xl dark:text-white">
                {activeTier.tagline}
              </h3>
              <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {activeTier.description}
              </p>

              <div>
                <div className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Core Technologies
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeTier.technologies.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-xs text-zinc-700 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-5 font-mono text-xs space-y-3 dark:border-white/[0.08] dark:bg-[#0D0F14]">
              <div className="border-b border-zinc-200 pb-2 text-[10.5px] uppercase tracking-wider text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                Layer Specifications
              </div>
              {activeTier.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-3 border-b border-zinc-200/80 pb-2 last:border-b-0 dark:border-white/[0.06]"
                >
                  <span className="text-zinc-500 dark:text-zinc-400">{spec.label}</span>
                  <span className="font-semibold text-zinc-900 text-right dark:text-zinc-200">
                    {spec.value}
                  </span>
                </div>
              ))}
              <div className="flex items-center gap-1.5 pt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>Verified in Classroom &amp; CI Suites</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
