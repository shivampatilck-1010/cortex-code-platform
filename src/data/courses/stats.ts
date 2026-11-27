import type {
  Course,
  CourseCategory,
  CourseModule,
  CourseStats,
  CourseTrack,
  LessonItem,
} from '@/types/learn';

export const COURSE_TRACKS: readonly ['All Tracks', ...CourseTrack[]] = [
  'All Tracks',
  'Python & DSA',
  'Systems & C++',
  'SQL & Data',
  'AI & ML',
] as const;

export const COURSE_CATEGORIES: readonly ['All Courses', ...CourseCategory[]] = [
  'All Courses',
  'Data Structures',
  'Programming',
  'Machine Learning',
  'Data Science',
  'Web Development',
  'Databases & SQL',
  'Cyber Security',
  'Systems & C++',
] as const;

export function flattenCourseLessons(course: Course): LessonItem[] {
  return course.modules.flatMap((mod) => mod.items);
}

export function findLessonInCourse(
  course: Course,
  lessonId: string
):
  | {
      module: CourseModule;
      moduleIndex: number;
      item: LessonItem;
      flatIndex: number;
    }
  | undefined {
  const normalized = lessonId.trim();
  if (!normalized) {
    return undefined;
  }

  let flatIndex = 0;
  for (let moduleIndex = 0; moduleIndex < course.modules.length; moduleIndex++) {
    const mod = course.modules[moduleIndex];
    for (const item of mod.items) {
      if (item.id === normalized) {
        return {
          module: mod,
          moduleIndex,
          item,
          flatIndex,
        };
      }
      flatIndex++;
    }
  }

  return undefined;
}

export function getCourseStats(course: Course): CourseStats {
  let notesCount = 0;
  let revisionCount = 0;
  let quizCount = 0;
  let labCount = 0;
  let examCount = 0;

  for (const mod of course.modules) {
    for (const item of mod.items) {
      switch (item.type) {
        case 'notes':
          notesCount++;
          break;
        case 'revision':
          revisionCount++;
          break;
        case 'quiz':
          quizCount++;
          break;
        case 'lab':
          labCount++;
          break;
        case 'exam':
          examCount++;
          break;
      }
    }
  }

  return {
    moduleCount: course.modules.length,
    notesCount,
    revisionCount,
    quizCount,
    labCount,
    examCount,
    totalItems: notesCount + revisionCount + quizCount + labCount + examCount,
  };
}
