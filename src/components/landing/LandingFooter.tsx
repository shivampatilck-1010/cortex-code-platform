'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';
import { useTheme } from './ThemeContext';

export const LandingFooter: React.FC = () => {
  const { isDark } = useTheme();
  const [logoError, setLogoError] = useState(false);

  return (
    <footer
      className={`py-16 transition-colors duration-200 ${
        isDark ? 'bg-[#0B0C0E] text-zinc-400' : 'bg-[#FAFAFA] text-zinc-600'
      }`}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Focused Institutional CTA Banner */}
        <div className="mb-14 flex flex-col items-start justify-between gap-6 rounded-2xl border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center sm:p-8 dark:border-white/[0.08] dark:bg-[#111216]">
          <div className="max-w-xl space-y-1.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Get Started Instantly
            </div>
            <h2 className="font-heading text-2xl font-bold tracking-tight text-zinc-950 dark:text-white">
              Ready to code, teach, or administer an exam?
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Open the cloud IDE with zero installation or launch a collaborative classroom room.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/classroom"
              prefetch={false}
              className="inline-flex h-10 items-center rounded-lg border border-zinc-300 bg-white px-4 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors"
            >
              Classroom Portal
            </Link>
            <Link
              href="/ide"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              <span>Launch Cloud IDE</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Navigation Directory */}
        <div className="grid grid-cols-2 gap-8 pb-12 sm:grid-cols-4 lg:grid-cols-5">
          <div className="col-span-2 sm:col-span-4 lg:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-200 bg-white dark:border-white/10 dark:bg-zinc-900">
                {logoError ? (
                  <span className="font-mono text-[11px] font-bold text-amber-600">CX</span>
                ) : (
                  <img
                    src="/brand/cortex-emblem.png"
                    alt=""
                    className="h-4 w-4 object-contain"
                    onError={() => setLogoError(true)}
                  />
                )}
              </div>
              <span className="text-sm font-semibold text-zinc-950 dark:text-white">
                Cortex Platform
              </span>
            </div>
            <p className="max-w-xs text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Unified browser developer workspace, virtual computer science classrooms, and
              tamper-resistant coding assessments.
            </p>
            <div className="inline-flex items-center gap-2 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Operational · Cloudflare Edge &amp; D1</span>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div className="font-semibold text-zinc-950 dark:text-white">Suites</div>
            <ul className="space-y-2">
              <li>
                <Link href="/ide" className="hover:text-zinc-950 dark:hover:text-white">
                  Cloud IDE
                </Link>
              </li>
              <li>
                <Link href="/classroom" prefetch={false} className="hover:text-zinc-950 dark:hover:text-white">
                  Virtual Classroom
                </Link>
              </li>
              <li>
                <Link href="/lockdown" className="hover:text-zinc-950 dark:hover:text-white">
                  Lockdown Kiosk
                </Link>
              </li>
              <li>
                <Link href="/challenges" className="hover:text-zinc-950 dark:hover:text-white">
                  Practice Hub
                </Link>
              </li>
              <li>
                <Link href="/learn" className="hover:text-zinc-950 dark:hover:text-white">
                  Interactive Courses
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <div className="font-semibold text-zinc-950 dark:text-white">Compilers</div>
            <ul className="space-y-2">
              <li>
                <Link href="/python" className="hover:text-zinc-950 dark:hover:text-white">
                  Python 3.12
                </Link>
              </li>
              <li>
                <Link href="/cpp" className="hover:text-zinc-950 dark:hover:text-white">
                  C++ 20 Sandbox
                </Link>
              </li>
              <li>
                <Link href="/rust" className="hover:text-zinc-950 dark:hover:text-white">
                  Rust Toolchain
                </Link>
              </li>
              <li>
                <Link href="/typescript" className="hover:text-zinc-950 dark:hover:text-white">
                  TypeScript Edge
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <div className="font-semibold text-zinc-950 dark:text-white">Resources</div>
            <ul className="space-y-2">
              <li>
                <Link
                  href="/lockdown/download"
                  className="hover:text-zinc-950 dark:hover:text-white"
                >
                  Kiosk Downloads
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/shivampatilck-1010/cortex-code-platform"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-zinc-950 dark:hover:text-white"
                >
                  <span>GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-zinc-950 dark:hover:text-white">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-zinc-950 dark:hover:text-white">
                  Security Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200 pt-6 text-xs text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
          <div>&copy; 2026 Cortex Code Platform. All rights reserved.</div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="hover:text-zinc-950 dark:hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-zinc-950 dark:hover:text-white">
              Terms
            </Link>
            <Link href="/security" className="hover:text-zinc-950 dark:hover:text-white">
              Security
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
