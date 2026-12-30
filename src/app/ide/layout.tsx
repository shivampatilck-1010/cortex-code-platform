import type { Metadata } from 'next';
import React from 'react';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const IDE_TITLE = 'Universal Cloud IDE & Multi-Language Compiler';
const IDE_DESCRIPTION =
  'Write, execute, debug, and trace Python, C++, Java, JavaScript, TypeScript, Rust, Go, and SQL in one isolated browser Cloud IDE with AI diagnostics.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: IDE_TITLE,
    description: IDE_DESCRIPTION,
    path: '/ide',
  });
}

export default function IdeLayout({ children }: { children: React.ReactNode }) {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'cloud-ide',
        name: 'Cortex Universal Cloud IDE',
        path: '/ide',
        description: IDE_DESCRIPTION,
        featureList: [
          '16+ cloud language runtimes with Monaco editor & IntelliSense',
          'Step debugger, algorithm trace visualizer, and SQL table viewer',
          'AI error diagnosis and instant patch generation',
        ],
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Cloud IDE', path: '/ide' },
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
      <h1 className="sr-only">Cortex Universal Cloud IDE and Multi-Language Compiler</h1>
      {children}
    </>
  );
}
