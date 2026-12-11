import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';

export const metadata: Metadata = {
  title: 'Virtual Classroom · Features & Architecture · Cortex Platform',
  description:
    'Explore Cortex Virtual Classroom: synchronized multi-cursor code labs, project teams, WebRTC stage broadcasts, vector whiteboard, and automated rubric grading.',
};

export default function ClassroomSuiteShowcasePage() {
  return <ArcordSuiteDeepDive slug="classroom" />;
}
