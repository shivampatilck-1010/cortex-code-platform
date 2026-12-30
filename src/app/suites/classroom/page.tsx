import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const SUITE_TITLE = 'Virtual Classroom Architecture & Live Coding Labs';
const SUITE_DESCRIPTION =
  'Explore Cortex Virtual Classroom: synchronized multi-cursor code labs, project teams, WebRTC stage broadcasts, vector whiteboard, and automated rubric grading.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: SUITE_TITLE,
    description: SUITE_DESCRIPTION,
    path: '/suites/classroom',
  });
}

export default function ClassroomSuiteShowcasePage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'classroom-suite',
        name: 'Cortex Virtual Classroom Suite',
        path: '/suites/classroom',
        description: SUITE_DESCRIPTION,
        category: 'EducationalApplication',
        featureList: [
          'Synchronized instructor code studio & live follow-along mode',
          'WebRTC audio/video lecture stage with interactive whiteboard',
          'Automated test-case lab grading, project teams & roster controls',
        ],
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Virtual Classroom Suite', path: '/suites/classroom' },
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
      <ArcordSuiteDeepDive slug="classroom" />
    </>
  );
}
