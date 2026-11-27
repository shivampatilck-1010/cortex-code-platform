import fs from 'node:fs';
import path from 'node:path';

const COURSES_DIR = path.resolve('public/courses');
const files = fs.existsSync(COURSES_DIR)
  ? fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith('.json'))
  : [];

if (files.length === 0) {
  console.error('FAIL: No course JSON files found in public/courses/');
  process.exit(1);
}

let failures = 0;

for (const file of files) {
  const course = JSON.parse(fs.readFileSync(path.join(COURSES_DIR, file), 'utf8'));
  const items = course.modules.flatMap((m) => m.items);
  const notes = items.filter((i) => i.type === 'notes');
  const quizzes = items.filter((i) => i.type === 'quiz');
  const exams = items.filter((i) => i.type === 'exam');

  console.log(
    `\nChecking ${file}: ${course.modules.length} modules, ${items.length} items (${notes.length} notes, ${quizzes.length} quizzes, ${exams.length} exams)`
  );

  if (course.modules.length < 3) {
    console.error(`  FAIL [${file}]: Needs at least 3 modules (found ${course.modules.length})`);
    failures++;
  }

  for (const n of notes) {
    const text = n.markdown || JSON.stringify(n.sections || '');
    const words = text.split(/\s+/).filter(Boolean).length;
    if (words < 500) {
      console.error(`  FAIL [${file} -> ${n.id}]: Reading note too short (${words} words; min 500)`);
      failures++;
    }
  }

  for (const q of quizzes) {
    if (!q.questions || q.questions.length < 5) {
      console.error(
        `  FAIL [${file} -> ${q.id}]: Quiz needs >= 5 questions (found ${q.questions?.length || 0})`
      );
      failures++;
    }
  }

  for (const ex of exams) {
    if (!ex.questions || ex.questions.length < 10) {
      console.error(
        `  FAIL [${file} -> ${ex.id}]: Exam needs >= 10 questions (found ${ex.questions?.length || 0})`
      );
      failures++;
    }
  }
}

if (failures > 0) {
  console.error(`\nCourse Depth Audit FAILED with ${failures} issue(s). Expand thin lessons before finishing.`);
  process.exit(1);
}

console.log('\nPASS: All courses meet CortexLearn depth & quality standards.');
