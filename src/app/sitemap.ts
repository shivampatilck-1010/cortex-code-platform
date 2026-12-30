import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { resolveRequestSiteUrl } from '@/config/seo';
import { buildSitemapManifest } from '@/lib/seo/site-manifest';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = resolveRequestSiteUrl(await headers());
  return buildSitemapManifest(baseUrl);
}
