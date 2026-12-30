import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'node:url';
import {
  LANGUAGE_SEO_MAP,
  PRODUCTION_SITE_URL,
  STAGING_SITE_URL,
  buildBreadcrumbSchema,
  buildRouteMetadata,
  buildSoftwareAppSchema,
  getSiteUrl,
  resolveRequestSiteUrl,
} from '../src/config/seo';
import { COURSE_SUMMARIES } from '../src/data/courses/catalog';
import { CHALLENGES } from '../src/lib/challenges/challenges-data';
import { buildRobotsManifest, buildSitemapManifest } from '../src/lib/seo/site-manifest';
import { TestHarness, TierExecutionResult, detectEmojisInText } from './test-utils';

export async function runSeoAuditSuite(
  projectRoot = process.cwd()
): Promise<TierExecutionResult> {
  const harness = new TestHarness('Tier 10 - Technical SEO & Schema Audit');

  // SEO.1 - Site URL Resolution & Spoofed Host Protection
  harness.startTest('SEO.1 - Site URL Resolution & Non-Localhost Production Enforcement');
  const origNodeEnv = process.env.NODE_ENV;
  const origAppEnv = process.env.APP_ENV;
  const origPublicUrl = process.env.NEXT_PUBLIC_APP_URL;
  const origGlobalEnv = (globalThis as { env?: unknown }).env;
  const mutEnv = process.env as Record<string, string | undefined>;
  try {
    delete mutEnv.APP_ENV;
    delete mutEnv.NEXT_PUBLIC_APP_URL;
    delete (globalThis as { env?: unknown }).env;
    mutEnv.NODE_ENV = 'production';
    harness.assertEquals(
      getSiteUrl(),
      PRODUCTION_SITE_URL,
      'Production NODE_ENV with unset NEXT_PUBLIC_APP_URL falls back to production workers.dev domain'
    );

    mutEnv.APP_ENV = 'production';
    mutEnv.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    harness.assertEquals(
      getSiteUrl(),
      PRODUCTION_SITE_URL,
      'Production APP_ENV rejects localhost NEXT_PUBLIC_APP_URL fallback'
    );

    mutEnv.APP_ENV = 'staging';
    delete mutEnv.NEXT_PUBLIC_APP_URL;
    harness.assertEquals(
      getSiteUrl(),
      STAGING_SITE_URL,
      'Staging APP_ENV resolves staging workers.dev domain'
    );

    mutEnv.APP_ENV = 'production';
    mutEnv.NEXT_PUBLIC_APP_URL = 'https://cortex.dev///';
    harness.assertEquals(
      getSiteUrl(),
      'https://cortex.dev',
      'Explicit custom domain NEXT_PUBLIC_APP_URL is normalized cleanly'
    );

    const untrustedHeaders = new Headers({
      host: 'evil.example.org',
      'x-forwarded-proto': 'http',
    });
    harness.assertEquals(
      resolveRequestSiteUrl(untrustedHeaders),
      'https://cortex.dev',
      'Untrusted Host header cannot poison canonical or sitemap URL'
    );

    const trustedProdHeaders = new Headers({
      host: 'cortex-code-platform.cortexbuild1.workers.dev',
      'x-forwarded-proto': 'https',
    });
    harness.assertEquals(
      resolveRequestSiteUrl(trustedProdHeaders),
      PRODUCTION_SITE_URL,
      'Trusted production Host resolves exact HTTPS origin'
    );
    harness.endTest('passed');
  } catch (err) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  } finally {
    if (origNodeEnv === undefined) delete mutEnv.NODE_ENV;
    else mutEnv.NODE_ENV = origNodeEnv;
    if (origAppEnv === undefined) delete mutEnv.APP_ENV;
    else mutEnv.APP_ENV = origAppEnv;
    if (origPublicUrl === undefined) delete mutEnv.NEXT_PUBLIC_APP_URL;
    else mutEnv.NEXT_PUBLIC_APP_URL = origPublicUrl;
    if (origGlobalEnv === undefined) delete (globalThis as { env?: unknown }).env;
    else (globalThis as { env?: unknown }).env = origGlobalEnv;
  }

  // SEO.2 - Robots & Sitemap Manifest Completeness
  harness.startTest('SEO.2 - Robots & Sitemap Manifest Completeness and Safety');
  try {
    const robots = buildRobotsManifest(PRODUCTION_SITE_URL);
    harness.assertEquals(
      robots.sitemap,
      `${PRODUCTION_SITE_URL}/sitemap.xml`,
      'robots.txt sitemap points to production HTTPS URL'
    );
    const rulesArr = Array.isArray(robots.rules) ? robots.rules : [robots.rules];
    const disallowList = rulesArr.flatMap((r) =>
      Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []
    );
    harness.assertIncludes(disallowList, '/api/', 'robots disallows /api/');
    harness.assertIncludes(disallowList, '/classroom/', 'robots disallows /classroom/');
    harness.assert(!disallowList.includes('/_next/'), 'robots does not block /_next/ static assets');

    const sitemap = buildSitemapManifest(PRODUCTION_SITE_URL);
    const urls = sitemap.map((item) => item.url);
    const uniqueUrls = new Set(urls);
    harness.assertEquals(urls.length, uniqueUrls.size, 'Sitemap must contain zero duplicate URLs');

    for (const u of urls) {
      harness.assert(
        u.startsWith(`${PRODUCTION_SITE_URL}/`),
        `Sitemap URL must use production origin: ${u}`
      );
      harness.assert(!u.includes('localhost'), `Sitemap URL must never include localhost: ${u}`);
    }

    const expectedCorePaths = [
      '/',
      '/suites/ide',
      '/suites/classroom',
      '/suites/lockdown',
      '/ide',
      '/challenges',
      '/learn',
      '/compare',
      '/lockdown',
      '/lockdown/download',
      '/security',
      '/privacy',
      '/terms',
    ];
    for (const p of expectedCorePaths) {
      const target = p === '/' ? `${PRODUCTION_SITE_URL}/` : `${PRODUCTION_SITE_URL}${p}`;
      harness.assert(uniqueUrls.has(target), `Sitemap includes core path ${p}`);
    }

    for (const forbidden of ['/dashboard', '/admin', '/login', '/register', '/files']) {
      harness.assert(
        !uniqueUrls.has(`${PRODUCTION_SITE_URL}${forbidden}`),
        `Sitemap excludes non-indexable route ${forbidden}`
      );
    }

    for (const lang of Object.values(LANGUAGE_SEO_MAP)) {
      harness.assert(
        uniqueUrls.has(`${PRODUCTION_SITE_URL}/${lang.slug}`),
        `Sitemap includes compiler slug /${lang.slug}`
      );
    }
    for (const course of COURSE_SUMMARIES) {
      harness.assert(
        uniqueUrls.has(`${PRODUCTION_SITE_URL}/learn/${course.slug}`),
        `Sitemap includes course slug /learn/${course.slug}`
      );
    }
    const nonSqlChallenges = CHALLENGES.filter((c) => c.track !== 'SQL');
    for (const challenge of nonSqlChallenges) {
      harness.assert(
        uniqueUrls.has(`${PRODUCTION_SITE_URL}/challenges/${challenge.id}`),
        `Sitemap includes challenge /challenges/${challenge.id}`
      );
    }
    harness.assertGreaterThanOrEqual(
      sitemap.length,
      expectedCorePaths.length + Object.keys(LANGUAGE_SEO_MAP).length + COURSE_SUMMARIES.length + nonSqlChallenges.length,
      'Sitemap includes all public hubs, suites, compilers, courses, and non-SQL challenges'
    );
    harness.endTest('passed');
  } catch (err) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // SEO.3 - Metadata & JSON-LD Schema Integrity
  harness.startTest('SEO.3 - Compiler Metadata, Schema Parity & Root Layout Cleanup');
  try {
    const slugSet = new Set<string>();
    const titleSet = new Set<string>();
    for (const [key, cfg] of Object.entries(LANGUAGE_SEO_MAP)) {
      harness.assert(!slugSet.has(cfg.slug), `Unique compiler slug for ${key}`);
      slugSet.add(cfg.slug);
      harness.assert(!titleSet.has(cfg.title), `Unique compiler title for ${key}`);
      titleSet.add(cfg.title);
      harness.assert(
        !cfg.title.includes('— Cortex') && !cfg.title.includes('| Cortex'),
        `Compiler title for ${key} must not pre-append Cortex brand suffix`
      );
    }

    const breadcrumb = buildBreadcrumbSchema(
      [
        { name: 'Home', path: '/' },
        { name: 'Python', path: '/python-online-compiler' },
      ],
      PRODUCTION_SITE_URL
    );
    harness.assertEquals(breadcrumb['@type'], 'BreadcrumbList', 'Valid BreadcrumbList schema type');
    harness.assertEquals(
      breadcrumb.itemListElement[1].item,
      `${PRODUCTION_SITE_URL}/python-online-compiler`,
      'Breadcrumb item uses absolute URL'
    );

    const appSchema = buildSoftwareAppSchema({
      idFragment: 'test',
      name: 'Cortex IDE',
      path: '/ide',
      description: 'Cloud IDE',
      baseUrl: PRODUCTION_SITE_URL,
    });
    harness.assert(!('aggregateRating' in appSchema), 'No fabricated aggregateRating in schema');

    const meta = buildRouteMetadata({
      title: 'Test Route',
      description: 'Test Description',
      path: '/compare',
      noIndex: true,
    });
    harness.assertEquals(meta.alternates?.canonical, '/compare', 'buildRouteMetadata preserves canonical');
    harness.assertEquals((meta.robots as { index?: boolean })?.index, false, 'buildRouteMetadata sets noindex');

    const layoutSrc = fs.readFileSync(path.join(projectRoot, 'src/app/layout.tsx'), 'utf8');
    harness.assert(!layoutSrc.includes("canonical: '/'"), 'Root layout does not override child canonicals to /');
    harness.assert(!layoutSrc.includes('aggregateRating'), 'Root layout removes fabricated aggregateRating');
    harness.assert(!layoutSrc.includes('FAQPage'), 'Root layout removes sitewide FAQPage');
    harness.assert(!layoutSrc.includes('SearchAction'), 'Root layout removes broken ?search= SearchAction');
    harness.assertIncludes(
      layoutSrc,
      'IP5ZojZgsUaIWsfh-RTn_rwHKeHNAhVge6iRmYOCBkI',
      'Root layout includes Google Search Console verification token'
    );

    const homeSrc = fs.readFileSync(path.join(projectRoot, 'src/app/page.tsx'), 'utf8');
    harness.assert(!homeSrc.includes("'use client'"), 'Homepage src/app/page.tsx is a Server Component');
    harness.assertIncludes(homeSrc, 'generateMetadata', 'Homepage exports generateMetadata');
    harness.assertIncludes(homeSrc, "canonical: '/'", 'Homepage sets self-referencing canonical /');
    harness.assertIncludes(homeSrc, 'LandingHeaderNav', 'Homepage renders LandingHeaderNav');
    harness.assertIncludes(homeSrc, 'LandingFooter', 'Homepage renders LandingFooter');

    const ideSrc = fs.readFileSync(path.join(projectRoot, 'src/app/ide/page.tsx'), 'utf8');
    harness.assert(
      !ideSrc.includes('Supported Online Compilers & Runtimes'),
      'IDE page removes hidden sr-only keyword stuffing section'
    );
    harness.endTest('passed');
  } catch (err) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  // SEO.4 - Noindex Layouts, Internal Links, Headings & Worker Headers + Zero Emojis
  harness.startTest('SEO.4 - Private Noindex Layouts, Internal Links & Zero-Emoji Contract');
  try {
    const noindexLayouts = [
      'src/app/login/layout.tsx',
      'src/app/register/layout.tsx',
      'src/app/forgot-password/layout.tsx',
      'src/app/reset-password/layout.tsx',
      'src/app/dashboard/layout.tsx',
      'src/app/admin/layout.tsx',
      'src/app/files/layout.tsx',
      'src/app/classroom/layout.tsx',
      'src/app/lockdown/workspace/layout.tsx',
      'src/app/room/layout.tsx',
    ];
    for (const rel of noindexLayouts) {
      const fullPath = path.join(projectRoot, rel);
      harness.assert(fs.existsSync(fullPath), `${rel} must exist`);
      const content = fs.readFileSync(fullPath, 'utf8');
      harness.assertIncludes(content, 'noIndex: true', `${rel} must enforce noIndex: true`);
    }

    const footerSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/landing/LandingFooter.tsx'),
      'utf8'
    );
    harness.assertIncludes(footerSrc, '/python-online-compiler', 'Footer links canonical Python compiler');
    harness.assertIncludes(footerSrc, '/cpp-online-compiler', 'Footer links canonical C++ compiler');
    harness.assertIncludes(footerSrc, '/suites/ide', 'Footer links Cloud IDE suite');
    harness.assertIncludes(footerSrc, '/suites/classroom', 'Footer links Classroom suite');
    harness.assertIncludes(footerSrc, '/suites/lockdown', 'Footer links Lockdown suite');
    harness.assert(!footerSrc.includes('href="/python"'), 'Footer no longer links alias /python');
    harness.assert(!footerSrc.includes('href="/cpp"'), 'Footer no longer links alias /cpp');

    const compilerSrc = fs.readFileSync(path.join(projectRoot, 'src/app/[compiler]/page.tsx'), 'utf8');
    harness.assertIncludes(
      compilerSrc,
      'const canonicalPath = `/${seoData.slug}`',
      'Compiler route canonicalizes aliases onto seoData.slug'
    );

    const compareClientSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/compare/CompareWorkspaceClient.tsx'),
      'utf8'
    );
    harness.assertIncludes(compareClientSrc, '<h1', 'Compare page includes semantic H1');

    const workerSrc = fs.readFileSync(path.join(projectRoot, 'src/worker.ts'), 'utf8');
    harness.assertIncludes(workerSrc, 'X-Robots-Tag', 'Worker sets X-Robots-Tag for private paths');
    harness.assertIncludes(
      workerSrc,
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
      'Worker enables public edge caching for anonymous SEO responses'
    );
    harness.assertIncludes(
      workerSrc,
      'collapsedAssetPath',
      'Worker normalizes duplicate slashes on /sitemap.xml and /robots.txt'
    );

    const middlewareSrc = fs.readFileSync(path.join(projectRoot, 'src/middleware.ts'), 'utf8');
    harness.assertIncludes(
      middlewareSrc,
      'X-Robots-Tag',
      'Next.js middleware enforces X-Robots-Tag on protected/auth routes'
    );

    const challengesLayoutSrc = fs.readFileSync(
      path.join(projectRoot, 'src/app/challenges/layout.tsx'),
      'utf8'
    );
    harness.assertIncludes(
      challengesLayoutSrc,
      'isLayoutTemplateBoundary: true',
      'challenges/layout.tsx preserves | Cortex template for child challenge pages'
    );

    const lockdownLayoutSrc = fs.readFileSync(
      path.join(projectRoot, 'src/app/lockdown/layout.tsx'),
      'utf8'
    );
    harness.assertIncludes(
      lockdownLayoutSrc,
      'isLayoutTemplateBoundary: true',
      'lockdown/layout.tsx preserves | Cortex template for child lockdown pages'
    );

    const coursePlayerSrc = fs.readFileSync(
      path.join(projectRoot, 'src/components/learn/CoursePlayerClient.tsx'),
      'utf8'
    );
    harness.assertIncludes(
      coursePlayerSrc,
      '<Suspense fallback={<CourseLoadingShell ssrCourse={ssrCourse} />}>',
      'CoursePlayerClient passes SSR course shell to Suspense fallback for HTML heading parity'
    );

    const emojiCheckedFiles = [
      'src/config/seo.ts',
      'src/config/env.ts',
      'src/lib/seo/site-manifest.ts',
      'src/app/robots.ts',
      'src/app/sitemap.ts',
      'src/app/layout.tsx',
      'src/app/page.tsx',
      'src/app/[compiler]/page.tsx',
      'src/app/[compiler]/CompilerClientView.tsx',
      'src/app/ide/layout.tsx',
      'src/app/compare/page.tsx',
      'src/app/learn/page.tsx',
      'src/app/learn/[courseId]/page.tsx',
      'src/app/challenges/layout.tsx',
      'src/app/challenges/[id]/page.tsx',
      'src/app/suites/ide/page.tsx',
      'src/app/suites/classroom/page.tsx',
      'src/app/suites/lockdown/page.tsx',
      'src/app/lockdown/layout.tsx',
      'src/app/lockdown/page.tsx',
      'src/app/lockdown/download/page.tsx',
      'src/app/security/page.tsx',
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
      'src/worker.ts',
      'tests/seo-audit.test.ts',
    ];
    for (const rel of emojiCheckedFiles) {
      const violations = detectEmojisInText(
        fs.readFileSync(path.join(projectRoot, rel), 'utf8'),
        rel
      );
      harness.assertEquals(violations.length, 0, `${rel} contains zero emojis`);
    }
    harness.endTest('passed');
  } catch (err) {
    harness.endTest('failed', err instanceof Error ? err.message : String(err));
  }

  return harness.getSummary();
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  runSeoAuditSuite().then((summary) => {
    for (const tc of summary.results) {
      const badge = tc.status === 'passed' ? '[PASS]' : '[FAIL]';
      console.log(`${badge} ${tc.name} (${tc.assertionCount} assertions)`);
      if (tc.error) console.log(`  ERROR: ${tc.error}`);
    }
    if (!summary.passed) process.exit(1);
    console.log('All SEO audit tests passed!');
  });
}
