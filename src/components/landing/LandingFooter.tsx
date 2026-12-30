'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUp } from 'lucide-react';
import { LANGUAGE_SEO_MAP } from '@/config/seo';
import { ArcordSplitHeading, CortexArcMark } from './ArcordPrimitives';

export const LandingFooter: React.FC = () => {
  const footerRef = useRef<HTMLElement>(null);
  const curtainRef = useRef<HTMLDivElement>(null);
  const replayBusyRef = useRef(false);
  const lastReplayMsRef = useRef(0);
  const replayTimersRef = useRef<number[]>([]);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const update = () => {
      rafId = null;
      const ftr = footerRef.current;
      const wrap = curtainRef.current;
      if (!ftr || !wrap) return;

      const fh = ftr.offsetHeight || 580;
      const rect = ftr.getBoundingClientRect();
      const vh = window.innerHeight || 900;

      const visiblePx = Math.max(0, Math.min(fh, vh - rect.top));
      if (!replayBusyRef.current) {
        if (visiblePx >= fh * 0.35 || reduced) {
          setRevealed(true);
        } else if (visiblePx <= 12) {
          setRevealed(false);
        }
      }

      if (!reduced) {
        // Deterministic half-speed curtain emergence beneath the lifting <main> edge
        const hiddenPx = Math.max(0, fh - visiblePx);
        const shiftY = -hiddenPx * 0.45;
        wrap.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      }
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
      replayTimersRef.current.forEach((id) => window.cancelAnimationFrame(id));
    };
  }, []);

  const replayLockup = () => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const now = performance.now();
    if (replayBusyRef.current || now - lastReplayMsRef.current < 1200) return;
    replayBusyRef.current = true;
    lastReplayMsRef.current = now;
    replayTimersRef.current.forEach((id) => window.cancelAnimationFrame(id));
    replayTimersRef.current = [];
    setRevealed(false);
    const id1 = window.requestAnimationFrame(() => {
      void curtainRef.current?.offsetHeight;
      const id2 = window.requestAnimationFrame(() => {
        setRevealed(true);
        replayBusyRef.current = false;
      });
      replayTimersRef.current.push(id2);
    });
    replayTimersRef.current.push(id1);
  };

  const scrollToTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer
      id="landing-footer"
      ref={footerRef}
      className="relative z-[1] bg-[#F2F1EE] text-[#0B0B0B] pt-16 sm:pt-24 pb-8 border-t border-[#D9D6D0] overflow-hidden"
    >
      <div
        ref={curtainRef}
        className="mx-auto max-w-[1440px] px-6 sm:px-8 lg:px-12 will-change-transform"
      >
        <div className="grid grid-cols-1 gap-10 pb-14 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-4">
            <ArcordSplitHeading
              as="h2"
              lines={['Code, teach, and assess', 'without friction.']}
              className="arcord-display-m text-[#0B0B0B] max-w-md"
            />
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
                  <Link href="/suites/ide" className="arcord-u">
                    Cloud IDE Suite
                  </Link>
                </li>
                <li>
                  <Link href="/suites/classroom" className="arcord-u">
                    Classroom Suite
                  </Link>
                </li>
                <li>
                  <Link href="/suites/lockdown" className="arcord-u">
                    Lockdown Suite
                  </Link>
                </li>
                <li>
                  <Link href="/ide" className="arcord-u">
                    Launch Cloud IDE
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
                  <Link href="/compare" className="arcord-u">
                    Runtime Benchmark
                  </Link>
                </li>
                <li>
                  <Link href="/python-online-compiler" className="arcord-u">
                    Python Compiler
                  </Link>
                </li>
                <li>
                  <Link href="/cpp-online-compiler" className="arcord-u">
                    C++ Compiler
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

        <nav
          aria-label="Online Language Compilers"
          className="pt-6 pb-8 border-t border-[#D9D6D0]/70 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[#6F6A64]"
        >
          <span className="font-medium text-[#0B0B0B]">Online Compilers:</span>
          {Object.values(LANGUAGE_SEO_MAP).map((lang) => (
            <Link key={lang.slug} href={`/${lang.slug}`} className="arcord-u hover:text-[#0B0B0B]">
              {lang.name}
            </Link>
          ))}
        </nav>

        {/* Edge-to-Edge Signature Stroke-Draw C1 + Masked Wordmark Upward Slide (.fbig, Replays on Re-Entry & Hover/Tap) */}
        <div
          onMouseEnter={replayLockup}
          onClick={replayLockup}
          className="border-y border-[#D9D6D0] py-6 sm:py-10 overflow-hidden select-none cursor-pointer"
          aria-hidden="true"
        >
          <div className="flex items-center justify-center gap-3 sm:gap-6 text-[#0B0B0B]">
            <CortexArcMark
              strokeDashoffset={revealed ? 0 : 1}
              className="h-12 w-[62px] sm:h-24 sm:w-[124px] lg:h-32 lg:w-[166px] shrink-0"
            />
            <span className="overflow-hidden inline-block pt-2">
              <span
                className="inline-block arcord-display font-medium tracking-[-0.055em] leading-[0.86]"
                style={{
                  fontSize: 'clamp(56px, 16vw, 232px)',
                  transform: revealed ? 'translateY(0%)' : 'translateY(112%)',
                  transition: revealed
                    ? 'transform 0.85s cubic-bezier(0.2, 0.7, 0.2, 1) 0.35s'
                    : 'none',
                }}
              >
                cortex
              </span>
            </span>
          </div>
        </div>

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
