'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Code2,
  Cpu,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { ThemeProvider } from './ThemeContext';
import { LandingFooter } from './LandingFooter';
import { ClassroomScrollShowcase } from './ClassroomScrollShowcase';
import {
  ArcordBevelFrame,
  ArcordPillLink,
  ArcordRevealBlock,
  ArcordSplitHeading,
  ArcordStringRule,
  ArcordWordReveal,
  SoundTogglePill,
} from './ArcordPrimitives';
import './arcord.css';

export type SuiteSlug = 'classroom' | 'ide' | 'lockdown';

interface SuiteFeatureItem {
  id: string;
  num: string;
  label: string;
  title: string;
  description: string;
  highlights: string[];
  screenshot?: string;
  screenshotAlt?: string;
  hostLabel?: string;
  tagLabel?: string;
}

interface SuiteArchitectureItem {
  title: string;
  detail: string;
}

interface SuiteMetric {
  value: string;
  label: string;
}

interface SuiteInteractiveRole {
  id: string;
  label: string;
  summary: string;
  capabilities: string[];
}

export interface SuiteDeepDiveConfig {
  slug: SuiteSlug;
  suiteIndexLabel: string;
  heroBg: string;
  heroFg: string;
  heroMuted: string;
  heroDarkSurface: boolean;
  title: string;
  subtitle: string;
  categoryMeta: string;
  liveAppHref: string;
  liveAppLabel: string;
  liveAppHost: string;
  liveAppPrefetch?: boolean;
  heroScreenSrc: string;
  heroScreenAlt: string;
  heroScreenTag: string;
  aboutHeading: string;
  aboutLead: string;
  frontLabel: string;
  features: SuiteFeatureItem[];
  interactiveTitle: string;
  interactiveRoles: SuiteInteractiveRole[];
  backHeading: string;
  architectureItems: SuiteArchitectureItem[];
  metrics: SuiteMetric[];
  techSummary: string;
  prevSuite: { slug: SuiteSlug; name: string };
  nextSuite: { slug: SuiteSlug; name: string };
}

export const SUITE_CONFIGS: Record<SuiteSlug, SuiteDeepDiveConfig> = {
  classroom: {
    slug: 'classroom',
    suiteIndexLabel: 'Suite 02 of 03 · Synchronous Education',
    heroBg: '#CBC5BB',
    heroFg: '#161514',
    heroMuted: 'rgba(22, 21, 20, 0.72)',
    heroDarkSurface: false,
    title: 'Classroom.',
    subtitle:
      'Synchronous CS courses, live multi-cursor coding labs, project teams, WebRTC broadcasts, whiteboard diagrams, and rubric grading inside one shared room.',
    categoryMeta: 'Virtual Classroom · Live Synchronized Labs',
    liveAppHref: '/classroom',
    liveAppLabel: 'Enter Classroom Portal',
    liveAppHost: 'cortex.dev/classroom',
    liveAppPrefetch: false,
    heroScreenSrc: '/screenshots/classroom-labs.png',
    heroScreenAlt: 'Cortex Classroom CS 201 Data Structures and Algorithms Project Teams workspace',
    heroScreenTag: 'CS 201 Sync',
    aboutHeading: 'One unified room where live code, video, whiteboard, teams, and grades stay together.',
    aboutLead:
      'Traditional labs force instructors and students to bounce between video calls, local toolchains, chat threads, and separate submission portals. Cortex Classroom binds the editor, broadcast stage, whiteboard, team repositories, and test grader to one deterministic room state.',
    frontLabel: 'In the Classroom',
    features: [
      {
        id: 'project-teams',
        num: '01',
        label: 'Collaborative Cohort Workspaces',
        title: 'Project Teams & Cohort Spaces',
        description:
          'Organize students automatically or manually into project teams with isolated workspaces, cover themes, activity timelines, submission tracking (Forming, Active, Submitted, Completed), and instructor oversight across every course.',
        highlights: [
          'Auto-assigned & manual team rosters',
          'Per-team activity & submission status tracking',
          'Course switcher across CS 201, CS 305 & lab cohorts',
        ],
        screenshot: '/screenshots/classroom-labs.png',
        screenshotAlt: 'Cortex Classroom CS 201 Project Teams view with Team cards and filters',
        hostLabel: 'cortex.dev/classroom/teams',
        tagLabel: 'Cohort Grid',
      },
      {
        id: 'code-studio',
        num: '02',
        label: 'Live Multi-Cursor Coding',
        title: 'Shared Code Studio & 16 Runtimes',
        description:
          'Broadcast instructor templates to an entire hall or toggle live co-editing directly in student buffers. Run Python, C++, Rust, Java, TypeScript, Go, and SQL side by side without local environment issues.',
        highlights: [
          'Live instructor push & per-student follow mode',
          'Synchronized terminal output & stdin runner',
          'Zero conflict between screencast and code focus',
        ],
        screenshot: '/screenshots/ide-workspace.png',
        screenshotAlt: 'Cortex Code Studio multi-language Python execution workspace',
        hostLabel: 'cortex.dev/classroom/studio',
        tagLabel: 'CRDT Studio',
      },
      {
        id: 'stage-whiteboard',
        num: '03',
        label: 'Low-Latency Lecture Hall',
        title: 'WebRTC Stage, Pinning & Whiteboard',
        description:
          'Host low-latency instructor audio/video broadcasts alongside single-active screen sharing and presenter pinning. Sketch pointer trees, memory layouts, and state machines on the synchronized vector whiteboard or step through lecture slides together.',
        highlights: [
          'Deterministic presenter pin & screen arbitration',
          'Shared multi-user vector stroke whiteboard',
          'Synchronized lecture slides & file handouts',
        ],
      },
      {
        id: 'grading-exams',
        num: '04',
        label: 'Evaluation & Academic Integrity',
        title: 'Assignments, Exams & Rubric Grading',
        description:
          'Publish coding assignments with starter files, automated input/output test suites, inline rubric feedback, and exportable course gradebooks. Connect high-stakes exams directly to Cortex Lockdown.',
        highlights: [
          'Automated unit-test submission verification',
          'Instructor rubric builder & inline grade release',
          'One-click transition to proctored exam mode',
        ],
      },
    ],
    interactiveTitle: 'Inspect Room Roles & Permissions',
    interactiveRoles: [
      {
        id: 'instructor',
        label: 'Instructor Controls',
        summary:
          'Drive the session from a unified stage bar: push starter code to all students, pin active screen shares cleanly, publish lab assignments, and review live submissions.',
        capabilities: [
          'Broadcast or inspect any student editor live',
          'Pin presenter screen without multi-share conflict',
          'Publish timed coding labs, exams & rubric weights',
          'Auto-assign project teams & export grade sheets',
        ],
      },
      {
        id: 'student',
        label: 'Student Experience',
        summary:
          'Join via course link with instant runtime readiness—watch the synchronized lecture stage, annotate alongside the whiteboard, test solutions against public cases, and collaborate in team spaces.',
        capabilities: [
          'Zero local IDE setup in any modern browser',
          'Live follow-along buffer or independent scratchpad',
          'Instant team workspace & cover customization',
          'Direct rubric feedback & test result breakdowns',
        ],
      },
      {
        id: 'architecture',
        label: 'Room Sync Guarantee',
        summary:
          'Every classroom session runs against a single Durable Object authority backed by D1 SQL persistence, eliminating stale whiteboard strokes and duplicate screencast states.',
        capabilities: [
          'Normalized session IDs & spoof-safe role validation',
          'Conflict-free WebRTC screen presentation arbitration',
          'Sub-50ms state delta fan-out across participants',
          'ZIP lecture bundle export for offline study',
        ],
      },
    ],
    backHeading: 'Behind the room, an isolated state graph that never drops student work.',
    architectureItems: [
      {
        title: 'Authoritative Room Coordinator',
        detail:
          'One isolated Cloudflare Durable Object serializes presenter locks, chat, raise-hand queues, and whiteboard stroke logs so late joiners catch up instantaneously.',
      },
      {
        title: 'D1 Relational Persistence',
        detail:
          'Course rosters, project team memberships, assignment specs, and rubric grades query from edge SQLite under 15ms without cold-start pools.',
      },
      {
        title: 'Verified Realtime Mesh',
        detail:
          'Hardened presenter arbitration prevents competing screen streams, pairs cleanly with Monaco split-view during live lectures, and passes end-to-end Classroom verification suites.',
      },
    ],
    metrics: [
      { value: '16+', label: 'Live runtimes in room studio' },
      { value: '<50ms', label: 'Edge room dispatch & sync' },
      { value: '5', label: 'Unified lab modules per room' },
    ],
    techSummary:
      'Built on Next.js App Router, Cloudflare Workers, Durable Objects, D1 SQLite, WebRTC peer mesh, and isolated worker execution.',
    prevSuite: { slug: 'ide', name: 'Cortex Cloud IDE' },
    nextSuite: { slug: 'lockdown', name: 'Exam Lockdown' },
  },
  ide: {
    slug: 'ide',
    suiteIndexLabel: 'Suite 01 of 03 · Developer Workspace',
    heroBg: '#161311',
    heroFg: '#F4F2EE',
    heroMuted: 'rgba(244, 242, 238, 0.72)',
    heroDarkSurface: true,
    title: 'Cloud IDE.',
    subtitle:
      'High-speed cloud development with Monaco IntelliSense, step debugger, SQL relational viewer, interactive shell, and optional local WebGPU AI assistance.',
    categoryMeta: 'Developer Workspace · 16 Runtimes',
    liveAppHref: '/ide',
    liveAppLabel: 'Launch Cloud IDE',
    liveAppHost: 'cortex.dev/ide',
    heroScreenSrc: '/screenshots/ide-workspace.png',
    heroScreenAlt: 'Cortex Cloud IDE Monaco Python workspace, explorer, and stdout console',
    heroScreenTag: 'Monaco Cloud',
    aboutHeading: 'Write, step-debug, benchmark, and visualize data structures in one browser tab.',
    aboutLead:
      'Engineered to eliminate local compiler friction for students and engineers alike. Open Python 3.14, C++23, Rust, Go, TypeScript, Java, or in-browser SQLite in milliseconds.',
    frontLabel: 'Inside the IDE',
    features: [
      {
        id: 'monaco-editor',
        num: '01',
        label: 'Intelligent Workspace',
        title: 'Multi-File Explorer & Monaco Engine',
        description:
          'Navigate multi-file projects, switch languages instantaneously, format buffers, and inspect execution state with desktop-grade keyboard shortcuts (`Ctrl+Enter` to run) and theme presets.',
        highlights: [
          '16+ compiled, interpreted & SQL runtimes',
          'Multi-tab file management & instant scratchpads',
          'Clean separation of output, terminal & stdin streams',
        ],
        screenshot: '/screenshots/ide-workspace.png',
        screenshotAlt: 'Cortex Cloud IDE multi-file Monaco workspace',
        hostLabel: 'cortex.dev/ide',
        tagLabel: 'Workspace',
      },
      {
        id: 'debugger-sql',
        num: '02',
        label: 'Inspection & Algorithms',
        title: 'Step Debugger, SQL Tables & Visualizer',
        description:
          'Trace variable frames line-by-line, inspect query tables in the isolated client SQL sandbox, and render live algorithm state visualizations directly beside your code.',
        highlights: [
          'Safe sandboxed SQL reset, schema & table inspection',
          'Interactive execution trace visualizer',
          'Local WebGPU / WASM AI inline & chat assistant (opt-in)',
        ],
      },
    ],
    interactiveTitle: 'Runtime Execution Paths',
    interactiveRoles: [
      {
        id: 'edge-runner',
        label: 'Sub-50ms Edge Execution',
        summary:
          'Compiled and scripted languages execute cleanly inside hardened resource boundaries with deterministic stdout, stderr, timing, and memory metrics.',
        capabilities: [
          'Strict CPU & memory caps per run',
          'Sanitized file paths & multi-tab isolation',
          'Instant Ctrl+Enter & custom stdin pipelines',
        ],
      },
      {
        id: 'client-wasm',
        label: 'Zero-Cost Browser Sandboxes',
        summary:
          'Python, SQLite, and client WebGPU AI assistants run directly inside isolated Web Workers without waiting on remote GPU queues.',
        capabilities: [
          'Client-side SQL relational sandbox',
          'Lazy-initialized WebGPU / WASM inference',
          'Zero startup overhead until explicitly enabled',
        ],
      },
    ],
    backHeading: 'Hardened compiler routing paired with client Web Worker sandboxes.',
    architectureItems: [
      {
        title: 'Hardened Execution Boundaries',
        detail:
          'ReDoS-proof language detection, sanitized file identifiers, and strict runtime limits protect every execution endpoint.',
      },
      {
        title: 'Decoupled Route Isolation',
        detail:
          'The `/ide` workspace stays independent of classroom A/V and lockdown kiosk code so editor bundles load fast everywhere.',
      },
    ],
    metrics: [
      { value: '16+', label: 'Supported runtimes & languages' },
      { value: '<50ms', label: 'Worker dispatch cold-start' },
      { value: '0', label: 'Local toolchain installs required' },
    ],
    techSummary:
      'Monaco Editor, isolated Web Workers, client SQL sandbox, and hardened Judge0/Edge runtime routing.',
    prevSuite: { slug: 'lockdown', name: 'Exam Lockdown' },
    nextSuite: { slug: 'classroom', name: 'Virtual Classroom' },
  },
  lockdown: {
    slug: 'lockdown',
    suiteIndexLabel: 'Suite 03 of 03 · Proctored Assessment',
    heroBg: '#173C46',
    heroFg: '#FBF1E4',
    heroMuted: 'rgba(251, 241, 228, 0.80)',
    heroDarkSurface: true,
    title: 'Lockdown.',
    subtitle:
      'Controlled technical examinations powered by native Windows display affinity exclusion, low-level key interception, 10s offline recovery buffers, and signed integrity trails.',
    categoryMeta: 'Exam Lockdown · Kiosk Security',
    liveAppHref: '/lockdown',
    liveAppLabel: 'Open Lockdown Portal',
    liveAppHost: 'cortex.dev/lockdown',
    heroScreenSrc: '/screenshots/lockdown-kiosk.png',
    heroScreenAlt: 'Cortex Lockdown Browser Candidate Examination Launch Station and anti-cheat simulator',
    heroScreenTag: 'Kiosk Guard',
    aboutHeading: 'High-stakes technical exams that enforce integrity without losing candidate work.',
    aboutLead:
      'Whether delivered via the native Windows Win32/WebView2 Kiosk Client or the hardened browser workspace, every keystroke stays resilient against accidental network drops while blocking external capture and shortcuts.',
    frontLabel: 'Security Guarantees',
    features: [
      {
        id: 'kiosk-engine',
        num: '01',
        label: 'OS-Level Isolation',
        title: 'Display Exclusion & Hook Enforcement',
        description:
          'Native `WDA_EXCLUDEFROMCAPTURE` display affinity blacks out screen capture tools on the exam window, while low-level hooks block Alt+Tab, PrintScreen, and background task switching.',
        highlights: [
          'Native Windows Win32 display affinity protection',
          'WH_KEYBOARD_LL shortcut interception',
          'Signed telemetry trail & 1,500ms process watchdog',
        ],
        screenshot: '/screenshots/lockdown-kiosk.png',
        screenshotAlt: 'Cortex Lockdown exam launch station and security simulator',
        hostLabel: 'cortex.dev/lockdown',
        tagLabel: 'Win32 Guard',
      },
      {
        id: 'recovery-buffer',
        num: '02',
        label: 'Zero-Loss Resilience',
        title: '10-Second Offline Candidate Recovery',
        description:
          'Rolling client recovery snapshots preserve candidate code across momentary Wi-Fi drops and resynchronize automatically without resetting exam timers or triggering false violations.',
        highlights: [
          '10-second rolling encrypted local recovery state',
          'Automatic exam token verification',
          'Verifiable submission hashes & audit logs',
        ],
      },
    ],
    interactiveTitle: 'Defense & Recovery Subsystems',
    interactiveRoles: [
      {
        id: 'native-client',
        label: 'Native Windows Kiosk',
        summary:
          'Borderless WebView2 container with hardware display affinity, low-level shortcut hooks, and Safe Exam Browser header validation.',
        capabilities: [
          'Windows 10/11 x64 lightweight installer',
          'Framebuffer screenshot & recorder exclusion',
          'Deterministic clean exit upon exam hand-in',
        ],
      },
      {
        id: 'web-workspace',
        label: 'Zero-Install Exam Workspace',
        summary:
          'Focused in-browser examination container with fullscreen visibility tracking, copy/paste policy enforcement, and signed activity journals.',
        capabilities: [
          'Access-code gated candidate launch station',
          'Real-time visibility & focus audit events',
          'Isolated examination workspace bundle',
        ],
      },
    ],
    backHeading: 'Zero-trust integrity verification without heavy IDE runtime bloat.',
    architectureItems: [
      {
        title: 'Isolated Security Surface',
        detail:
          'Decoupled from heavy editor dependencies so assessment pages load instantaneously under university exam hall spikes.',
      },
      {
        title: 'Signed Audit Trail',
        detail:
          'Every kiosk event (`CAPTURE_ATTEMPT`, `SHORTCUT_BLOCK`, `OFFLINE_BUFFER`) logs cleanly for post-exam instructor review.',
      },
    ],
    metrics: [
      { value: '10s', label: 'Offline candidate recovery window' },
      { value: '1.5s', label: 'Process watchdog verification' },
      { value: 'Win x64', label: 'Native Kiosk + Web Workspace' },
    ],
    techSummary:
      'Windows Win32 / WebView2 native kiosk host paired with Cloudflare-verified assessment endpoints.',
    prevSuite: { slug: 'classroom', name: 'Virtual Classroom' },
    nextSuite: { slug: 'ide', name: 'Cortex Cloud IDE' },
  },
};

export const ArcordSuiteDeepDive: React.FC<{ slug: SuiteSlug }> = ({ slug }) => {
  const cfg = SUITE_CONFIGS[slug];
  const [selectedRoleId, setSelectedRoleId] = useState(cfg.interactiveRoles[0].id);
  const selectedRole =
    cfg.interactiveRoles.find((r) => r.id === selectedRoleId) ?? cfg.interactiveRoles[0];

  return (
    <ThemeProvider>
      <div className="arcord-root min-h-screen bg-[#FFFFFF] text-[#0B0B0B] selection:bg-[#0B0B0B] selection:text-white">
        {/* Compact Arcord Top Case-Study Bar */}
        <header
          className={`fixed top-0 left-0 right-0 z-50 border-b backdrop-blur-md transition-colors ${
            cfg.heroDarkSurface
              ? 'border-[rgba(244,242,238,0.14)] bg-[#121010]/85 text-[#F4F2EE]'
              : 'border-[#0B0B0B]/10 bg-[#CBC5BB]/85 text-[#0B0B0B]'
          }`}
        >
          <div className="mx-auto flex h-16 md:h-20 max-w-[1440px] items-center justify-between px-6 sm:px-8 lg:px-12">
            <Link
              href="/#top"
              className="arcord-u inline-flex items-center gap-2 text-[14.5px] font-medium"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to platform</span>
            </Link>

            <nav aria-label="Suites" className="hidden md:flex items-center gap-7 text-[14.5px]">
              <Link
                href="/suites/ide"
                aria-current={slug === 'ide' ? 'page' : undefined}
                className="arcord-u"
              >
                Cloud IDE
              </Link>
              <Link
                href="/suites/classroom"
                aria-current={slug === 'classroom' ? 'page' : undefined}
                className="arcord-u"
              >
                Classroom
              </Link>
              <Link
                href="/suites/lockdown"
                aria-current={slug === 'lockdown' ? 'page' : undefined}
                className="arcord-u"
              >
                Lockdown
              </Link>
            </nav>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block">
                <SoundTogglePill tone={cfg.heroDarkSurface ? 'dark' : 'stone'} />
              </div>
              <ArcordPillLink
                href={cfg.liveAppHref}
                prefetch={cfg.liveAppPrefetch}
                variant={cfg.heroDarkSurface ? 'inverted' : 'ink'}
                className="!px-4 !py-2.5 !text-[13.5px]"
              >
                {cfg.liveAppLabel}
              </ArcordPillLink>
            </div>
          </div>
        </header>

        <main id="main-content" className="relative z-[2]">
          {/* Section 1: Suite Showcase Hero (Matches Hero Beat Backdrop Surface) */}
          <section
            style={{ backgroundColor: cfg.heroBg, color: cfg.heroFg }}
            className="pt-28 pb-16 sm:pt-36 sm:pb-24 lg:pt-40 lg:pb-28"
          >
            <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                <div className="lg:col-span-6 space-y-6">
                  <div className="text-[13px] font-medium" style={{ color: cfg.heroMuted }}>
                    {cfg.suiteIndexLabel}
                  </div>
                  <ArcordSplitHeading
                    as="h1"
                    immediate
                    lines={[cfg.title]}
                    className="arcord-display-xl"
                  />
                  <p className="arcord-lead max-w-xl" style={{ color: cfg.heroMuted }}>
                    {cfg.subtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-[14.5px]" style={{ color: cfg.heroMuted }}>
                    <span>{cfg.categoryMeta}</span>
                    <span aria-hidden="true">·</span>
                    <Link
                      href={cfg.liveAppHref}
                      prefetch={cfg.liveAppPrefetch}
                      className="arcord-u arcord-u-static inline-flex items-center gap-1 font-medium"
                      style={{ color: cfg.heroFg }}
                    >
                      <span>{cfg.liveAppHost}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <ArcordPillLink
                      href={cfg.liveAppHref}
                      prefetch={cfg.liveAppPrefetch}
                      variant={cfg.heroDarkSurface ? 'inverted' : 'ink'}
                    >
                      {cfg.liveAppLabel}
                    </ArcordPillLink>
                    <a
                      href={slug === 'classroom' ? '#classroom-walkthrough' : '#suite-features'}
                      className="arcord-u inline-flex items-center gap-1.5 text-[15px] font-medium"
                      style={{ color: cfg.heroFg }}
                    >
                      <span>{slug === 'classroom' ? 'Scroll 9 workflow modules' : 'Explore features'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <ArcordBevelFrame rotX={1.0} rotY={-1.5} rotZ={0}>
                    <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.12)] bg-[#161412] px-4 py-2.5 text-[11px] font-mono">
                      <span className="text-[#A49F98]">{cfg.liveAppHost}</span>
                      <span className="text-[#8BC79A]">{cfg.heroScreenTag}</span>
                    </div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#101010]">
                      <img
                        src={cfg.heroScreenSrc}
                        alt={cfg.heroScreenAlt}
                        width={2560}
                        height={1600}
                        decoding="sync"
                        loading="eager"
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                  </ArcordBevelFrame>
                </div>
              </div>
            </div>
          </section>

          {/* Section 2: Editorial Overview (Paper White) */}
          <section className="bg-[#FFFFFF] py-16 sm:py-24 text-[#0B0B0B]">
            <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-3">
                  <span className="arcord-label text-[#6F6A64]">About</span>
                </div>
                <div className="lg:col-span-9 space-y-6">
                  <ArcordSplitHeading
                    as="h2"
                    lines={[cfg.aboutHeading]}
                    className="arcord-display-m text-[#0B0B0B]"
                  />
                  <ArcordWordReveal
                    as="p"
                    text={cfg.aboutLead}
                    className="arcord-body text-[#45413C] max-w-2xl"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Front — Classroom Interactive 9-Slide Scroll Showcase OR Standard Feature Breakdown */}
          {slug === 'classroom' ? (
            <ClassroomScrollShowcase />
          ) : (
            <section id="suite-features" className="bg-[#FFFFFF] pb-14 text-[#0B0B0B] scroll-mt-20">
              <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
                <ArcordStringRule noteIndex={0} baseFreq={261.63} tone="light" />
                <div className="py-10 flex items-center justify-between">
                  <span className="arcord-label text-[#6F6A64]">{cfg.frontLabel}</span>
                  <span className="text-[12.5px] font-mono text-[#6F6A64]">
                    {cfg.features.length} Core Modules
                  </span>
                </div>

                <div className="space-y-14">
                  {cfg.features.map((feat, idx) => (
                    <React.Fragment key={feat.id}>
                      <ArcordRevealBlock delayMs={idx * 45}>
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                          <div className={feat.screenshot ? 'lg:col-span-6 space-y-4' : 'lg:col-span-12 space-y-4'}>
                            <div className="flex items-center gap-2 text-[13px] font-mono text-[#6F6A64]">
                              <span>{feat.num}</span>
                              <span>·</span>
                              <span>{feat.label}</span>
                            </div>
                            <h3 className="arcord-display-m text-[#0B0B0B]">{feat.title}</h3>
                            <p className="arcord-body text-[#45413C] max-w-xl">{feat.description}</p>
                            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 text-[14px] text-[#0B0B0B]">
                              {feat.highlights.map((h) => (
                                <li key={h} className="flex items-start gap-2">
                                  <CheckCircle2 className="h-4 w-4 text-[#0B0B0B] mt-0.5 shrink-0" />
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {feat.screenshot && (
                            <div className="lg:col-span-6">
                              <div className="overflow-hidden rounded-[18px] border border-[#E3E1DD] bg-[#121010] shadow-xl">
                                <div className="flex items-center justify-between border-b border-[rgba(244,242,238,0.1)] px-4 py-2 text-[11px] font-mono text-[#A49F98]">
                                  <span>{feat.hostLabel}</span>
                                  <span className="text-[#8BC79A]">{feat.tagLabel}</span>
                                </div>
                                <img
                                  src={feat.screenshot}
                                  alt={feat.screenshotAlt ?? feat.title}
                                  className="aspect-[16/10] w-full object-cover object-top"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </ArcordRevealBlock>
                      <ArcordStringRule noteIndex={idx + 1} baseFreq={293.66 + idx * 33} tone="light" />
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* Shared Interactive Role / Subsystem Inspector */}
          <section className="bg-[#FFFFFF] pb-16 sm:pb-24 text-[#0B0B0B]">
            <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
              <div className="rounded-[24px] border border-[#E3E1DD] bg-[#F2F1EE] p-6 sm:p-10 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[12.5px] font-mono text-[#6F6A64] uppercase tracking-wider">
                        Interactive Walkthrough
                      </div>
                      <h3 className="text-[24px] font-medium tracking-[-0.025em] text-[#0B0B0B]">
                        {cfg.interactiveTitle}
                      </h3>
                    </div>

                    <div role="tablist" aria-label={cfg.interactiveTitle} className="flex flex-wrap gap-2">
                      {cfg.interactiveRoles.map((role) => {
                        const selected = role.id === selectedRole.id;
                        return (
                          <button
                            key={role.id}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            onClick={() => setSelectedRoleId(role.id)}
                            className={`rounded-full px-4 py-2 text-[13px] font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#0B0B0B] text-white'
                                : 'bg-white text-[#45413C] border border-[#D9D6D0] hover:text-[#0B0B0B]'
                            }`}
                          >
                            {role.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <p className="lg:col-span-5 text-[16px] text-[#45413C] leading-relaxed">
                      {selectedRole.summary}
                    </p>
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedRole.capabilities.map((cap) => (
                        <div
                          key={cap}
                          className="rounded-xl border border-[#D9D6D0] bg-white px-4 py-3 text-[13.5px] font-medium text-[#0B0B0B] flex items-start gap-2.5"
                        >
                          <Code2 className="h-4 w-4 text-[#0B0B0B] mt-0.5 shrink-0" />
                          <span>{cap}</span>
                        </div>
                      ))}
                    </div>
                  </div>
              </div>
            </div>
          </section>

          {/* Section 4: Back — Engineering Architecture (Night #121010) */}
          <section className="bg-[#121010] text-[#F4F2EE] py-20 sm:py-28">
            <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 space-y-12">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-3">
                  <span className="arcord-label text-[#A49F98]">Back · Engineering</span>
                </div>
                <div className="lg:col-span-9">
                  <ArcordSplitHeading
                    as="h2"
                    lines={[cfg.backHeading]}
                    className="arcord-display-l text-[#F4F2EE]"
                  />
                </div>
              </div>

              <ArcordStringRule noteIndex={0} baseFreq={196.0} tone="dark" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 py-4">
                {cfg.architectureItems.map((item, idx) => (
                  <div key={item.title} className="space-y-3">
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(244,242,238,0.18)] text-[#FFC58C]">
                      {idx === 0 ? (
                        <Layers className="h-4 w-4" />
                      ) : idx === 1 ? (
                        <Cpu className="h-4 w-4" />
                      ) : (
                        <ShieldCheck className="h-4 w-4" />
                      )}
                    </div>
                    <h3 className="text-[20px] font-medium text-[#F4F2EE]">{item.title}</h3>
                    <p className="text-[15px] text-[#A49F98] leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
              <ArcordStringRule noteIndex={1} baseFreq={220.0} tone="dark" />

              {/* Metrics + Pagination Ending */}
              <div className="pt-8 space-y-10">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
                  {cfg.metrics.map((m) => (
                    <div key={m.label} className="space-y-1">
                      <div className="arcord-display-xl text-[#F4F2EE]">{m.value}</div>
                      <div className="text-[14px] text-[#A49F98]">{m.label}</div>
                    </div>
                  ))}
                </div>

                <p className="text-[15px] text-[#A49F98] max-w-2xl">{cfg.techSummary}</p>

                <div className="flex flex-wrap items-center gap-5">
                  <ArcordPillLink
                    href={cfg.liveAppHref}
                    prefetch={cfg.liveAppPrefetch}
                    variant="inverted"
                  >
                    {cfg.liveAppLabel}
                  </ArcordPillLink>
                  <Link href="/#top" className="arcord-u text-[15px] text-[#F4F2EE]">
                    Back to overview
                  </Link>
                </div>

                <div className="border-t border-[rgba(244,242,238,0.14)] pt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <Link
                    href={`/suites/${cfg.prevSuite.slug}`}
                    className="group space-y-1 text-left"
                  >
                    <div className="text-[12.5px] text-[#A49F98]">Previous suite</div>
                    <div className="arcord-display-m text-[#F4F2EE] group-hover:text-[#E2D4BE] transition-colors inline-flex items-center gap-2">
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                      <span>{cfg.prevSuite.name}</span>
                    </div>
                  </Link>
                  <Link
                    href={`/suites/${cfg.nextSuite.slug}`}
                    className="group space-y-1 sm:text-right"
                  >
                    <div className="text-[12.5px] text-[#A49F98]">Next suite</div>
                    <div className="arcord-display-m text-[#F4F2EE] group-hover:text-[#E2D4BE] transition-colors inline-flex items-center gap-2 sm:justify-end">
                      <span>{cfg.nextSuite.name}</span>
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </main>

        <LandingFooter />
      </div>
    </ThemeProvider>
  );
};
