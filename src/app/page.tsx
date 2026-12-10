'use client';

import React, { useEffect, useState } from 'react';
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
      <div className="arcord-root min-h-screen">
        <LandingHeaderNav />
        <main id="main-content" tabIndex={-1} className="focus:outline-none overflow-x-clip">
          {/* 1. Opening Sand Hero & 3-Stage Scroll-Choreographed 3D Showcase */}
          <LandingHero />

          {/* 2. Post-Hero Contextual Jump Navigation */}
          <LandingStickyNav
            activeSection={activeSection}
            onSelectSection={setActiveSection}
          />

          {/* 3. White Paper Canvas: Interactive Ecosystem List & Demo Video */}
          <PlatformEcosystemSection />
          <InteractiveVideoShowcase />

          {/* 4. Scroll-Illuminated Manifesto Statement + Underline Chord */}
          <ScrollFillStatement words={MANIFESTO_WORDS} accentPhrase="tune." />

          {/* 5. Warm Stone (#F2F1EE) Capability Rows with Interactive String Dividers */}
          <IdeProductShowcase />
          <ClassroomProductShowcase />
          <LockdownProductShowcase />

          {/* 6. Crisp White Workflow, Benchmarks (<50ms / <15ms), & Design Principle */}
          <TechnicalArchitectureGrid />

          {/* 7. Night (#121010) 3-Step Interactive Workspace Launcher */}
          <WorkspaceLauncherSection />
        </main>

        {/* 8. Warm Stone Signature Wordmark Lockup Footer */}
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
