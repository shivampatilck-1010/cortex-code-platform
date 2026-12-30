import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Exam Lockdown Workspace',
    description: 'Protected examination candidate workspace for Cortex Lockdown assessments.',
    path: '/lockdown/workspace',
    noIndex: true,
  });
}

export default function LockdownWorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
