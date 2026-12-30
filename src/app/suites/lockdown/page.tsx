import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const SUITE_TITLE = 'Exam Lockdown Architecture & Zero-Trust Proctoring';
const SUITE_DESCRIPTION =
  'Explore Cortex Lockdown Browser: display capture exclusion, low-level key interception, 10s offline candidate recovery, and signed audit trails.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: SUITE_TITLE,
    description: SUITE_DESCRIPTION,
    path: '/suites/lockdown',
  });
}

export default function LockdownSuiteShowcasePage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'lockdown-suite',
        name: 'Cortex Exam Lockdown Browser',
        path: '/suites/lockdown',
        description: SUITE_DESCRIPTION,
        category: 'EducationalApplication',
        featureList: [
          'Kiosk isolation with low-level system hotkey blocking',
          'Signed exam launch grants, policy digests & tamper-evident telemetry',
          'Resilient offline candidate code recovery and server-enforced timers',
        ],
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Exam Lockdown Suite', path: '/suites/lockdown' },
        ],
        baseUrl
      ),
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ArcordSuiteDeepDive slug="lockdown" />
    </>
  );
}
