'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ThemeProvider } from '@/components/landing/ThemeContext';
import { LandingHeaderNav } from '@/components/landing/LandingHeaderNav';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingStickyNav } from '@/components/landing/LandingStickyNav';
import { InteractiveVideoShowcase } from '@/components/landing/InteractiveVideoShowcase';
import { IdeProductShowcase } from '@/components/landing/IdeProductShowcase';
import { ClassroomProductShowcase } from '@/components/landing/ClassroomProductShowcase';
import { LockdownProductShowcase } from '@/components/landing/LockdownProductShowcase';
import { TechnicalArchitectureGrid } from '@/components/landing/TechnicalArchitectureGrid';
import { LandingFooter } from '@/components/landing/LandingFooter';

class LandingErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[LandingErrorBoundary] Caught unhandled landing error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 flex flex-col items-center justify-center p-8 text-center">
          <div className="max-w-md space-y-4">
            <h1 className="text-2xl font-bold tracking-tight">Cortex Code Platform</h1>
            <p className="text-sm text-zinc-600">
              Unified Cloud IDE, collaborative computer science labs, and exam lockdown suite.
            </p>
            <div className="flex flex-wrap gap-3 justify-center pt-4">
              <Link
                href="/ide"
                className="px-5 py-2.5 rounded-lg bg-zinc-950 text-white font-medium text-xs hover:bg-zinc-800"
              >
                Open Cloud IDE
              </Link>
              <Link
                href="/classroom"
                prefetch={false}
                className="px-5 py-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-xs hover:bg-zinc-50"
              >
                Classroom Portal
              </Link>
              <Link
                href="/lockdown"
                className="px-5 py-2.5 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-xs hover:bg-zinc-50"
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

function CortexLandingPageInner() {
  const [activeSection, setActiveSection] = useState('cortex-ide');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const projId = params.get('projectId');
      if (projId) {
        window.location.replace(`/ide?projectId=${encodeURIComponent(projId)}`);
      }
    }
  }, []);

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-[#FAFAFA] text-zinc-950 dark:bg-[#0B0C0E] dark:text-zinc-100 transition-colors duration-200">
        <LandingHeaderNav />
        <main id="main-content" tabIndex={-1} className="focus:outline-none overflow-x-clip">
          <LandingHero />
          <LandingStickyNav
            activeSection={activeSection}
            onSelectSection={setActiveSection}
          />
          <InteractiveVideoShowcase />
          <IdeProductShowcase />
          <ClassroomProductShowcase />
          <LockdownProductShowcase />
          <TechnicalArchitectureGrid />
        </main>
        <LandingFooter />
      </div>
    </ThemeProvider>
  );
}

export default function CortexLandingPage() {
  return (
    <LandingErrorBoundary>
      <CortexLandingPageInner />
    </LandingErrorBoundary>
  );
}
