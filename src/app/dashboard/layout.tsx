import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Dashboard',
    description: 'Personal Cortex coding dashboard, recent projects, and challenge stats.',
    path: '/dashboard',
    noIndex: true,
  });
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
