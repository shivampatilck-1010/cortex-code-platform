import type { MetadataRoute } from 'next';
import { LANGUAGE_SEO_MAP } from '@/config/seo';
import { COURSE_SUMMARIES } from '@/data/courses/catalog';
import { CHALLENGES } from '@/lib/challenges/challenges-data';

const SITE_LAST_UPDATED = new Date('2026-12-30T00:00:00.000Z');

export function buildRobotsManifest(baseUrl: string): MetadataRoute.Robots {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/classroom/', '/lockdown/workspace', '/room/'],
      },
    ],
    sitemap: `${normalizedBase}/sitemap.xml`,
    host: normalizedBase,
  };
}

export function buildSitemapManifest(baseUrl: string): MetadataRoute.Sitemap {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  const pushEntry = (
    routePath: string,
    changeFrequency: NonNullable<MetadataRoute.Sitemap[number]['changeFrequency']>,
    priority: number
  ) => {
    const normalizedPath =
      routePath === '/' ? '' : routePath.startsWith('/') ? routePath : `/${routePath}`;
    const url = `${normalizedBase}${normalizedPath || '/'}`;
    if (seen.has(url)) return;
    seen.add(url);
    entries.push({
      url,
      lastModified: SITE_LAST_UPDATED,
      changeFrequency,
      priority,
    });
  };

  // Core landing & product suite pages
  pushEntry('/', 'daily', 1.0);
  pushEntry('/suites/ide', 'weekly', 0.95);
  pushEntry('/suites/classroom', 'weekly', 0.95);
  pushEntry('/suites/lockdown', 'weekly', 0.95);

  // Interactive public workspaces & tools
  pushEntry('/ide', 'weekly', 0.9);
  pushEntry('/challenges', 'daily', 0.9);
  pushEntry('/learn', 'daily', 0.9);
  pushEntry('/compare', 'weekly', 0.85);
  pushEntry('/lockdown', 'weekly', 0.8);
  pushEntry('/lockdown/download', 'monthly', 0.75);

  // Trust, security & legal documentation
  pushEntry('/security', 'monthly', 0.7);
  pushEntry('/privacy', 'yearly', 0.4);
  pushEntry('/terms', 'yearly', 0.4);

  // 16 Language compiler & interpreter landing pages
  const topLanguageSlugs = new Set([
    'python-online-compiler',
    'cpp-online-compiler',
    'javascript-online-compiler',
    'java-online-compiler',
  ]);
  for (const lang of Object.values(LANGUAGE_SEO_MAP)) {
    pushEntry(`/${lang.slug}`, 'weekly', topLanguageSlugs.has(lang.slug) ? 0.9 : 0.85);
  }

  // Interactive mastery courses
  for (const course of COURSE_SUMMARIES) {
    pushEntry(`/learn/${course.slug}`, 'weekly', 0.8);
  }

  // Algorithmic coding challenges (Programming / DSA track)
  for (const challenge of CHALLENGES) {
    if (challenge.track === 'SQL') continue;
    pushEntry(`/challenges/${challenge.id}`, 'monthly', 0.7);
  }

  return entries;
}
