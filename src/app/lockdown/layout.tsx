import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Cortex Lockdown Browser — Exam Security Portal',
    description:
      'Launch proctored coding exams, inspect native Windows WebView2 kiosk controls, verify exam access tokens, and simulate anti-cheat telemetry.',
    path: '/lockdown',
    isLayoutTemplateBoundary: true,
  });
}

export default function LockdownLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
