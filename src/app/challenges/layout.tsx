import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Coding Challenges & DSA Practice Problems',
    description:
      'Solve 290+ algorithm, data structures, programming, and SQL problems online with instant automated test grading and multi-language cloud sandboxes.',
    path: '/challenges',
    isLayoutTemplateBoundary: true,
  });
}

export default function ChallengesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
