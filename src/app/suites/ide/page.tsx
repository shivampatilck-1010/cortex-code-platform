import type { Metadata } from 'next';
import { ArcordSuiteDeepDive } from '@/components/landing/ArcordSuiteDeepDive';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const SUITE_TITLE = 'Cloud IDE Architecture & Multi-Language Runtimes';
const SUITE_DESCRIPTION =
  'Explore Cortex Cloud IDE: 16+ sandboxed runtimes, Monaco IntelliSense, visual step debugger, SQL table viewer, and live synchronized collaboration.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: SUITE_TITLE,
    description: SUITE_DESCRIPTION,
    path: '/suites/ide',
  });
}

export default function IdeSuiteShowcasePage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'ide-suite',
        name: 'Cortex Cloud IDE Suite',
        path: '/suites/ide',
        description: SUITE_DESCRIPTION,
        featureList: [
          '16+ isolated execution runtimes in-browser',
          'Monaco editor with multi-file workspace & IntelliSense',
          'Interactive execution trace, step debugger & SQL results grid',
        ],
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Cloud IDE Suite', path: '/suites/ide' },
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
      <ArcordSuiteDeepDive slug="ide" />
    </>
  );
}
