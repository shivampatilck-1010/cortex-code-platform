import React from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LanguageConfig, SUPPORTED_LANGUAGES } from '@/config/languages';
import {
  LANGUAGE_SEO_MAP,
  LanguageSeoConfig,
  buildAbsoluteUrl,
  buildBreadcrumbSchema,
  getSiteUrl,
} from '@/config/seo';
import { CompilerClientView } from './CompilerClientView';

interface CompilerPageProps {
  params: Promise<{
    compiler: string;
  }>;
}

// Generate static routes for all mapped languages at build time (SSG)
export function generateStaticParams() {
  return Object.values(LANGUAGE_SEO_MAP).map((cfg) => ({
    compiler: cfg.slug,
  }));
}

// Helper to resolve language key from URL slug
function resolveLangFromSlug(slug: string): string {
  const clean = slug
    .toLowerCase()
    .trim()
    .replace(/-online-compiler$/, '')
    .replace(/-compiler$/, '')
    .replace(/-online-editor$/, '')
    .replace(/-online-ide$/, '');

  if (clean === 'c++') return 'cpp';
  if (clean === 'golang') return 'go';
  if (clean === 'csharp' || clean === 'c-sharp') return 'csharp';
  if (clean === 'js' || clean === 'node') return 'javascript';
  if (clean === 'ts') return 'typescript';
  if (clean === 'py') return 'python';

  return clean;
}

function buildFallbackSeoConfig(slug: string, langConfig: LanguageConfig): LanguageSeoConfig {
  return {
    slug,
    name: langConfig.name,
    runtimeVersion: langConfig.version,
    title: `Online ${langConfig.name} Compiler & Cloud IDE | Run ${langConfig.name} Online Free`,
    description: `Write, compile, and run ${langConfig.name} (${langConfig.version}) code online with Cortex. Features isolated cloud execution, interactive terminal, and AI code assistance.`,
    keywords: [
      `${langConfig.name.toLowerCase()} online compiler`,
      `online ${langConfig.name.toLowerCase()} compiler`,
      `run ${langConfig.name.toLowerCase()} online`,
      `${langConfig.name.toLowerCase()} cloud IDE`,
    ],
    features: [
      `Isolated ${langConfig.name} (${langConfig.version}) cloud sandbox using ${langConfig.compiler}`,
      'Instant compilation and execution with custom standard input (stdin)',
      'Monaco code editor with syntax highlighting and Ctrl+Enter run shortcut',
    ],
    faqs: [
      {
        question: `How do I run ${langConfig.name} code online with Cortex?`,
        answer: `Type or paste your ${langConfig.name} code in the editor and click Run or press Ctrl+Enter to execute it in the cloud sandbox.`,
      },
      {
        question: `Which ${langConfig.name} runtime is used?`,
        answer: `Cortex runs ${langConfig.name} with ${langConfig.compiler} (${langConfig.version}).`,
      },
    ],
    sampleCode: langConfig.starterCode,
  };
}

function resolveCompilerConfig(slug: string): {
  langConfig: LanguageConfig;
  seoData: LanguageSeoConfig;
} | null {
  const langKey = resolveLangFromSlug(slug);
  const langConfig = SUPPORTED_LANGUAGES.find(
    (l) => l.id === langKey || l.aliases.includes(langKey)
  );
  if (!langConfig) {
    return null;
  }

  const seoData = LANGUAGE_SEO_MAP[langConfig.id] || buildFallbackSeoConfig(slug, langConfig);
  return { langConfig, seoData };
}

// Dynamic SEO Metadata for Google #1 Ranking
export async function generateMetadata({ params }: CompilerPageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const resolved = resolveCompilerConfig(resolvedParams.compiler);
  if (!resolved) {
    notFound();
  }
  const { langConfig, seoData } = resolved;
  const baseUrl = getSiteUrl();
  const canonicalPath = `/${seoData.slug}`;
  const canonicalUrl = buildAbsoluteUrl(canonicalPath, baseUrl);
  const fullTitle = `${seoData.title} | Cortex`;

  return {
    title: seoData.title,
    description: seoData.description,
    keywords: [
      ...seoData.keywords,
      `${langConfig.name.toLowerCase()} online compiler`,
      `online ${langConfig.name.toLowerCase()} compiler`,
      `free ${langConfig.name.toLowerCase()} compiler`,
      `run ${langConfig.name.toLowerCase()} online`,
      `execute ${langConfig.name.toLowerCase()} online`,
      'online compiler',
      'online code compiler',
      'cloud IDE',
      'online code runner',
      'AI code fixer',
      'online code debugger',
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: fullTitle,
      description: seoData.description,
      url: canonicalUrl,
      siteName: 'Cortex — Code Beyond Limits',
      type: 'website',
      images: [
        {
          url: '/brand/cortex-logo.jpg',
          width: 1200,
          height: 630,
          alt: `Cortex Online ${langConfig.name} Compiler`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: seoData.description,
      images: ['/brand/cortex-logo.jpg'],
    },
  };
}

export default async function SEOCompilerPage({ params }: CompilerPageProps) {
  const resolvedParams = await params;
  const resolved = resolveCompilerConfig(resolvedParams.compiler);
  if (!resolved) {
    notFound();
  }
  const { langConfig, seoData } = resolved;
  const baseUrl = getSiteUrl();
  const canonicalPath = `/${seoData.slug}`;
  const canonicalUrl = buildAbsoluteUrl(canonicalPath, baseUrl);

  // Structured Data Schema for Google Rich Snippets
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${canonicalUrl}#webapp`,
        name: `Cortex Online ${langConfig.name} Compiler`,
        url: canonicalUrl,
        applicationCategory: 'DeveloperApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires modern web browser',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
        publisher: {
          '@id': `${baseUrl}/#organization`,
        },
        description: seoData.description,
        featureList: seoData.features,
      },
      {
        '@type': 'FAQPage',
        mainEntity: seoData.faqs.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
          },
        })),
      },
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Online IDE', path: '/ide' },
          { name: `${langConfig.name} Online Compiler`, path: canonicalPath },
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
      <CompilerClientView langConfig={langConfig} seoData={seoData} />
    </>
  );
}
