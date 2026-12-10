'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUp } from 'lucide-react';
import { CortexArcMark } from './ArcordPrimitives';

export const LandingFooter: React.FC = () => {
  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      id="landing-footer"
      className="bg-[#F2F1EE] text-[#0B0B0B] pt-16 sm:pt-24 pb-8 border-t border-[#D9D6D0] overflow-hidden"
    >
      <div className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12">
        {/* Top Footer Slogan & Directory */}
        <div className="grid grid-cols-1 gap-10 pb-14 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="arcord-display-m text-[#0B0B0B] max-w-md">
              Code, teach, and assess without friction.
            </h2>
            <p className="text-[15px] text-[#6F6A64] max-w-sm">
              Built for computer science courses, daily algorithm drills, and secure coding
              examinations.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-8 lg:col-span-6 text-[14.5px]">
            <div className="space-y-3">
              <div className="font-medium text-[#6F6A64]">Suites</div>
              <ul className="space-y-2.5 text-[#0B0B0B]">
                <li>
                  <Link href="/ide" className="arcord-u">
                    Cloud IDE
                  </Link>
                </li>
                <li>
                  <Link href="/classroom" prefetch={false} className="arcord-u">
                    Virtual Classroom
                  </Link>
                </li>
                <li>
                  <Link href="/lockdown" className="arcord-u">
                    Exam Lockdown
                  </Link>
                </li>
                <li>
                  <Link href="/lockdown/download" className="arcord-u">
                    Kiosk Client
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="font-medium text-[#6F6A64]">Curriculum</div>
              <ul className="space-y-2.5 text-[#0B0B0B]">
                <li>
                  <Link href="/challenges" className="arcord-u">
                    Practice Hub
                  </Link>
                </li>
                <li>
                  <Link href="/learn" className="arcord-u">
                    CS Courses
                  </Link>
                </li>
                <li>
                  <Link href="/python" className="arcord-u">
                    Python Sandbox
                  </Link>
                </li>
                <li>
                  <Link href="/cpp" className="arcord-u">
                    C++ Sandbox
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3 col-span-2 sm:col-span-1">
              <div className="font-medium text-[#6F6A64]">Governance</div>
              <ul className="space-y-2.5 text-[#0B0B0B]">
                <li>
                  <Link href="/privacy" className="arcord-u">
                    Privacy
                  </Link>
                </li>
                <li>
                  <Link href="/security" className="arcord-u">
                    Security
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="arcord-u">
                    Terms
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={scrollToTop}
                    className="arcord-u inline-flex items-center gap-1 cursor-pointer bg-transparent"
                  >
                    <span>Back to top</span>
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Full-Width Edge-to-Edge Cortex Wordmark Lockup (Arcord .fbig motif) */}
        <div
          className="border-y border-[#D9D6D0] py-6 sm:py-10 overflow-hidden select-none"
          aria-hidden="true"
        >
          <div className="flex items-center justify-center gap-3 sm:gap-6 text-[#0B0B0B]">
            <CortexArcMark className="h-12 w-14 sm:h-24 sm:w-28 lg:h-32 lg:w-36 shrink-0" />
            <span
              className="arcord-display font-medium tracking-[-0.055em] leading-[0.86]"
              style={{ fontSize: 'clamp(56px, 16vw, 232px)' }}
            >
              cortex
            </span>
          </div>
        </div>

        {/* Bottom Legal & Edge Telemetry Strip */}
        <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-[#6F6A64]">
          <div>&copy; {new Date().getFullYear()} Cortex Platform · Universal Code Workspace</div>
          <div className="flex flex-wrap items-center gap-4">
            <span>Cloudflare Workers &amp; D1</span>
            <span>·</span>
            <span>&lt;50ms Edge Runtime · 16+ Languages</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
