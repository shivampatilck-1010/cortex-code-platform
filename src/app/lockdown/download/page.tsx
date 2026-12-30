import type { Metadata } from 'next';
import LockdownDownloadClient from '@/components/lockdown/LockdownDownloadClient';
import {
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
} from '@/config/seo';

const DOWNLOAD_TITLE = 'Download Cortex Lockdown Desktop Kiosk (Win x64)';
const DOWNLOAD_DESCRIPTION =
  'Download the signed Windows 10/11 x64 Cortex Lockdown Browser installer with verified SHA-256 checksums for proctored coding examinations.';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: DOWNLOAD_TITLE,
    description: DOWNLOAD_DESCRIPTION,
    path: '/lockdown/download',
  });
}

export default function LockdownDownloadPage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      buildSoftwareAppSchema({
        idFragment: 'lockdown-installer',
        name: 'Cortex Lockdown Desktop Client (Windows x64)',
        path: '/lockdown/download',
        description: DOWNLOAD_DESCRIPTION,
        category: 'EducationalApplication',
        baseUrl,
      }),
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Exam Lockdown', path: '/lockdown' },
          { name: 'Desktop Download', path: '/lockdown/download' },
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
      <LockdownDownloadClient />
    </>
  );
}
