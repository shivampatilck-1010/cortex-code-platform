import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import CoursePlayerClient from '@/components/learn/CoursePlayerClient';
import { COURSE_SUMMARIES } from '@/data/courses/catalog';
import {
  buildAbsoluteUrl,
  buildBreadcrumbSchema,
  buildRouteMetadata,
  getSiteUrl,
} from '@/config/seo';

interface CoursePageProps {
  params: Promise<{ courseId: string }>;
}

function findCourseSummary(courseIdOrSlug: string) {
  return COURSE_SUMMARIES.find((c) => c.slug === courseIdOrSlug || c.id === courseIdOrSlug);
}

export function generateStaticParams() {
  return COURSE_SUMMARIES.map((course) => ({
    courseId: course.slug,
  }));
}

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { courseId } = await params;
  const course = findCourseSummary(courseId);
  if (!course) {
    notFound();
  }

  return buildRouteMetadata({
    title: `${course.title} (${course.level})`,
    description: course.description.slice(0, 155),
    path: `/learn/${course.slug}`,
    keywords: [course.track, course.category, course.level, 'coding course', 'Cortex Learn'],
  });
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { courseId } = await params;
  const course = findCourseSummary(courseId);
  if (!course) {
    notFound();
  }

  const baseUrl = getSiteUrl();
  const canonicalPath = `/learn/${course.slug}`;
  const canonicalUrl = buildAbsoluteUrl(canonicalPath, baseUrl);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Course',
        '@id': `${canonicalUrl}#course`,
        name: course.title,
        description: course.description,
        url: canonicalUrl,
        educationalLevel: course.level,
        teaches: `${course.track} — ${course.category}`,
        timeRequired: `PT${course.estimatedHours}H`,
        provider: {
          '@id': `${baseUrl}/#organization`,
        },
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          category: 'Free',
          availability: 'https://schema.org/InStock',
        },
      },
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Courses', path: '/learn' },
          { name: course.title, path: canonicalPath },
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
      <CoursePlayerClient ssrCourse={course} />
    </>
  );
}
