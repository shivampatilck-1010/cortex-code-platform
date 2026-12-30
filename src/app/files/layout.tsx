import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Workspace Files',
    description: 'Manage personal Cortex cloud project files and repositories.',
    path: '/files',
    noIndex: true,
  });
}

export default function FilesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
