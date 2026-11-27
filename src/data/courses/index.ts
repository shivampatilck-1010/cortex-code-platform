import fs from 'node:fs';
import path from 'node:path';
import type { Course, CourseSummary } from '@/types/learn';
import {
  COURSE_CATEGORIES,
  COURSE_TRACKS,
  findLessonInCourse,
  flattenCourseLessons,
  getCourseStats,
} from './stats';

export {
  COURSE_TRACKS,
  COURSE_CATEGORIES,
  flattenCourseLessons,
  findLessonInCourse,
  getCourseStats,
};

const COURSE_SLUGS = [
  'python-dsa-mastery',
  'python-programming-foundations',
  'applied-machine-learning-foundations',
  'statistical-thinking-data-pipelines',
  'modern-js-web-architecture',
  'ai-agents-llm-engineering',
  'applied-crypto-secure-systems',
  'modern-cpp-systems',
  'sql-relational-design',
] as const;

function loadCoursesFromPublicDir(): Course[] {
  const dir = path.resolve(process.cwd(), 'public', 'courses');
  return COURSE_SLUGS.map((slug) => {
    const filePath = path.join(dir, `${slug}.json`);
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Course;
  });
}

export const COURSES: Course[] = loadCoursesFromPublicDir();

export function toCourseSummary(course: Course): CourseSummary {
  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    track: course.track,
    category: course.category,
    level: course.level,
    description: course.description,
    estimatedHours: course.estimatedHours,
    instructor: course.instructor,
    instructorInit: course.instructorInit,
    featured: course.featured,
    following: course.following,
    popularity: course.popularity,
    publishedOrder: course.publishedOrder,
    poster: course.poster,
    attribution: course.attribution,
    lessonIds: flattenCourseLessons(course).map((item) => item.id),
    stats: getCourseStats(course),
  };
}

export function getCourseByIdOrSlug(idOrSlug: string): Course | undefined {
  const normalized = idOrSlug.trim();
  if (!normalized) {
    return undefined;
  }
  return COURSES.find(
    (course) => course.id === normalized || course.slug === normalized
  );
}

export async function loadCourseByIdOrSlug(idOrSlug: string): Promise<Course | undefined> {
  return getCourseByIdOrSlug(idOrSlug);
}
