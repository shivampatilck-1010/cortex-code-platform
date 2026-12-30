import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Live Collaboration Room',
    description: 'Cortex real-time shared coding room.',
    path: '/room',
    noIndex: true,
  });
}

export default function RoomLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
