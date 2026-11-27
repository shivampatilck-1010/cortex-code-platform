import type { Course } from '@/types/learn';

const COURSE_ID_TO_SLUG: Record<string, string> = {
  'python-dsa': 'python-dsa-mastery',
  'python-dsa-mastery': 'python-dsa-mastery',
  'python-programming-core': 'python-programming-foundations',
  'python-programming-foundations': 'python-programming-foundations',
  'ml-foundations': 'applied-machine-learning-foundations',
  'applied-machine-learning-foundations': 'applied-machine-learning-foundations',
  'data-science-pipelines': 'statistical-thinking-data-pipelines',
  'statistical-thinking-data-pipelines': 'statistical-thinking-data-pipelines',
  'web-js-architecture': 'modern-js-web-architecture',
  'modern-js-web-architecture': 'modern-js-web-architecture',
  'ai-agents': 'ai-agents-llm-engineering',
  'ai-agents-llm-engineering': 'ai-agents-llm-engineering',
  'cyber-security-basics': 'applied-crypto-secure-systems',
  'applied-crypto-secure-systems': 'applied-crypto-secure-systems',
  'cpp-systems': 'modern-cpp-systems',
  'modern-cpp-systems': 'modern-cpp-systems',
  'sql-design': 'sql-relational-design',
  'sql-relational-design': 'sql-relational-design',
};

const courseCache = new Map<string, Course>();
const inflightLoads = new Map<string, Promise<Course | undefined>>();

export async function loadCourseByIdOrSlug(idOrSlug: string): Promise<Course | undefined> {
  const key = idOrSlug.trim();
  if (!key) {
    return undefined;
  }

  const slug = COURSE_ID_TO_SLUG[key];
  if (!slug) {
    return undefined;
  }

  const cached = courseCache.get(slug);
  if (cached) {
    return cached;
  }

  const inflight = inflightLoads.get(slug);
  if (inflight) {
    return inflight;
  }

  const promise = (async () => {
    try {
      const response = await fetch(`/courses/${encodeURIComponent(slug)}.json`, {
        cache: 'force-cache',
      });
      if (!response.ok) {
        return undefined;
      }
      const course = (await response.json()) as Course;
      courseCache.set(slug, course);
      return course;
    } catch {
      return undefined;
    } finally {
      inflightLoads.delete(slug);
    }
  })();

  inflightLoads.set(slug, promise);
  return promise;
}
