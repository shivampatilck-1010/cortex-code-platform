import type { Course } from '@/types/learn';

export async function loadCourseByIdOrSlug(idOrSlug: string): Promise<Course | undefined> {
  const key = idOrSlug.trim();
  if (!key) {
    return undefined;
  }

  switch (key) {
    case 'python-dsa':
    case 'python-dsa-mastery':
      return (await import('./python-dsa')).pythonDsaCourse;
    case 'python-programming-core':
    case 'python-programming-foundations':
      return (await import('./python-core')).pythonCoreCourse;
    case 'ml-foundations':
    case 'applied-machine-learning-foundations':
      return (await import('./ml-foundations')).mlFoundationsCourse;
    case 'data-science-pipelines':
    case 'statistical-thinking-data-pipelines':
      return (await import('./data-science-pipelines')).dataScienceCourse;
    case 'web-js-architecture':
    case 'modern-js-web-architecture':
      return (await import('./web-js-architecture')).webJsCourse;
    case 'sql-design':
    case 'sql-relational-design':
      return (await import('./sql-design')).sqlDesignCourse;
    case 'cyber-security-basics':
    case 'applied-crypto-secure-systems':
      return (await import('./cyber-security')).cyberSecurityCourse;
    case 'cpp-systems':
    case 'modern-cpp-systems':
      return (await import('./cpp-systems')).cppSystemsCourse;
    default:
      return undefined;
  }
}
