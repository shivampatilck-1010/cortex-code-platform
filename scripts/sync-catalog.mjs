import fs from 'node:fs';
import path from 'node:path';

const COURSES_DIR = path.resolve('public/courses');
const OUT_FILE = path.resolve('src/data/courses/catalog.ts');

export const COURSE_SLUGS = [
  'python-dsa-mastery',
  'python-programming-foundations',
  'applied-machine-learning-foundations',
  'statistical-thinking-data-pipelines',
  'modern-js-web-architecture',
  'ai-agents-llm-engineering',
  'applied-crypto-secure-systems',
  'modern-cpp-systems',
  'sql-relational-design',
];

function computeStats(course) {
  let notesCount = 0;
  let revisionCount = 0;
  let quizCount = 0;
  let labCount = 0;
  let examCount = 0;
  const lessonIds = [];

  for (const mod of course.modules) {
    for (const item of mod.items) {
      lessonIds.push(item.id);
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
    lessonIds,
    stats: {
      moduleCount: course.modules.length,
      notesCount,
      revisionCount,
      quizCount,
      labCount,
      examCount,
      totalItems: notesCount + revisionCount + quizCount + labCount + examCount,
    },
  };
}

const summaries = COURSE_SLUGS.map((slug) => {
  const filePath = path.join(COURSES_DIR, `${slug}.json`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing course bundle: ${filePath}`);
  }
  const course = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const { lessonIds, stats } = computeStats(course);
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
    lessonIds,
    stats,
  };
});

const content = `import type { CourseSummary } from '@/types/learn';

export const COURSE_SUMMARIES: CourseSummary[] = ${JSON.stringify(summaries, null, 2)};
`;

fs.writeFileSync(OUT_FILE, content, 'utf8');
console.log(`Synced src/data/courses/catalog.ts with ${summaries.length} course summaries.`);
