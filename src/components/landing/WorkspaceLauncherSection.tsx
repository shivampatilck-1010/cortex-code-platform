'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, RotateCcw } from 'lucide-react';
import {
  ArcordPillLink,
  ArcordRevealBlock,
  ArcordSplitHeading,
  ArcordStringRule,
  ArcordWordReveal,
} from './ArcordPrimitives';
import { useTheme } from './ThemeContext';

type RoleChoice = 'student' | 'instructor' | 'proctor';
type SuiteChoice = 'ide' | 'classroom' | 'lockdown' | 'practice';

const ROLE_OPTIONS: { id: RoleChoice; title: string; subtitle: string }[] = [
  {
    id: 'student',
    title: 'Student or Developer',
    subtitle: 'Solve challenges, follow live lectures, or compile across 16 languages',
  },
  {
    id: 'instructor',
    title: 'Instructor or TA',
    subtitle: 'Broadcast live code buffers, whiteboards, and auto-graded lab assignments',
  },
  {
    id: 'proctor',
    title: 'Exam Coordinator',
    subtitle: 'Configure kiosk lockdown, SEB headers, and tamper-evident audit logs',
  },
];

const SUITE_OPTIONS: {
  id: SuiteChoice;
  title: string;
  subtitle: string;
  href: string;
  prefetch?: boolean;
  recommendedFor: RoleChoice[];
}[] = [
  {
    id: 'ide',
    title: 'Cloud IDE — Python, C++, Rust & TS',
    subtitle: 'Instant Monaco editor, step debugger, SQL table viewer & interactive shell',
    href: '/ide',
    recommendedFor: ['student'],
  },
  {
    id: 'classroom',
    title: 'Virtual CS Classroom & Labs',
    subtitle: 'Shared CRDT code rooms, WebRTC stage, live polls & rubric grading',
    href: '/classroom',
    prefetch: false,
    recommendedFor: ['instructor', 'student'],
  },
  {
    id: 'lockdown',
    title: 'Lockdown Exam Workspace',
    subtitle: 'Hardware capture block, shortcut guard & offline answer recovery',
    href: '/lockdown/workspace',
    recommendedFor: ['proctor'],
  },
  {
    id: 'practice',
    title: 'DSA Practice & Guided Courses',
    subtitle: 'Curated interview challenges, automated test verification & tutorials',
    href: '/challenges',
    recommendedFor: ['student'],
  },
];

export const WorkspaceLauncherSection: React.FC = () => {
  const { playChordNote, playChordStrum } = useTheme();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedRole, setSelectedRole] = useState<RoleChoice | null>(null);
  const [selectedSuite, setSelectedSuite] = useState<SuiteChoice | null>(null);
  const [liveTime, setLiveTime] = useState<string>('Active Now');

  useEffect(() => {
    const updateTime = () => {
      try {
        const now = new Date();
        setLiveTime(
          now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      } catch {
        setLiveTime('Active Now');
      }
    };
    updateTime();
    const id = setInterval(updateTime, 1000);
    return () => clearInterval(id);
  }, []);

  const chosenRoleObj = ROLE_OPTIONS.find((r) => r.id === selectedRole) ?? ROLE_OPTIONS[0];
  const chosenSuiteObj = SUITE_OPTIONS.find((s) => s.id === selectedSuite) ?? SUITE_OPTIONS[0];

  const handleSelectRole = (role: RoleChoice, idx: number) => {
    playChordNote(idx, 0.52, 0.45, -0.2);
    setSelectedRole(role);
    window.setTimeout(() => setStep(2), 260);
  };

  const handleSelectSuite = (suite: SuiteChoice) => {
    playChordStrum(1, 0.48, 1);
    setSelectedSuite(suite);
    window.setTimeout(() => setStep(3), 260);
  };

  const handleReset = () => {
    setSelectedRole(null);
    setSelectedSuite(null);
    setStep(1);
  };

  const arcOffset = step === 1 ? 174 : step === 2 ? 87 : 0;

  return (
    <section
      id="contatti"
      aria-label="Interactive Workspace Launcher"
      className="relative bg-transparent text-[#F4F2EE] py-20 sm:py-28 lg:py-32 scroll-mt-40 overflow-hidden"
    >
      <div className="arcord-grain-night pointer-events-none absolute inset-0" aria-hidden="true" />

      <div className="relative z-10 mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        <ArcordRevealBlock className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-12 sm:pb-16 border-b border-[rgba(244,242,238,0.14)] items-end">
          <div className="lg:col-span-8 space-y-5">
            <div className="inline-flex flex-wrap items-center gap-2.5 text-[13.5px] text-[#A49F98]">
              <span className="arcord-beacon h-2.5 w-2.5 rounded-full bg-[#8BC79A]" />
              <span>16 Edge Runtimes Online · Zero Install Required · {liveTime}</span>
            </div>

            <ArcordSplitHeading
              as="h2"
              lines={['Launch your', 'workspace.']}
              className="arcord-display-l text-[#F4F2EE]"
            />

            <ArcordWordReveal
              as="p"
              text="Three steps. Pick your workflow and jump straight into the Cloud IDE, Virtual Classroom, or Lockdown Exam Engine."
              baseDelayMs={90}
              className="arcord-lead max-w-2xl text-[#A49F98]"
            />
          </div>

          <div className="lg:col-span-4 flex items-end justify-between lg:justify-end gap-6">
            <div className="text-left lg:text-right">
              <div className="font-mono text-[12px] uppercase tracking-wider text-[#A49F98]">
                Configuration
              </div>
              <div className="mt-1 text-2xl font-medium text-[#F4F2EE]">Step {step} of 3</div>
            </div>

            <svg
              viewBox="0 0 168 114"
              className="h-20 w-28 sm:h-24 sm:w-36 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M 18 98 C 18 32, 150 32, 150 98"
                fill="none"
                stroke="rgba(244, 242, 238, 0.16)"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                d="M 18 98 C 18 32, 150 32, 150 98"
                fill="none"
                stroke="#F4F2EE"
                strokeWidth="5"
                strokeLinecap="round"
                style={{
                  strokeDasharray: 262,
                  strokeDashoffset: arcOffset,
                  transition: 'stroke-dashoffset 0.55s cubic-bezier(0.2, 0.7, 0.2, 1)',
                }}
              />
            </svg>
          </div>
        </ArcordRevealBlock>

        <div className="flex flex-wrap items-center justify-between gap-4 py-6">
          <div key={`step-q-${step}`} className="text-[15px] font-medium text-[#FFC58C] overflow-hidden">
            <ArcordWordReveal
              as="span"
              immediate
              text={
                step === 1
                  ? '1. How will you use Cortex today?'
                  : step === 2
                    ? '2. Which workspace environment do you need?'
                    : '3. Ready to launch directly into your environment'
              }
            />
          </div>

          {step > 1 && (
            <div className="flex items-center gap-4 text-[14px]">
              <button
                type="button"
                onClick={() => setStep(step === 3 ? 2 : 1)}
                className="inline-flex items-center gap-1.5 text-[#A49F98] hover:text-[#F4F2EE] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-[#A49F98] hover:text-[#F4F2EE] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Start over</span>
              </button>
            </div>
          )}
        </div>

        <ArcordStringRule noteIndex={0} baseFreq={261.63} tone="dark" />

        {step === 1 && (
          <div key="step-1" className="arcord-hero-enter">
            {ROLE_OPTIONS.map((opt, idx) => {
              const checked = selectedRole === opt.id;
              return (
                <React.Fragment key={opt.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => handleSelectRole(opt.id, idx)}
                    className="arcord-opt group w-full min-h-[88px] py-5 sm:py-6 text-left flex flex-wrap items-center justify-between gap-4 cursor-pointer bg-transparent"
                  >
                    <div className="min-w-0 space-y-1">
                      <span className="arcord-opt-label">{opt.title}</span>
                      <div className="text-[14.5px] text-[#8E8983] transition-colors group-hover:text-[#A49F98]">
                        {opt.subtitle}
                      </div>
                    </div>
                    <svg
                      viewBox="0 0 28 28"
                      className={`h-7 w-7 shrink-0 transition-opacity duration-200 ${
                        checked ? 'opacity-100' : 'opacity-0 group-hover:opacity-45'
                      }`}
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 14.5L11 20.5L23 8"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pathLength={1}
                        className={checked ? 'arcord-check-draw' : undefined}
                      />
                    </svg>
                  </button>
                  <ArcordStringRule noteIndex={idx + 1} baseFreq={220 - idx * 25} tone="dark" />
                </React.Fragment>
              );
            })}

            <div className="pt-8">
              <button
                type="button"
                onClick={() => {
                  if (!selectedRole) setSelectedRole('student');
                  playChordNote(0, 0.5, 0.5, 0);
                  setStep(2);
                }}
                className="arcord-pill arcord-pill-inverted cursor-pointer"
              >
                <span>Next</span>
                <ArrowUpRight className="arcord-arrow h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="step-2" className="arcord-hero-enter">
            {SUITE_OPTIONS.map((suite, idx) => {
              const isRec = selectedRole ? suite.recommendedFor.includes(selectedRole) : false;
              const checked = selectedSuite === suite.id;
              return (
                <React.Fragment key={suite.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => handleSelectSuite(suite.id)}
                    className="arcord-opt group w-full min-h-[88px] py-5 sm:py-6 text-left flex flex-wrap items-center justify-between gap-4 cursor-pointer bg-transparent"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="arcord-opt-label">{suite.title}</span>
                        {isRec && (
                          <span className="rounded-full bg-[#8BC79A]/15 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#8BC79A]">
                            Recommended
                          </span>
                        )}
                      </div>
                      <div className="text-[14.5px] text-[#8E8983] transition-colors group-hover:text-[#A49F98]">
                        {suite.subtitle}
                      </div>
                    </div>
                    <svg
                      viewBox="0 0 28 28"
                      className={`h-7 w-7 shrink-0 transition-opacity duration-200 ${
                        checked ? 'opacity-100' : 'opacity-0 group-hover:opacity-45'
                      }`}
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 14.5L11 20.5L23 8"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pathLength={1}
                        className={checked ? 'arcord-check-draw' : undefined}
                      />
                    </svg>
                  </button>
                  <ArcordStringRule noteIndex={idx + 1} baseFreq={293.66 - idx * 30} tone="dark" />
                </React.Fragment>
              );
            })}

            <div className="pt-8">
              <button
                type="button"
                onClick={() => {
                  if (!selectedSuite) setSelectedSuite('ide');
                  playChordStrum(1, 0.48, 1);
                  setStep(3);
                }}
                className="arcord-pill arcord-pill-inverted cursor-pointer"
              >
                <span>Next</span>
                <ArrowUpRight className="arcord-arrow h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div key="step-3" className="mt-4 rounded-[22px] border border-[rgba(244,242,238,0.2)] bg-[#1C1916] p-6 sm:p-10 arcord-hero-enter">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#8BC79A]/15 px-3 py-1 font-mono text-[12px] text-[#8BC79A]">
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
                    <path
                      d="M4 10.5L8.2 14.5L16.5 6"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={1}
                      className="arcord-check-draw"
                    />
                  </svg>
                  <span>Workspace Configuration Ready</span>
                </div>

                <h3 className="arcord-display-m text-[#F4F2EE]">{chosenSuiteObj.title}</h3>
                <p className="arcord-body text-[#A49F98]">
                  Prepared for{' '}
                  <strong className="text-[#F4F2EE] font-medium">{chosenRoleObj.title}</strong>.
                  Route target:{' '}
                  <code className="rounded bg-[#121010] px-2 py-0.5 font-mono text-[13px] text-[#FFC58C]">
                    {chosenSuiteObj.href}
                  </code>
                </p>
              </div>

              <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                <ArcordPillLink
                  href={chosenSuiteObj.href}
                  prefetch={chosenSuiteObj.prefetch}
                  variant="inverted"
                >
                  Open Environment
                </ArcordPillLink>
              </div>
            </div>
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 text-[14px] text-[#A49F98]">
          <span>Prefer direct routes?</span>
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/ide" className="arcord-u text-[#F4F2EE]">
              /ide Cloud IDE
            </Link>
            <Link href="/classroom" prefetch={false} className="arcord-u text-[#F4F2EE]">
              /classroom Portal
            </Link>
            <Link href="/lockdown" className="arcord-u text-[#F4F2EE]">
              /lockdown Kiosk
            </Link>
            <Link href="/learn" className="arcord-u text-[#F4F2EE]">
              /learn Courses
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
