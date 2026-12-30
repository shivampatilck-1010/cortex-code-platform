'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import '@/components/landing/arcord.css';
import { ThemeProvider } from '@/components/landing/ThemeContext';
import { LandingHeaderNav } from '@/components/landing/LandingHeaderNav';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingStickyNav } from '@/components/landing/LandingStickyNav';
import { PlatformEcosystemSection } from '@/components/landing/PlatformEcosystemSection';
import { InteractiveVideoShowcase } from '@/components/landing/InteractiveVideoShowcase';
import { ScrollFillStatement } from '@/components/landing/ArcordPrimitives';
import { IdeProductShowcase } from '@/components/landing/IdeProductShowcase';
import { ClassroomProductShowcase } from '@/components/landing/ClassroomProductShowcase';
import { LockdownProductShowcase } from '@/components/landing/LockdownProductShowcase';
import { TechnicalArchitectureGrid } from '@/components/landing/TechnicalArchitectureGrid';
import { WorkspaceLauncherSection } from '@/components/landing/WorkspaceLauncherSection';
import { LandingFooter } from '@/components/landing/LandingFooter';

class LandingErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#E2D4BE] text-[#0B0B0B] flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="max-w-md space-y-4">
            <h1 className="text-2xl font-medium">Cortex Engineering Platform</h1>
            <p className="text-sm text-[#45413C]">
              Unified Cloud IDE, collaborative computer science labs, and exam lockdown suite.
            </p>
            <div className="flex flex-wrap gap-3 justify-center pt-4">
              <Link
                href="/ide"
                className="px-5 py-2.5 rounded-full bg-[#0B0B0B] text-white font-medium text-xs hover:bg-[#262320]"
              >
                Open Cloud IDE
              </Link>
              <Link
                href="/classroom"
                prefetch={false}
                className="px-5 py-2.5 rounded-full border border-[#0B0B0B]/25 bg-white text-[#0B0B0B] text-xs hover:bg-[#F2F1EE]"
              >
                Classroom Portal
              </Link>
              <Link
                href="/lockdown"
                className="px-5 py-2.5 rounded-full border border-[#0B0B0B]/25 bg-white text-[#0B0B0B] text-xs hover:bg-[#F2F1EE]"
              >
                Lockdown Portal
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const MANIFESTO_WORDS = [
  'Starting',
  'solo',
  'or',
  'teaching',
  'an',
  'entire',
  'computer',
  'science',
  'department:',
  'compiler,',
  'classroom,',
  'and',
  'examinations',
  'finally',
  'in',
];

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));

interface CortexLandingPageProps {
  headerSlot?: React.ReactNode;
  heroSlot?: React.ReactNode;
  stickyNavSlot?: React.ReactNode;
  footerSlot?: React.ReactNode;
}

function CortexLandingPageInner({
  headerSlot,
  heroSlot,
  stickyNavSlot,
  footerSlot,
}: CortexLandingPageProps) {
  const [surfaceOpacities, setSurfaceOpacities] = useState({ stone: 0, night: 0 });
  const surfaceActiveRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const projId = params.get('projectId');
    if (projId) {
      window.location.replace(`/ide?projectId=${encodeURIComponent(projId)}`);
    }
  }, []);

  /* Seamless Arcord .surf Sticky Color Crossfader (White -> Stone #servizi -> White #metodo -> Night #contatti) */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const updateSurfaces = () => {
      rafId = null;
      const vh = window.innerHeight || 900;
      const svEl = document.getElementById('servizi');
      const arcEl = document.getElementById('architecture');
      const ntEl = document.getElementById('contatti');

      let stone = 0;
      if (svEl && arcEl) {
        const svTop = svEl.getBoundingClientRect().top;
        const arcTop = arcEl.getBoundingClientRect().top;
        const enterStone = clamp((vh * 0.86 - svTop) / (vh * 0.34));
        const leaveStone = clamp((vh * 0.8 - arcTop) / (vh * 0.34));
        stone = clamp(enterStone * (1 - leaveStone));
      }

      let night = 0;
      if (ntEl) {
        const ntTop = ntEl.getBoundingClientRect().top;
        night = clamp((vh * 1.15 - ntTop) / (vh * 0.22));
      }

      setSurfaceOpacities({ stone, night });
    };

    const onScroll = () => {
      if (rafId === null) rafId = requestAnimationFrame(updateSurfaces);
    };

    updateSurfaces();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  /* Desktop Fine-Pointer Smooth Wheel Inertia (Lenis-equivalent damped lerp) */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId: number | null = null;
    let targetY = window.scrollY;
    let currentY = window.scrollY;
    let animating = false;

    const hasInnerScrollable = (el: HTMLElement | null): boolean => {
      let cur = el;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const st = getComputedStyle(cur);
        if (
          (st.overflowY === 'auto' || st.overflowY === 'scroll') &&
          cur.scrollHeight > cur.clientHeight + 2
        ) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    };

    const step = () => {
      currentY += (targetY - currentY) * 0.11;
      window.scrollTo(0, currentY);

      if (Math.abs(targetY - currentY) > 0.6) {
        rafId = requestAnimationFrame(step);
      } else {
        window.scrollTo(0, targetY);
        currentY = targetY;
        animating = false;
        rafId = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < 0.5) return;
      if (hasInnerScrollable(e.target as HTMLElement | null)) return;

      e.preventDefault();
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        animating = true;
      }
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const normalizedDelta =
        e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * window.innerHeight : e.deltaY;
      targetY = clamp(targetY + normalizedDelta, 0, maxScroll);
      if (rafId === null) {
        rafId = requestAnimationFrame(step);
      }
    };

    const onNativeScroll = () => {
      if (!animating) {
        currentY = window.scrollY;
        targetY = window.scrollY;
      }
    };

    const cancelAnim = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      animating = false;
      currentY = window.scrollY;
      targetY = window.scrollY;
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('touchstart', cancelAnim, { passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('touchstart', cancelAnim);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <ThemeProvider>
      <div className="arcord-root min-h-screen">
        {headerSlot ?? <LandingHeaderNav />}
        <main
          id="main-content"
          tabIndex={-1}
          className="relative z-[2] focus:outline-none overflow-x-clip bg-white"
        >
          {/* 1. Continuous 3D Extruded Hardware Stage (#E2D4BE -> #161311 -> #CBC5BB -> #173C46) */}
          {heroSlot ?? <LandingHero />}

          {/* 2. Post-Hero Contextual Jump Navigation */}
          {stickyNavSlot ?? <LandingStickyNav />}

          {/* Seamless Scroll-Interpolated Surface Staging (.surf-w > .surf) */}
          <div ref={surfaceActiveRef} className="relative">
            <div className="pointer-events-none absolute inset-0 -z-[1]" aria-hidden="true">
              <div className="arcord-surf sticky top-0 h-[100svh] w-full bg-white overflow-hidden">
                <div
                  className="absolute inset-0 bg-[#F2F1EE]"
                  style={{ opacity: surfaceOpacities.stone }}
                />
                <div
                  className="absolute inset-0 bg-[#121010]"
                  style={{ opacity: surfaceOpacities.night }}
                />
              </div>
            </div>

            {/* 3. White Canvas: Floating Real Screenshot Banners & Walkthrough Video */}
            <PlatformEcosystemSection />
            <InteractiveVideoShowcase />

            {/* 4. Scroll-Illuminated Manifesto + Strummable Chord Underline */}
            <ScrollFillStatement words={MANIFESTO_WORDS} accentPhrase="tune." />

            {/* 5. Warm Stone Capabilities with 33-Point Acoustic Pluck Strings */}
            <IdeProductShowcase />
            <ClassroomProductShowcase />
            <LockdownProductShowcase />

            {/* 6. 4-Step Continuous Morphing 3D Workflow Stage & Edge Benchmarks */}
            <TechnicalArchitectureGrid />

            {/* 7. Night Interactive 3-Step Workspace Launcher */}
            <WorkspaceLauncherSection />
          </div>
        </main>

        {/* 8. Curtain-Reveal Warm Stone Footer beneath lifting <main> */}
        {footerSlot ?? <LandingFooter />}
      </div>
    </ThemeProvider>
  );
}

export default function CortexLandingPage(props: CortexLandingPageProps = {}) {
  return (
    <LandingErrorBoundary>
      <CortexLandingPageInner {...props} />
    </LandingErrorBoundary>
  );
}
