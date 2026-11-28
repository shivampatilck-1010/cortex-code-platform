import fs from 'node:fs';
import path from 'node:path';

const COURSES_DIR = path.resolve('public/courses');
const files = fs.existsSync(COURSES_DIR)
  ? fs.readdirSync(COURSES_DIR).filter((f) => f.endsWith('.json')).sort()
  : [];

if (files.length === 0) {
  console.error('FAIL: No course JSON files found in public/courses/');
  process.exit(1);
}

function countOpeningFences(md) {
  let fences = 0;
  for (const line of String(md || '').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) fences++;
  }
  return fences;
}

function stripFencedBlocks(md) {
  const out = [];
  let inFence = false;
  for (const line of String(md || '').split(/\r?\n/)) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) out.push(line);
  }
  return out.join('\n');
}

function checkAnswerDistribution(file, item, failuresRef) {
  const qs = item.questions || [];
  if (qs.length < 10) return;
  const counts = {};
  for (const q of qs) {
    const idx = q.correctIndex;
    counts[idx] = (counts[idx] || 0) + 1;
  }
  const maxSlot = Math.max(...Object.values(counts));
  const limit = Math.ceil(qs.length * 0.6);
  if (maxSlot > limit) {
    console.error(
      `  FAIL [${file} -> ${item.id}]: Answer-index bias (${maxSlot}/${qs.length} questions share one slot; max allowed ${limit}). Distribution=${JSON.stringify(counts)}`
    );
    failuresRef.count++;
  }
}

const failuresRef = { count: 0 };

for (const file of files) {
  const course = JSON.parse(fs.readFileSync(path.join(COURSES_DIR, file), 'utf8'));
  const items = course.modules.flatMap((m) => m.items);
  const notes = items.filter((i) => i.type === 'notes');
  const quizzes = items.filter((i) => i.type === 'quiz');
  const exams = items.filter((i) => i.type === 'exam');
  const labs = items.filter((i) => i.type === 'lab');
  const revisions = items.filter((i) => i.type === 'revision');

  const noteWordCounts = notes.map((n) => {
    const text = n.markdown || JSON.stringify(n.sections || '');
    return text.split(/\s+/).filter(Boolean).length;
  });
  const totalWords = noteWordCounts.reduce((a, b) => a + b, 0);
  const avgWords = notes.length ? Math.round(totalWords / notes.length) : 0;

  console.log(
    `\nChecking ${file}: ${course.modules.length} modules, ${items.length} items (${notes.length} notes [avg ${avgWords}w, total ${totalWords}w], ${quizzes.length} quizzes, ${labs.length} labs, ${revisions.length} rev, ${exams.length} exams)`
  );

  if (course.modules.length < 6) {
    console.error(`  FAIL [${file}]: Needs at least 6 modules (found ${course.modules.length})`);
    failuresRef.count++;
  }

  if (notes.length < 10) {
    console.error(`  FAIL [${file}]: Needs at least 10 full reading notes (found ${notes.length})`);
    failuresRef.count++;
  }

  if (totalWords < 12000 || avgWords < 900) {
    console.error(
      `  FAIL [${file}]: Insufficient university reading depth (totalWords=${totalWords}, avgWords=${avgWords}; min 12000 total & 900 avg)`
    );
    failuresRef.count++;
  }

  noteWordCounts.forEach((words, idx) => {
    const n = notes[idx];
    if (words < 500) {
      console.error(`  FAIL [${file} -> ${n.id}]: Reading note too short (${words} words; min 500)`);
      failuresRef.count++;
    }
    const md = n.markdown || '';
    if (md) {
      const fenceCount = countOpeningFences(md);
      if (fenceCount % 2 !== 0) {
        console.error(`  FAIL [${file} -> ${n.id}]: Unbalanced Markdown code fences (count=${fenceCount})`);
        failuresRef.count++;
      }
      const proseOnly = stripFencedBlocks(md);
      const proseNoInlineCode = proseOnly.replace(/`[^`\n]+`/g, '');
      if (
        /^\s*\.\.\s+(?:doctest|method|function|class|module|highlight|testsetup|testcode|testoutput|seealso|impl-detail|parsed-literal|tabularcolumns|versionremoved)::/m.test(
          proseOnly
        ) ||
        /^\s*\.\.\s+(?:_[a-zA-Z0-9-]+:|%|XXX\b)/m.test(proseOnly) ||
        /^:\s*$/m.test(proseOnly)
      ) {
        console.error(`  FAIL [${file} -> ${n.id}]: Raw Sphinx/RST directive, comment, or stray ':' line leaked`);
        failuresRef.count++;
      }
      if (
        /:(?:(?:py|c):)?(?:func|meth|class|mod|data|const|attr|ref|doc|term|exc|code|keyword|file|samp|literal|dfn|kbd|opcode):`[^`]+`/.test(
          proseOnly
        )
      ) {
        console.error(`  FAIL [${file} -> ${n.id}]: Unreplaced Sphinx inline role (:func:/:code:/etc.) leaked`);
        failuresRef.count++;
      }
      if (/<(?:prompt|userinput|computeroutput|varlistentry|tgroup|informaltable)\b|<co\s*\/>|`mvcc-isolevel-table`/i.test(md)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Raw PostgreSQL SGML tag or unresolved table xref leaked`);
        failuresRef.count++;
      }
      if (/<\/?(?:dl|dt|dd|sub|sup|u)\b[^>]*>/i.test(proseNoInlineCode)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Raw HTML formatting tag (<dl>/<sub>/<sup>/<u>) leaked outside code`);
        failuresRef.count++;
      }
      if (
        /&(?:nbsp|zwsp|Ropf|Nopf|Zopf|Qopf|sigma|Sigma|mu|infin|rarr|larr|radic|times|pm|plusmn|le|leq|ge|geq|ne|asymp|ldquo|rdquo|hellip);/i.test(
          proseNoInlineCode
        )
      ) {
        console.error(`  FAIL [${file} -> ${n.id}]: Raw HTML/XML entity (&Ropf;/&zwsp;/&nbsp;/etc.) leaked in prose`);
        failuresRef.count++;
      }
      if (/^\s*(?:\*\s*)?\?\?\?/m.test(proseNoInlineCode) || /#\?\?\?/.test(proseNoInlineCode) || /\?\?\?\s*$/.test(proseNoInlineCode)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Unfinished editorial '???' marker leaked`);
        failuresRef.count++;
      }
      if (/!?\[[^\]]*\]\((?!https?:\/\/|#|mailto:)[^)]+\)/.test(proseNoInlineCode)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Unresolved relative Markdown link/image leaked`);
        failuresRef.count++;
      }
      if (/\|\s*!\[[^\]]*Sketchnote/i.test(proseOnly)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Broken 1-column Sketchnote layout table leaked`);
        failuresRef.count++;
      }
      if (/\\\$\{/.test(md)) {
        console.error(`  FAIL [${file} -> ${n.id}]: Literal escaped \\$\\{ found in Markdown code`);
        failuresRef.count++;
      }
    }
  });

  if (revisions.length === 0) {
    console.error(`  FAIL [${file}]: Missing quick revision deck`);
    failuresRef.count++;
  }
  for (const rev of revisions) {
    if (!rev.flashcards || rev.flashcards.length < 6) {
      console.error(`  FAIL [${file} -> ${rev.id}]: Revision needs >= 6 flashcards (found ${rev.flashcards?.length || 0})`);
      failuresRef.count++;
    }
    if (!rev.commonMistakes || rev.commonMistakes.length < 2) {
      console.error(`  FAIL [${file} -> ${rev.id}]: Revision needs >= 2 commonMistakes`);
      failuresRef.count++;
    }
    if (!rev.summaryPoints || rev.summaryPoints.length < 3) {
      console.error(`  FAIL [${file} -> ${rev.id}]: Revision needs >= 3 summaryPoints`);
      failuresRef.count++;
    }
  }

  const seenPrompts = new Set();

  for (const q of quizzes) {
    if (!q.questions || q.questions.length < 10) {
      console.error(
        `  FAIL [${file} -> ${q.id}]: Quiz needs >= 10 questions (found ${q.questions?.length || 0})`
      );
      failuresRef.count++;
    }
    checkAnswerDistribution(file, q, failuresRef);
    for (const item of q.questions || []) {
      const norm = item.prompt.trim().toLowerCase();
      if (seenPrompts.has(norm)) {
        console.error(`  FAIL [${file} -> ${q.id}]: Duplicate question prompt "${item.prompt.slice(0, 60)}"`);
        failuresRef.count++;
      }
      seenPrompts.add(norm);
    }
  }

  if (exams.length === 0) {
    console.error(`  FAIL [${file}]: Missing final certification exam`);
    failuresRef.count++;
  }

  const maxExamCount = Math.max(0, ...exams.map((ex) => ex.questions?.length || 0));
  if (maxExamCount < 25) {
    console.error(`  FAIL [${file}]: Final exam needs >= 25 questions (max found ${maxExamCount})`);
    failuresRef.count++;
  }

  for (const ex of exams) {
    if (!ex.questions || ex.questions.length < 15) {
      console.error(
        `  FAIL [${file} -> ${ex.id}]: Exam needs >= 15 questions (found ${ex.questions?.length || 0})`
      );
      failuresRef.count++;
    }
    checkAnswerDistribution(file, ex, failuresRef);
    for (const item of ex.questions || []) {
      const norm = item.prompt.trim().toLowerCase();
      if (seenPrompts.has(norm)) {
        console.error(`  FAIL [${file} -> ${ex.id}]: Duplicate exam question prompt "${item.prompt.slice(0, 60)}"`);
        failuresRef.count++;
      }
      seenPrompts.add(norm);
    }
  }
}

if (failuresRef.count > 0) {
  console.error(`\nCourse Depth Audit FAILED with ${failuresRef.count} issue(s). Expand thin lessons or assessments before finishing.`);
  process.exit(1);
}

console.log('\nPASS: All 9 courses meet CortexLearn university & exam depth standards.');
