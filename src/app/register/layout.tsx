import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Create Account',
    description: 'Create a Cortex account for Cloud IDE workspaces and Virtual Classrooms.',
    path: '/register',
    noIndex: true,
  });
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
