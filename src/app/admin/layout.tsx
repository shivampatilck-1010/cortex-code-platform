import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Admin Console',
    description: 'Cortex administrative console and institutional management workspace.',
    path: '/admin',
    noIndex: true,
  });
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
