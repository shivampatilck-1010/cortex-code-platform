import type { Course, CourseSummary } from '@/types/learn';
import { pythonDsaCourse } from './python-dsa';
import { pythonCoreCourse } from './python-core';
import { mlFoundationsCourse } from './ml-foundations';
import { dataScienceCourse } from './data-science-pipelines';
import { webJsCourse } from './web-js-architecture';
import { cyberSecurityCourse } from './cyber-security';
import { cppSystemsCourse } from './cpp-systems';
import { sqlDesignCourse } from './sql-design';
import {
  COURSE_CATEGORIES,
  COURSE_TRACKS,
  findLessonInCourse,
  flattenCourseLessons,
  getCourseStats,
} from './stats';
import { loadCourseByIdOrSlug } from './loader';

export {
  COURSE_TRACKS,
  COURSE_CATEGORIES,
  flattenCourseLessons,
  findLessonInCourse,
  getCourseStats,
  loadCourseByIdOrSlug,
};

export const COURSES: Course[] = [
  pythonDsaCourse,
  pythonCoreCourse,
  mlFoundationsCourse,
  dataScienceCourse,
  webJsCourse,
  cyberSecurityCourse,
  cppSystemsCourse,
  sqlDesignCourse,
];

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
