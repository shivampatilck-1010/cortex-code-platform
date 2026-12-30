import type { Metadata } from 'next';
import React from 'react';
import { CourseCatalog } from '@/components/learn/CourseCatalog';
import {
  buildAbsoluteUrl,
  buildBreadcrumbSchema,
  buildRouteMetadata,
  getSiteUrl,
} from '@/config/seo';
import { COURSE_SUMMARIES } from '@/data/courses/catalog';

export async function generateMetadata(): Promise<Metadata> {
  return buildRouteMetadata({
    title: 'Interactive Coding Courses & CS Curriculum',
    description:
      'Master Python, C++, SQL, data structures, systems programming, and competitive algorithms with interactive courses, labs, quizzes, and exams.',
    path: '/learn',
  });
}

export default function LearnPage() {
  const baseUrl = getSiteUrl();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ItemList',
        name: 'Cortex Interactive CS & Programming Courses',
        itemListElement: COURSE_SUMMARIES.map((course, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: course.title,
          url: buildAbsoluteUrl(`/learn/${course.slug}`, baseUrl),
        })),
      },
      buildBreadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Courses', path: '/learn' },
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
      <CourseCatalog />
    </>
  );
}
