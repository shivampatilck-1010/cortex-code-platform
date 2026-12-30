import type { Metadata } from 'next';
import React from 'react';
import { buildRouteMetadata } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Virtual Classroom Workspace',
    description: 'Cortex interactive Virtual Classroom, live lecture stage, assignments, and exams.',
    path: '/classroom',
    noIndex: true,
  });
}

export default function ClassroomLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
