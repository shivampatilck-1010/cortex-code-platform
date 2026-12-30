import type { Metadata } from 'next';
import CompareWorkspaceClient from '@/components/compare/CompareWorkspaceClient';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const COMPARE_TITLE = 'Code & Runtime Benchmark — Side-by-Side Diff';
const COMPARE_DESCRIPTION =
  'Benchmark algorithms side-by-side across languages, measure runtime latency and memory, collaborate live in split rooms, and review complexity diffs.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: COMPARE_TITLE,
    description: COMPARE_DESCRIPTION,
    path: '/compare',
  });
}

export default function ComparePage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'benchmark-workspace',
        name: 'Cortex Code & Algorithm Benchmark Workspace',
        path: '/compare',
        description: COMPARE_DESCRIPTION,
        featureList: [
          'Side-by-side multi-language execution benchmarking',
          'Real-time collaborative split workspace for up to 4 participants',
          'AI-assisted complexity optimization and structured diff view',
        ],
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Benchmark', path: '/compare' },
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
      <CompareWorkspaceClient />
    </>
  );
}
