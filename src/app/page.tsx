import type { Metadata } from 'next';
import CortexLandingPageClient from '@/components/landing/CortexLandingPageClient';
import { LandingHeaderNav } from '@/components/landing/LandingHeaderNav';
import { LandingHero } from '@/components/landing/LandingHero';
import { LandingStickyNav } from '@/components/landing/LandingStickyNav';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { getSiteUrl } from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  const appUrl = getSiteUrl();

  return {
    title: {
      absolute: 'Cortex — Online Compiler, Cloud IDE, Classroom & Lockdown Suite',
    },
    description:
      'Free online compiler across 16+ languages, synchronized Cloud IDE, live coding classroom, and exam lockdown browser built with edge sandboxing.',
    alternates: {
      canonical: '/',
    },
    openGraph: {
      title: 'Cortex — Online Compiler, Cloud IDE, Classroom & Lockdown Suite',
      description:
        'Write, compile, teach, and assess code in one unified browser engineering workspace.',
      url: appUrl,
      type: 'website',
      images: [
        {
          url: '/brand/cortex-logo.jpg',
          width: 1200,
          height: 630,
          alt: 'Cortex — Online Compiler, Cloud IDE, Classroom & Lockdown Suite',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Cortex — Online Compiler, Cloud IDE, Classroom & Lockdown Suite',
      description:
        'Free online compiler across 16+ runtimes, Cloud IDE, live classroom, and proctored lockdown exam suite.',
      images: ['/brand/cortex-logo.jpg'],
    },
  };
}

export default function LandingPage() {
  const appUrl = getSiteUrl();

  const homeWebAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${appUrl}/#webapp`,
    name: 'Cortex Cloud IDE & Online Compiler',
    url: appUrl,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'All (Windows, macOS, Linux, ChromeOS, iOS, Android)',
    browserRequirements: 'Requires modern web browser with JavaScript support',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
    publisher: {
      '@id': `${appUrl}/#organization`,
    },
    featureList: [
      'Online compiler for Python, C++, C, Java, JavaScript, TypeScript, Rust, Go, C#, PHP, Ruby, Kotlin, Swift, Dart, R, and SQL',
      'Collaborative Cloud IDE with synchronized editing and AI error diagnosis',
      'Live coding classroom with instructor broadcast, whiteboard, and auto-graded labs',
      'Zero-trust Lockdown Browser exam workspace for monitored assessments',
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeWebAppSchema) }}
      />
      <CortexLandingPageClient
        headerSlot={<LandingHeaderNav />}
        heroSlot={<LandingHero />}
        stickyNavSlot={<LandingStickyNav />}
        footerSlot={<LandingFooter />}
      />
    </>
  );
}
