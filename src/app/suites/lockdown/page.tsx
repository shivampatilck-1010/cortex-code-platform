import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';

export const metadata: Metadata = {
  title: 'Exam Lockdown · Features & Architecture · Cortex Platform',
  description:
    'Explore Cortex Lockdown Browser: display capture exclusion, low-level key interception, 10s offline candidate recovery, and signed audit trails.',
};

export default function LockdownSuiteShowcasePage() {
  return <ArcordSuiteDeepDive slug="lockdown" />;
}
