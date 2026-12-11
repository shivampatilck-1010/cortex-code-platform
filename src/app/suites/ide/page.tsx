import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';

export const metadata: Metadata = {
  title: 'Cloud IDE · Features & Architecture · Cortex Platform',
  description:
    'Explore Cortex Cloud IDE: 16+ sandboxed runtimes, Monaco IntelliSense, step debugger, SQL table viewer, and instant execution.',
};

export default function IdeSuiteShowcasePage() {
  return <ArcordSuiteDeepDive slug="ide" />;
}
