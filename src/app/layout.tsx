import type { Metadata } from 'next';
import './globals.css';
import { ThemeGlassOverlay } from '@/lib/glassyTheme';
import {
  PRIMARY_KEYWORDS,
  AI_KEYWORDS,
  DEBUGGING_TESTING_KEYWORDS,
  CLOUD_IDE_KEYWORDS,
  PRACTICE_KEYWORDS,
  FULLSTACK_KEYWORDS,
  getSiteUrl,
} from '@/config/seo';

export async function generateMetadata(): Promise<Metadata> {
  const appUrl = getSiteUrl();

  return {
    metadataBase: new URL(appUrl),
    title: {
      default: 'Cortex — Free Online Compiler, Cloud IDE & Coding Classroom',
      template: '%s | Cortex',
    },
    description:
      'Free online compiler, cloud IDE, and code runner across 16+ programming languages with AI error fixing, interactive terminal, live classroom, and exam lockdown.',
    keywords: [
      ...PRIMARY_KEYWORDS,
      ...AI_KEYWORDS,
      ...DEBUGGING_TESTING_KEYWORDS,
      ...CLOUD_IDE_KEYWORDS,
      ...PRACTICE_KEYWORDS,
      ...FULLSTACK_KEYWORDS,
      'python online compiler',
      'online python compiler',
      'c++ online compiler',
      'online c++ compiler',
      'c online compiler',
      'java online compiler',
      'javascript online compiler',
      'typescript online compiler',
      'rust online compiler',
      'go online compiler',
      'sql online editor',
    ],
    authors: [{ name: 'Cortex Team', url: appUrl }],
    creator: 'Cortex',
    publisher: 'Cortex',
    applicationName: 'Cortex Cloud IDE',
    openGraph: {
      title: 'Cortex — Free Online Compiler, Cloud IDE & Coding Classroom',
      description:
        'Compile, run, and debug Python, C++, Java, JavaScript, Rust, Go, and 16+ languages online with AI error repair and live collaborative classrooms.',
      url: appUrl,
      siteName: 'Cortex — Code Beyond Limits',
      type: 'website',
      locale: 'en_US',
      images: [
        {
          url: '/brand/cortex-logo.jpg',
          width: 1200,
          height: 630,
          alt: 'Cortex — Online Compiler & Cloud IDE',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Cortex — Free Online Compiler, Cloud IDE & Coding Classroom',
      description:
        'Run code online across 16+ runtimes with AI error fixing, visual debugging, and live coding classrooms.',
      images: ['/brand/cortex-logo.jpg'],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    verification: {
      google: 'IP5ZojZgsUaIWsfh-RTn_rwHKeHNAhVge6iRmYOCBkI',
    },
    category: 'technology',
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const appUrl = getSiteUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${appUrl}/#organization`,
        name: 'Cortex',
        url: appUrl,
        logo: `${appUrl}/brand/cortex-emblem.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${appUrl}/#website`,
        url: appUrl,
        name: 'Cortex — Code Beyond Limits',
        publisher: {
          '@id': `${appUrl}/#organization`,
        },
      },
    ],
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wdth,wght@75..100,400..700&family=Outfit:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <meta name="color-scheme" content="light dark" />
        {/* Cortex Favicon */}
        <link rel="icon" type="image/svg+xml" href="/brand/favicon.svg" />
        <link rel="icon" type="image/png" href="/brand/cortex-emblem.png" />
        <link rel="apple-touch-icon" href="/brand/cortex-emblem.png" />

        {/* Structured Data JSON-LD for Google Rich Results */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        {/* Prevent pre-hydration dark flash on Arcord-styled daylight landing route */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var p=window.location.pathname;if(p==='/'||p===''){document.documentElement.classList.remove('dark');var m=document.querySelector('meta[name=\"color-scheme\"]');if(m)m.setAttribute('content','light');}else{var t=localStorage.getItem('cortex_theme')||localStorage.getItem('cortex_ide_theme');if(t!=='light'){document.documentElement.classList.add('dark');}}}catch(e){}})();",
          }}
        />
      </head>
      <body className="bg-[#FFFFFF] text-zinc-950 dark:bg-[#0b0c0e] dark:text-[#e6edf3] font-sans antialiased selection:bg-[#ff9100]/30 selection:text-[#ff9100]">
        <ThemeGlassOverlay />
        {children}
      </body>
    </html>
  );
}
