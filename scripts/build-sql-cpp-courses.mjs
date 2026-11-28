import fs from 'node:fs';
import path from 'node:path';
import { balanceCodeFences } from './ingest-courses.mjs';
import {
  balanceQuestionOptions,
  cleanCourseTitles,
  parseSgmlSect1,
  parseSgmlToMarkdown,
  sanitizeEducationalProse,
  sliceMarkdownSections,
  takeUniqueCourseQuestions,
} from './parsers.mjs';
import { CPP_EXAM_QUESTIONS, SQL_EXAM_QUESTIONS } from './question-banks-cs.mjs';

const OUT_DIR = path.resolve('public/courses');
const TMP_DIR = path.resolve('.tmp-curricula');
const CONTENT_DIR = path.resolve('scripts/content');

function selectByIndices(bank, indices) {
  return indices.map((i) => balanceQuestionOptions(bank[i], i + 17)).filter(Boolean);
}

function remainingByIndices(bank, usedSets) {
  const used = new Set(usedSets.flat());
  return bank
    .map((q, idx) => ({ q, idx }))
    .filter(({ idx }) => !used.has(idx))
    .map(({ q, idx }) => balanceQuestionOptions(q, idx + 31));
}

function readAuthorMd(filename) {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, filename), 'utf8');
  return balanceCodeFences(sanitizeEducationalProse(raw.trim())).trim();
}

function readPostgresSgml(filename) {
  const raw = fs.readFileSync(path.join(TMP_DIR, 'postgres-docs/doc/src/sgml', filename), 'utf8');
  return balanceCodeFences(parseSgmlToMarkdown(raw)).trim();
}

function readPostgresSlice(filename, sect1Ids) {
  const raw = fs.readFileSync(path.join(TMP_DIR, 'postgres-docs/doc/src/sgml', filename), 'utf8');
  return balanceCodeFences(parseSgmlSect1(raw, sect1Ids)).trim();
}

function readModernCppFeature(filename) {
  const raw = fs.readFileSync(path.join(TMP_DIR, 'modern-cpp-features', filename), 'utf8');
  const firstHeading = raw.search(/^#\s+/m);
  let trimmed = firstHeading > 0 ? raw.slice(firstHeading) : raw;
  trimmed = trimmed
    .replace(/\n##\s+Acknowledgements[\s\S]*$/i, '')
    .replace(/\[([^\]]+)\]\((?!https?:\/\/|#|mailto:)[^)]+\)/gi, '$1');
  return balanceCodeFences(sanitizeEducationalProse(trimmed)).trim();
}

function splitMarkdownOutsideFences(md, headingRegex, part2Prefix = '') {
  const lines = md.split('\n');
  let inFence = false;
  let splitIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^```/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (!inFence && /^#{1,3}\s+/.test(lines[i]) && headingRegex.test(lines[i])) {
      splitIdx = i;
      break;
    }
  }
  if (splitIdx <= 0) {
    throw new Error(`Could not find split heading ${headingRegex} in document`);
  }
  const part1 = balanceCodeFences(lines.slice(0, splitIdx).join('\n').trim());
  const rawPart2 = lines.slice(splitIdx).join('\n').trim();
  const part2 = balanceCodeFences(part2Prefix ? `${part2Prefix}\n\n${rawPart2}` : rawPart2);
  return [part1, part2];
}

// =========================================================================
// BUILD COURSE 3: SQL & RELATIONAL DESIGN (9 MODULES, 21 CHAPTERS, 6 LABS)
// =========================================================================
function buildSqlCourse() {
  const seenPrompts = new Set();

  // 7 Module Quizzes * 12Q = 84Q; Midterm = 20Q; Final = 30Q -> 134 unique Qs from 150 pool!
  const sqlQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 89, 90, 91, 92, 93],
    m0sec: [7, 8, 9, 94, 95, 96, 97, 98, 99, 100, 101, 134],
    m1filter: [10, 11, 12, 13, 19, 43, 50, 55, 56, 65, 120, 136],
    m1: [14, 15, 16, 17, 18, 20, 21, 42, 69, 102, 103, 119],
    m2: [22, 23, 24, 25, 39, 40, 71, 83, 104, 105, 118, 122],
    m4: [26, 27, 28, 29, 30, 38, 48, 52, 59, 60, 106, 127],
    m5: [31, 32, 33, 34, 35, 36, 37, 73, 79, 88, 107, 108],
  };
  const usedOnce = new Set();
  for (const key of Object.keys(sqlQuizMap)) {
    const clean = [];
    for (const idx of sqlQuizMap[key]) {
      if (!usedOnce.has(idx)) {
        usedOnce.add(idx);
        clean.push(idx);
      }
    }
    while (clean.length < 12) {
      let next = 0;
      while (usedOnce.has(next)) next++;
      usedOnce.add(next);
      clean.push(next);
    }
    sqlQuizMap[key] = clean;
  }

  const sqlExamPool = remainingByIndices(SQL_EXAM_QUESTIONS, Object.values(sqlQuizMap));
  const examCursor = { idx: 0 };

  const pgDdlTables = readPostgresSlice('ddl.sgml', [
    'ddl-basics',
    'ddl-default',
    'ddl-identity-columns',
    'ddl-generated-columns',
    'ddl-system-columns',
    'ddl-alter',
    'ddl-depend',
  ]);
  const pgDdlConstraints = readPostgresSlice('ddl.sgml', ['ddl-constraints']);
  const pgDdlSchemasPriv = readPostgresSlice('ddl.sgml', ['ddl-schemas', 'ddl-priv']);
  const pgDdlRlsInherit = readPostgresSlice('ddl.sgml', ['ddl-rowsecurity', 'ddl-inherit', 'ddl-foreign-data', 'ddl-others']);
  const pgDdlPartitioning = readPostgresSlice('ddl.sgml', ['ddl-partitioning']);

  const pgQuery = readPostgresSgml('query.sgml');
  const pgDml = readPostgresSgml('dml.sgml');
  const pgAdv = readPostgresSgml('advanced.sgml');
  const pgQueriesExpr = readPostgresSlice('queries.sgml', [
    'queries-overview',
    'queries-table-expressions',
    'queries-select-lists',
  ]);
  const pgQueriesCteOps = readPostgresSlice('queries.sgml', [
    'queries-union',
    'queries-order',
    'queries-limit',
    'queries-values',
    'queries-with',
  ]);

  const pgIdxCore = readPostgresSlice('indices.sgml', [
    'indexes-intro',
    'indexes-types',
    'indexes-multicolumn',
    'indexes-ordering',
    'indexes-bitmap-scans',
  ]);
  const pgIdxAdv = readPostgresSlice('indices.sgml', [
    'indexes-unique',
    'indexes-expressional',
    'indexes-partial',
    'indexes-index-only-scans',
    'indexes-opclass',
    'indexes-collations',
    'indexes-examine',
  ]);
  const pgPerfExplain = readPostgresSlice('perform.sgml', ['using-explain']);
  const pgPerfStats = readPostgresSlice('perform.sgml', ['planner-stats', 'explicit-joins', 'populate', 'non-durability']);
  const pgMvccIso = readPostgresSlice('mvcc.sgml', ['mvcc-intro', 'transaction-iso']);
  const pgMvccLocks = readPostgresSlice('mvcc.sgml', [
    'explicit-locking',
    'applevel-consistency',
    'mvcc-serialization-failure-handling',
    'mvcc-caveats',
    'locking-indexes',
  ]);

  const modules = [
    {
      id: 'sql-m0',
      title: 'Relational Model, Normalization (1NF-4NF) & DDL Constraints',
      summary: 'Armstrong axioms, canonical cover, 1NF-BCNF-4NF decomposition, 3VL NULL logic & PostgreSQL constraints.',
      items: [
        { id: 'sql-m0-notes', type: 'notes', title: 'Normalization Proofs (1NF-4NF), Candidate Keys & 3VL NULLs', readMins: 20, markdown: readAuthorMd('sql-m0.md') },
        { id: 'sql-m0-ddl-tables', type: 'notes', title: 'PostgreSQL Manual: Tables, Defaults, Identities & Generated Columns', readMins: 18, markdown: pgDdlTables },
        { id: 'sql-m0-ddl-constraints', type: 'notes', title: 'PostgreSQL Manual: Check, Unique, Foreign Keys & Exclusion Constraints', readMins: 20, markdown: pgDdlConstraints },
        {
          id: 'sql-m0-quiz',
          type: 'quiz',
          title: 'Normalization Proofs, Keys & DDL Constraints Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q0', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m0), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sql-m0-sec',
      title: 'Schemas, Privileges, Row-Level Security & Table Partitioning',
      summary: 'Multi-tenant RLS policies, search_path defense, inheritance, and declarative range/hash/list partitioning.',
      items: [
        { id: 'sql-m0-schemas', type: 'notes', title: 'PostgreSQL Manual: Schemas, Roles & Privilege Management', readMins: 22, markdown: pgDdlSchemasPriv },
        { id: 'sql-m0-rls', type: 'notes', title: 'PostgreSQL Manual: Row-Level Security Policies, Inheritance & FDW', readMins: 22, markdown: pgDdlRlsInherit },
        { id: 'sql-m0-partitioning', type: 'notes', title: 'PostgreSQL Manual: Declarative Table Partitioning & Pruning', readMins: 24, markdown: pgDdlPartitioning },
        {
          id: 'sql-m0-sec-quiz',
          type: 'quiz',
          title: 'Schemas, Privileges, RLS & Partition Pruning Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q0s', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m0sec), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sql-m1-filter',
      title: 'SELECT Query Foundations, DML Mutations & RETURNING',
      summary: 'Filtering pipelines, COALESCE/NULLIF, sorting tie-breakers & atomic INSERT/UPDATE/DELETE RETURNING.',
      items: [
        { id: 'sql-m1-pgquery', type: 'notes', title: 'PostgreSQL Manual: Query Language Foundations & Tutorial', readMins: 18, markdown: pgQuery },
        { id: 'sql-m1-pgdml', type: 'notes', title: 'PostgreSQL Manual: Data Manipulation (INSERT, UPDATE, DELETE & RETURNING)', readMins: 15, markdown: pgDml },
        {
          id: 'sql-m1-filter-quiz',
          type: 'quiz',
          title: 'SELECT Filtering, NULL Semantics & DML Mutations Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-qf', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m1filter), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-m0-lab',
          type: 'lab',
          title: 'Lab 1: Schema Filter, COALESCE & Deterministic Sort',
          estimatedMins: 14,
          language: 'sql',
          objective: 'Query `active = 1 AND price >= 20`, replace missing `category` nulls with `General`, sort `price DESC, name ASC`.',
          steps: ['Keep setup DDL intact.', 'Filter `WHERE active = 1 AND price >= 20`.', 'Use `COALESCE(category, \'General\') AS effective_category` and tie-broken `ORDER BY`.'],
          hints: ['Select `name, COALESCE(category, \'General\') AS effective_category, price`.'],
          solutionTakeaway: '`COALESCE` + deterministic tie-break ordering eliminates nullable formatting discrepancies.',
          starterCode: `DROP TABLE IF EXISTS products;\nCREATE TABLE products (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  category TEXT,\n  price INTEGER NOT NULL,\n  active INTEGER NOT NULL\n);\n\nINSERT INTO products (id, name, category, price, active) VALUES\n  (1, 'USB-C Dock', 'Hardware', 85, 1),\n  (2, 'Sticker Pack', 'Swag', 8, 1),\n  (3, 'Laptop Stand', NULL, 45, 1),\n  (4, 'Legacy Mouse', 'Hardware', 30, 0),\n  (5, 'Mechanical Keycap', NULL, 45, 1);\n\n-- TODO: SELECT name, COALESCE(category, 'General') AS effective_category, price ...\n-- Filter active = 1 AND price >= 20, ORDER BY price DESC, name ASC\n`,
          testCases: [{ id: 'sql-m0-lab-tc1', input: '', expectedStdout: 'USB-C Dock|Hardware|85\nLaptop Stand|General|45\nMechanical Keycap|General|45' }],
        },
      ],
    },
    {
      id: 'sql-m1',
      title: 'Joins, Logical Execution Order & Window Analytics',
      summary: '8-stage logical execution, LEFT JOIN traps, join chasm CTE fixes, ROWS vs RANGE frames & Relational Division.',
      items: [
        {
          id: 'sql-m1-notes',
          type: 'notes',
          title: 'Logical SQL Pipeline, LEFT JOIN Traps & Window Frame Proofs',
          readMins: 20,
          markdown: readAuthorMd('sql-m1.md'),
          sections: [
            {
              id: 'window-functions',
              heading: 'Reference Executable Schema & Left-Join Payroll Window Demo',
              paragraphs: ['Run the SQLite snippet below directly inside Cortex IDE to inspect how `LEFT JOIN`, `COALESCE`, `GROUP BY`, and `RANK() OVER (...)` execute together cleanly.'],
              codeBlock: {
                filename: 'joins_and_windows.sql',
                language: 'sql',
                runnableInIde: true,
                code: `DROP TABLE IF EXISTS emp_demo;\nDROP TABLE IF EXISTS dept_demo;\n\nCREATE TABLE dept_demo (\n  id INTEGER PRIMARY KEY,\n  dept_name TEXT NOT NULL\n);\n\nCREATE TABLE emp_demo (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  dept_id INTEGER NOT NULL,\n  salary INTEGER NOT NULL\n);\n\nINSERT INTO dept_demo (id, dept_name) VALUES\n  (1, 'Engineering'),\n  (2, 'Product'),\n  (3, 'Research');\n\nINSERT INTO emp_demo (id, name, dept_id, salary) VALUES\n  (1, 'Ada', 1, 150000),\n  (2, 'Linus', 1, 135000),\n  (3, 'Grace', 2, 125000);\n\nSELECT\n  d.dept_name,\n  COUNT(e.id) AS headcount,\n  COALESCE(SUM(e.salary), 0) AS total_salary,\n  RANK() OVER (ORDER BY COALESCE(SUM(e.salary), 0) DESC) AS payroll_rank\nFROM dept_demo d\nLEFT JOIN emp_demo e ON e.dept_id = d.id\nGROUP BY d.id, d.dept_name\nORDER BY payroll_rank ASC, d.dept_name ASC;\n`,
              },
            },
          ],
        },
        { id: 'sql-m1-adv', type: 'notes', title: 'PostgreSQL Manual: Views, Foreign Keys, Transactions & Windows', readMins: 18, markdown: pgAdv },
        {
          id: 'sql-m1-quiz',
          type: 'quiz',
          title: 'Joins, Grouping & Window Frames Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m1), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-m1-lab',
          type: 'lab',
          title: 'Lab 2: Department Payroll & Rank Analysis',
          estimatedMins: 20,
          language: 'sql',
          objective: 'Combine `INNER JOIN`, `GROUP BY`, and `RANK() OVER (ORDER BY SUM(e.salary) DESC)` in SQLite 3.',
          steps: ['Keep setup DDL intact.', 'INNER JOIN departments `d` and employees `e`.', 'Group by `d.id, d.name` selecting headcount, total payroll, and `RANK()`.', 'Order by `payroll_rank ASC, d.name ASC`.'],
          hints: ['Write `SELECT d.name AS department_name, COUNT(e.id) AS headcount, SUM(e.salary) AS total_payroll, RANK() OVER (ORDER BY SUM(e.salary) DESC) AS payroll_rank ...`.'],
          solutionTakeaway: '`GROUP BY` aggregates finish before `RANK() OVER (...)` executes in `SELECT`.',
          starterCode: `DROP TABLE IF EXISTS employees;\nDROP TABLE IF EXISTS departments;\n\nCREATE TABLE departments (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL\n);\n\nCREATE TABLE employees (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  dept_id INTEGER NOT NULL,\n  salary INTEGER NOT NULL\n);\n\nINSERT INTO departments (id, name) VALUES\n  (1, 'Engineering'),\n  (2, 'Product'),\n  (3, 'Design');\n\nINSERT INTO employees (id, name, dept_id, salary) VALUES\n  (1, 'Elena', 1, 120000),\n  (2, 'Marcus', 1, 140000),\n  (3, 'Priya', 2, 110000),\n  (4, 'Liam', 2, 130000),\n  (5, 'Sora', 3, 95000);\n\n-- TODO: Write a single SELECT query below (keep table setup above intact)\n-- Return columns: department_name, headcount, total_payroll, payroll_rank\n-- Combine INNER JOIN, GROUP BY, and RANK() OVER (ORDER BY SUM(e.salary) DESC)\n-- Order results by payroll_rank ASC, d.name ASC\n`,
          testCases: [{ id: 'sql-m1-lab-tc1', input: '', expectedStdout: 'Engineering|2|260000|1\nProduct|2|240000|2\nDesign|1|95000|3', isHidden: false }],
        },
      ],
    },
    {
      id: 'sql-m2',
      title: 'Subqueries, CTEs (`WITH RECURSIVE`), Set Ops & Midterm',
      summary: 'Anti-joins, LATERAL top-N, recursive hierarchy trees, set precedence & Midterm Checkpoint Exam.',
      items: [
        { id: 'sql-m2-notes', type: 'notes', title: 'CTEs, SARGable Indexing, EXPLAIN & Keyset Pagination', readMins: 20, markdown: readAuthorMd('sql-m2.md') },
        { id: 'sql-m2-table-expr', type: 'notes', title: 'PostgreSQL Manual: Table Expressions, Joins & Select Lists', readMins: 26, markdown: pgQueriesExpr },
        { id: 'sql-m2-cte-ops', type: 'notes', title: 'PostgreSQL Manual: UNION/INTERSECT, ORDER/LIMIT & WITH Recursive CTEs', readMins: 22, markdown: pgQueriesCteOps },
        {
          id: 'sql-m2-quiz',
          type: 'quiz',
          title: 'CTEs, Subqueries & Set Precedence Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m2', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m2), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-mid-exam',
          type: 'exam',
          title: 'Midterm Checkpoint Exam: Schema Design, Joins, Windows & CTEs',
          durationMins: 30,
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-mid', [], examCursor, 20, sqlExamPool, seenPrompts),
        },
        {
          id: 'sql-m2-lab',
          type: 'lab',
          title: 'Lab 3: Highest Earner Per Department With CTE',
          estimatedMins: 16,
          language: 'sql',
          objective: 'Use `WITH` CTE + `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, name ASC)` to output top earner per dept.',
          steps: ['Keep DDL intact.', 'Assign `rn` inside `WITH ranked AS (...)`.', 'Filter `WHERE rn = 1 ORDER BY dept ASC`.'],
          hints: ['Window columns become filterable once exposed from the CTE.'],
          solutionTakeaway: 'CTE + `ROW_NUMBER()` cleanly solves partitioned Top-N rankings.',
          starterCode: `DROP TABLE IF EXISTS staff;\nCREATE TABLE staff (\n  id INTEGER PRIMARY KEY,\n  dept TEXT NOT NULL,\n  name TEXT NOT NULL,\n  salary INTEGER NOT NULL\n);\n\nINSERT INTO staff (id, dept, name, salary) VALUES\n  (1, 'Backend', 'Arjun', 140000),\n  (2, 'Backend', 'Maya', 155000),\n  (3, 'Data', 'Chen', 130000),\n  (4, 'Data', 'Zoe', 130000);\n\n-- TODO: Use WITH ranked AS (...) + ROW_NUMBER() to return (dept, name, salary) top 1 per dept\n-- Tie-break equal salaries by name ASC with final ORDER BY dept ASC\n`,
          testCases: [{ id: 'sql-m2-lab-tc1', input: '', expectedStdout: 'Backend|Maya|155000\nData|Chen|130000' }],
        },
      ],
    },
    {
      id: 'sql-m4-perf',
      title: 'Indexing Internals (B-Tree/GIN/BRIN) & Query Planner (`EXPLAIN`)',
      summary: 'Index access methods, leftmost prefixes, partial/covering scans, planner histograms & reading EXPLAIN ANALYZE.',
      items: [
        { id: 'sql-m4-idx-core', type: 'notes', title: 'PostgreSQL Manual: Index Types, Multicolumn & Bitmap Scans', readMins: 18, markdown: pgIdxCore },
        { id: 'sql-m4-idx-adv', type: 'notes', title: 'PostgreSQL Manual: Partial, Covering Indexes & Index-Only Scans', readMins: 22, markdown: pgIdxAdv },
        { id: 'sql-m4-perf-explain', type: 'notes', title: 'PostgreSQL Manual: Mastering EXPLAIN & EXPLAIN ANALYZE', readMins: 24, markdown: pgPerfExplain },
        { id: 'sql-m4-perf-stats', type: 'notes', title: 'PostgreSQL Manual: Planner Statistics, Join Plans & Bulk Loading', readMins: 22, markdown: pgPerfStats },
        {
          id: 'sql-m4-quiz',
          type: 'quiz',
          title: 'Indexes, Selectivity & EXPLAIN Plans Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m4', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m4), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-m4-lab',
          type: 'lab',
          title: 'Lab 4: Safe Anti-Join Finding Unenrolled Students (NULL-Proof)',
          estimatedMins: 16,
          language: 'sql',
          objective: 'Return `(id, name)` of students with ZERO rows in `enrollments` sorted by `id ASC`, staying safe even when nullable metadata rows exist.',
          steps: ['Left-join `students` to `enrollments` or write `WHERE NOT EXISTS (...)`.', 'Never trust naive `NOT IN` when nulls can appear.', 'Order output by `s.id ASC`.'],
          hints: ['`SELECT s.id, s.name FROM students s LEFT JOIN enrollments e ON e.student_id = s.id WHERE e.student_id IS NULL ORDER BY s.id ASC;`'],
          solutionTakeaway: '`LEFT JOIN ... IS NULL` and `NOT EXISTS` immune anti-joins against SQL `UNKNOWN` null traps.',
          starterCode: `DROP TABLE IF EXISTS enrollments;\nDROP TABLE IF EXISTS students;\n\nCREATE TABLE students (id INTEGER PRIMARY KEY, name TEXT NOT NULL);\nCREATE TABLE enrollments (student_id INTEGER, course TEXT NOT NULL);\n\nINSERT INTO students VALUES (1, 'Ada'), (2, 'Linus'), (3, 'Grace'), (4, 'Alan');\nINSERT INTO enrollments VALUES (1, 'DB101'), (3, 'Algo202'), (NULL, 'LegacyRow');\n\n-- TODO: SELECT id, name of students with zero enrollments, ordered by id ASC\n-- Note: NOT IN (SELECT student_id FROM enrollments) fails silently because NULL exists above!\n`,
          testCases: [{ id: 'sql-m4-lab-tc1', input: '', expectedStdout: '2|Linus\n4|Alan' }],
        },
      ],
    },
    {
      id: 'sql-m5-mvcc',
      title: 'Transactions, ARIES Recovery, MVCC Isolation & Lock Queues',
      summary: 'ACID WAL recovery, conflict serializability, Write Skew under Snapshot Isolation, VACUUM & lock ordering.',
      items: [
        { id: 'sql-m5-acid', type: 'notes', title: 'ACID, ARIES WAL Recovery, Conflict Graphs & Deadlocks', readMins: 20, markdown: readAuthorMd('sql-m5.md') },
        { id: 'sql-m5-mvcc-iso', type: 'notes', title: 'PostgreSQL Manual: MVCC Intro & Transaction Isolation Levels', readMins: 20, markdown: pgMvccIso },
        { id: 'sql-m5-mvcc-locks', type: 'notes', title: 'PostgreSQL Manual: Explicit Locking, Consistency Checks & Serialization Retries', readMins: 20, markdown: pgMvccLocks },
        {
          id: 'sql-m5-quiz',
          type: 'quiz',
          title: 'ACID Recovery, MVCC Anomalies & Locking Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m5', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m5), { idx: 0 }, 12, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-m5-lab',
          type: 'lab',
          title: 'Lab 5: Department Budget Guard With HAVING & Conditional Count',
          estimatedMins: 16,
          language: 'sql',
          objective: 'Inspect `expenses(id, dept, status, amount)`; sum ONLY `approved` rows per department returning `(dept, total_spend, approved_cnt)` strictly where `approved_cnt >= 2 AND total_spend >= 500`, sorted `total_spend DESC, dept ASC`.',
          steps: ['Filter `WHERE status = "approved"` (or `COUNT(*) FILTER (WHERE ...)` / `CASE`).', 'Group by `dept` and restrict buckets cleanly via `HAVING`.', 'Order output cleanly `ORDER BY total_spend DESC, dept ASC`.'],
          hints: ['Write `WHERE status = \'approved\' GROUP BY dept HAVING COUNT(*) >= 2 AND SUM(amount) >= 500`.'],
          solutionTakeaway: '`WHERE` eliminates non-approved rows before aggregation while `HAVING` restricts final department totals.',
          starterCode: `DROP TABLE IF EXISTS expenses;\nCREATE TABLE expenses (id INTEGER PRIMARY KEY, dept TEXT NOT NULL, status TEXT NOT NULL, amount INTEGER NOT NULL);\n\nINSERT INTO expenses VALUES\n  (1, 'Infra', 'approved', 400),\n  (2, 'Infra', 'approved', 250),\n  (3, 'Infra', 'rejected', 999),\n  (4, 'ML', 'approved', 600),\n  (5, 'ML', 'pending', 300),\n  (6, 'Sec', 'approved', 300),\n  (7, 'Sec', 'approved', 350);\n\n-- TODO: SELECT dept, total_approved_spend AS total_spend, approved_cnt\n-- Restrict HAVING approved_cnt >= 2 AND total_approved_spend >= 500\n-- Order by total_spend DESC, dept ASC\n`,
          testCases: [{ id: 'sql-m5-lab-tc1', input: '', expectedStdout: 'Infra|650|2\nSec|650|2' }],
        },
        {
          id: 'sql-m6-lab',
          type: 'lab',
          title: 'Lab 6: Org Hierarchy Path Trace via WITH RECURSIVE',
          estimatedMins: 18,
          language: 'sql',
          objective: 'Use a Recursive CTE starting at root CEO (`manager_id IS NULL`) to trace every employee reporting chain formatted as `(id, name, depth, chain)` separated by ` -> `, ordered `depth ASC, id ASC`.',
          steps: ['Seed anchor `WHERE manager_id IS NULL` with `0 AS depth, name AS chain`.', 'Combine via `UNION ALL` joining children `n.manager_id = tree.id`.', 'Add `depth + 1` and concatenate `chain || \' -> \' || n.name` ending with `ORDER BY depth ASC, id ASC`.'],
          hints: ['SQLite uses `||` for string concatenation inside `tree.chain || \' -> \' || n.name`.'],
          solutionTakeaway: '`WITH RECURSIVE` traverses arbitrary tree hierarchies declaratively in a single SQL pass.',
          starterCode: `DROP TABLE IF EXISTS org;\nCREATE TABLE org (id INTEGER PRIMARY KEY, name TEXT NOT NULL, manager_id INTEGER);\n\nINSERT INTO org VALUES\n  (1, 'Ada', NULL),\n  (2, 'Linus', 1),\n  (3, 'Grace', 1),\n  (4, 'Alan', 2),\n  (5, 'Ken', 4);\n\n-- TODO: WITH RECURSIVE tree AS (...) SELECT id, name, depth, chain\n-- Start root manager_id IS NULL with depth = 0 and chain = name\n-- Concatenate child links with ' -> ' and final ORDER BY depth ASC, id ASC\n`,
          testCases: [
            {
              id: 'sql-m6-lab-tc1',
              input: '',
              expectedStdout: '1|Ada|0|Ada\n2|Linus|1|Ada -> Linus\n3|Grace|1|Ada -> Grace\n4|Alan|2|Ada -> Linus -> Alan\n5|Ken|3|Ada -> Linus -> Alan -> Ken',
            },
          ],
        },
      ],
    },
    {
      id: 'sql-m3',
      title: 'Synthesis Revision & Final Certification Exam',
      summary: 'High-yield normalization proofs, SQL execution traps, 14 flashcards, and 30-question Final Certification Exam.',
      items: [
        {
          id: 'sql-m3-rev',
          type: 'revision',
          title: 'Quick Revision: SQL Pipeline, Normalization & MVCC Sheet',
          estimatedMins: 16,
          summaryPoints: [
            'True SQL execution pipeline: `FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW/SELECT -> DISTINCT -> ORDER BY -> LIMIT`.',
            'Normalization: 1NF (atomic cells), 2NF (no partial deps), 3NF (no transitive deps; lossless + FD-preserving), BCNF (determinants MUST be superkeys), 4NF (no cross-product MVDs).',
            'Never filter optional child columns in `WHERE` on a `LEFT JOIN` — put optional right predicates inside `LEFT JOIN ... ON` and count with `COUNT(right.id)`.',
            'Never trust `NOT IN (subquery)` if NULLs can exist (`UNKNOWN` drops all rows!) — ALWAYS use `NOT EXISTS` or `LEFT JOIN ... IS NULL`.',
            'Window frames default to `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` — specify `ROWS` explicitly for running sums/7-day averages and `UNBOUNDED FOLLOWING` for `LAST_VALUE`!',
            'Pre-aggregate parallel `1:N` child tables inside separate CTEs before joining back to parents to avoid Cartesian Join Fan-Out multiplication.',
            'Build composite B-Tree indexes with high-selectivity equality `=` cols FIRST and ranges last; keep predicates SARGable (no functions around indexed columns).',
            'PostgreSQL `READ COMMITTED` takes fresh snapshot per statement; `REPEATABLE READ` stops non-repeatable/phantom reads yet still allows disjoint Write Skew.',
            'Prevent lost updates atomically (`UPDATE ... WHERE balance >= qty`), deadlocks via ascending ID lock order, and `ALTER` outages via `lock_timeout` + `CREATE INDEX CONCURRENTLY`.',
            'Protect production SQLite with `PRAGMA foreign_keys = ON; STRICT` and parameterize EVERY external literal safely against SQL Injection.',
          ],
          referenceTables: [
            {
              id: 'sql-ref-forms',
              title: 'Normal Forms & Anomaly Elimination Matrix',
              headers: ['Normal Form', 'Key Rule / Constraint', 'Preserves Deps?', 'Eliminates'],
              rows: [
                ['1NF', 'Atomic domain values, no repeating groups', 'Yes', 'Nested multi-value attribute columns'],
                ['2NF', 'No partial dependencies on proper subset of composite PK', 'Yes', 'Partial-key redundancy in composite-key tables'],
                ['3NF', 'No non-key -> non-key transitive FDs (`X -> A`, superkey or prime)', 'Always', 'Transitive insertion/update/deletion anomalies'],
                ['BCNF', 'Every non-trivial FD `X -> Y` has superkey `X`', 'Not always', 'All functional-dependency redundancy including overlapping keys'],
                ['4NF', 'No non-trivial Multi-Valued Dependencies (MVDs)', 'Not always', 'Cartesian combinations of independent 1:N attributes'],
              ],
            },
            {
              id: 'sql-ref-isolation',
              title: 'SQL Isolation Levels & PostgreSQL MVCC Guarantees',
              headers: ['Isolation Level', 'Dirty Read', 'Non-Repeatable / Phantom', 'Write Skew', 'PostgreSQL Mechanism'],
              rows: [
                ['READ COMMITTED', 'Prevented', 'Allowed (fresh per statement)', 'Allowed', 'Fresh statement snapshot (`xmin/xmax`)'],
                ['REPEATABLE READ', 'Prevented', 'Prevented', 'Allowed (disjoint rows)', 'Transaction-wide Snapshot Isolation (SI)'],
                ['SERIALIZABLE', 'Prevented', 'Prevented', 'Prevented (`40001` retry)', 'Serializable Snapshot Isolation (SSI predicate locks)'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Filtering a left-joined child table column inside `WHERE` (e.g., `WHERE o.status = \'paid\'`).',
              whyItFails: 'Unmatched parent rows produce `NULL` on right columns, and `NULL = \'paid\'` evaluates `UNKNOWN`, turning the `LEFT JOIN` into an `INNER JOIN`.',
              fix: 'Move right-table predicates inside `LEFT JOIN orders o ON o.user_id = u.id AND o.status = \'paid\'`.',
            },
            {
              mistake: 'Writing `WHERE id NOT IN (SELECT manager_id FROM employees)`.',
              whyItFails: 'If any row returns `manager_id IS NULL`, three-valued logic evaluates `id != NULL` as `UNKNOWN`, causing zero rows to match.',
              fix: 'Always prefer `WHERE NOT EXISTS (SELECT 1 FROM employees e WHERE e.manager_id = parent.id)`.',
            },
            {
              mistake: 'Filtering window rankings directly inside `WHERE ROW_NUMBER() OVER (...) = 1`.',
              whyItFails: '`WHERE` executes before window functions are evaluated in SQL logical pipeline order.',
              fix: 'Compute the window function inside a `WITH ranked AS (...)` CTE and filter `WHERE rn = 1` in the outer query.',
            },
            {
              mistake: 'Using `OFFSET 1000000` for deep feeds or wrapping indexed timestamps in functions (`strftime(...)`).',
              whyItFails: 'High offsets force O(N) discarded scans and function wrappers disable B-Tree index seeks (`Seq Scan`).',
              fix: 'Use composite `(created_at, id)` keyset pagination and SARGable raw column bounds (`created_at >= ... AND created_at < ...`).',
            },
            {
              mistake: 'Omitting `ROWS BETWEEN ...` on running frames or omitting `UNBOUNDED FOLLOWING` for `LAST_VALUE`.',
              whyItFails: 'Default SQL frame is `RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`, which ends at peer ties instead of full partition end.',
              fix: 'Explicitly declare `ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW` (running sums) or `UNBOUNDED FOLLOWING` (`LAST_VALUE`).',
            },
            {
              mistake: 'Running `ALTER TABLE` without `lock_timeout` or leaving transactions idle.',
              whyItFails: 'Waiting `ACCESS EXCLUSIVE` queues block every incoming `SELECT`, and idle open snapshots prevent `VACUUM` dead-tuple reclamation.',
              fix: 'Set `lock_timeout`, build indexes `CONCURRENTLY`, and commit transactions immediately before external RPC calls.',
            },
          ],
          flashcards: [
            { id: 'sql-fc-1', topicTag: 'Execution Order', front: 'State exact logical SQL evaluation order from FROM to LIMIT.', back: 'FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW/SELECT -> DISTINCT -> ORDER BY -> LIMIT/FETCH.' },
            { id: 'sql-fc-2', topicTag: 'Normalization', front: '3NF vs BCNF: what can 3NF always achieve that BCNF occasionally sacrifices?', back: '3NF always admits a Lossless-Join AND Dependency-Preserving decomposition; BCNF eliminates all FD redundancy yet may break overlapping FD preservation across split tables.' },
            { id: 'sql-fc-3', topicTag: 'Three-Valued Logic', front: 'Why can `WHERE col != "Books"` lose NULL rows, and what PG operator compares nulls safely?', back: '`NULL != "Books"` evaluates `UNKNOWN`, rejected by `WHERE`. Use `IS DISTINCT FROM` or explicit `OR col IS NULL`.' },
            { id: 'sql-fc-4', topicTag: 'Joins', front: 'Why does `WHERE right_tbl.col = 1` break a `LEFT JOIN` silently?', back: 'Unmatched outer rows pad right columns with `NULL`; checking `NULL = 1` in `WHERE` rejects them cleanly. Put right-table filter inside `ON`!' },
            { id: 'sql-fc-5', topicTag: 'Anti-Joins', front: 'How does `NOT IN (1, NULL)` fail silently and what replaces it safely?', back: '`x NOT IN (1, NULL)` becomes `x != 1 AND x != NULL -> UNKNOWN` returning ZERO rows! Use `NOT EXISTS` or `LEFT JOIN ... IS NULL`.' },
            { id: 'sql-fc-6', topicTag: 'Windows', front: 'Given values `[260, 260, 95]`, differentiate `ROW_NUMBER`, `RANK`, `DENSE_RANK`.', back: '`ROW_NUMBER`: 1,2,3; `RANK`: 1,1,3 (skips gap); `DENSE_RANK`: 1,1,2 (contiguous).' },
            { id: 'sql-fc-7', topicTag: 'Window Frames', front: 'Why does `LAST_VALUE(salary) OVER (ORDER BY salary)` return the CURRENT row cleanly?', back: 'Default window frame stops at `CURRENT ROW`; explicitly write `ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`!' },
            { id: 'sql-fc-8', topicTag: 'Indexing', front: 'Why index `(status, created_at)` instead of `(created_at, status)` for active time-range queries?', back: 'Put leading `=` equality prefixes BEFORE inequality/range columns so B-Tree leaf scans stay contiguous inside the target status!' },
            { id: 'sql-fc-9', topicTag: 'Query Plans', front: 'What does `EXPLAIN ANALYZE` show beyond `EXPLAIN`, and why inspect Buffers?', back: 'Runs the query exposing real timings, planner vs actual row estimate mismatches, and reproducible `shared hit/read` page I/O.' },
            { id: 'sql-fc-10', topicTag: 'MVCC', front: 'How does PostgreSQL MVCC avoid reader-writer lock stalls, and why is `VACUUM` mandatory?', back: 'Snapshot versions (`xmin/xmax`) isolate concurrent views lock-free; `VACUUM` reclaims dead tuple versions and stops XID wraparound.' },
            { id: 'sql-fc-11', topicTag: 'Isolation', front: 'Explain Write Skew under `REPEATABLE READ` and how prevent it:', back: 'Two snapshots check `COUNT >= 1`, modifying DISJOINT doctor rows leaving 0 doctors! Prevent with `SERIALIZABLE` (with retry) or `SELECT ... FOR UPDATE`.' },
            { id: 'sql-fc-12', topicTag: 'Operations', front: 'What causes a waiting `ALTER TABLE` to block the ENTIRE site traffic in PostgreSQL?', back: 'FIFO lock queue! Waiting `ACCESS EXCLUSIVE` stalls EVERY subsequent incoming `SELECT`/`INSERT` behind it — ALWAYS set `lock_timeout` and `CREATE INDEX CONCURRENTLY`!' },
            { id: 'sql-fc-13', topicTag: 'Concurrency', front: 'Why use `FOR UPDATE SKIP LOCKED` inside worker queue tables?', back: 'Each worker atomically locks its own distinct unclaimed job row skipping already-claimed rows without waiting.' },
            { id: 'sql-fc-14', topicTag: 'Sorting', front: 'Why avoid `ORDER BY score DESC` without `NULLS LAST` in PostgreSQL leaderboards?', back: 'PostgreSQL treats `NULL` as larger than values in `DESC` order placing `NULL` rows right at the top (#1) unless `NULLS LAST` overrides!' },
          ],
        },
        {
          id: 'sql-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Relational SQL & Database Systems',
          durationMins: 45,
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-fin', [], examCursor, 30, sqlExamPool, seenPrompts),
        },
      ],
    },
  ];

  return {
    id: 'sql-design',
    slug: 'sql-relational-design',
    title: 'SQL & Relational Query Design',
    track: 'SQL & Data',
    category: 'Databases & SQL',
    level: 'Beginner',
    description: 'Comprehensive relational engineering curriculum from BCNF/4NF normalization proofs, three-valued logic, window frames, and recursive CTEs to B-Tree EXPLAIN optimization, MVCC snapshots, and PostgreSQL WAL durability across 8 modules, 20 chapters, and 6 live SQLite labs.',
    estimatedHours: 46,
    instructor: 'Marcus Vance',
    instructorInit: 'MV',
    featured: true,
    following: false,
    popularity: 93,
    publishedOrder: 4,
    poster: {
      gradient: 'from-[#090B10] via-[#17161B] to-[#1F1709]',
      accentHex: '#EAB308',
      secondaryHex: '#D97706',
      badge: 'SQLITE · POSTGRESQL',
      kicker: 'NORMALIZATION · MVCC · WINDOWS',
      headline: 'Database Management Systems',
      codeSnippet: 'PostgreSQL 17 Manual',
      motif: 'sql',
    },
    attribution: {
      sourceName: 'Adapted from PostgreSQL 17 Official Documentation & SQLite Docs',
      sourceUrl: 'https://www.postgresql.org/docs/current/',
      license: 'PostgreSQL License',
    },
    modules,
  };
}

// =========================================================================
// BUILD COURSE 4: MODERN C++20 SYSTEMS PROGRAMMING (9 MODULES, 25 CHAPTERS)
// =========================================================================
function buildCppCourse() {
  const seenPrompts = new Set();

  // 7 Quizzes * 12Q = 84Q; Midterm = 20Q; Final = 30Q -> 134 unique Qs from 148 pool (14 clean buffer!)
  const cppQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 44, 62],
    m0es: [48, 53, 56, 77, 87, 88, 90, 99, 121, 122, 124, 140],
    m1: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 60, 74],
    m3: [20, 21, 22, 23, 24, 41, 42, 43, 45, 58, 61, 89],
    m2: [25, 26, 27, 28, 29, 30, 50, 51, 52, 54, 115, 116],
    m6tmpl: [31, 34, 49, 55, 67, 73, 94, 95, 96, 97, 98, 100],
    m5: [36, 37, 38, 39, 46, 59, 64, 69, 70, 75, 101, 102],
  };
  const usedOnce = new Set();
  for (const key of Object.keys(cppQuizMap)) {
    const clean = [];
    for (const idx of cppQuizMap[key]) {
      if (!usedOnce.has(idx)) {
        usedOnce.add(idx);
        clean.push(idx);
      }
    }
    while (clean.length < 12) {
      let next = 0;
      while (usedOnce.has(next)) next++;
      usedOnce.add(next);
      clean.push(next);
    }
    cppQuizMap[key] = clean;
  }

  const cppExamPool = remainingByIndices(CPP_EXAM_QUESTIONS, Object.values(cppQuizMap));
  const examCursor = { idx: 0 };

  const guidelinesRaw = fs.readFileSync(path.join(TMP_DIR, 'cpp-guidelines/CppCoreGuidelines.md'), 'utf8');
  const sliceGuide = (matchers) => balanceCodeFences(sliceMarkdownSections(guidelinesRaw, matchers)).trim();

  const cppFuncDef = sliceGuide([/^F\.def:/]);
  const cppFuncCallA = sliceGuide([/^F\.call:/]);
  const cppFuncCallB = sliceGuide([/^Con:/]);
  const cppInterfaces = sliceGuide([/^I:/]);
  const cppEsDcl = sliceGuide([/^ES\.dcl:/, /^Arithmetic/]);
  const cppEsExpr = sliceGuide([/^ES\.expr:/]);
  const cppEsStmt = sliceGuide([/^ES\.stmt:/, /^Enum:/, /^SF:/]);

  const cppResource = sliceGuide([/^R:/, /^R\.alloc:/, /^R\.smart:/]);

  const cppClassCoreA = sliceGuide([/^C\.concrete:/, /^C\.ctor:/, /^C\.defop:/]);
  const cppClassCoreB = sliceGuide([/^C\.dtor:/, /^C\.copy:/]);
  const cppClassCon = sliceGuide([/^C\.other:/, /^C\.con:/, /^C\.lambdas:/]);
  const cppClassHierA = sliceGuide([/^C\.hier/]);
  const cppClassHierB = sliceGuide([/^C\.over:/, /^C\.union:/]);

  const cppStdlib = sliceGuide([/^SL:/, /^SL\./]);
  const cppTmplBasics = sliceGuide([/^T\.gp:/, /^T\.concepts/, /^T\.con-use:/]);
  const cppTmplAdv = sliceGuide([/^Template interfaces/, /^T\.def:/, /^T\.temp-hier:/, /^T\.var:/, /^T\.meta:/]);
  const cppConcurrency = sliceGuide([/^CP\.con:/, /^CP\.coro:/, /^CP\.par:/, /^CP\.mess:/, /^CP\.vec:/, /^CP\.free:/, /^CP\.etc:/]);
  const cppErrors = sliceGuide([/^E:/]);
  const cppPerf = sliceGuide([/^Per:/]);

  const cpp11Ref = readModernCppFeature('CPP11.md');
  const cpp14Ref = readModernCppFeature('CPP14.md');
  const cpp17Ref = readModernCppFeature('CPP17.md');
  const cpp20Ref = readModernCppFeature('CPP20.md');

  const modules = [
    {
      id: 'cpp-m0',
      title: 'Memory Regions, Function Signatures, Expressions & Safety',
      summary: 'Stack/heap lifetimes, UB/overflow/integer promotion traps, F/ES/I guidelines & ABI layout.',
      items: [
        { id: 'cpp-m0-notes', type: 'notes', title: 'Storage Lifetimes, Integer UB, Padding & Sanitizers', readMins: 20, markdown: readAuthorMd('cpp-m0.md') },
        { id: 'cpp-m0-fdef', type: 'notes', title: 'C++ Core Guidelines: Function Definitions & Side Effects (F.def)', readMins: 16, markdown: cppFuncDef },
        { id: 'cpp-m0-fcall', type: 'notes', title: 'C++ Core Guidelines: Parameter Passing & Ownership (F.call)', readMins: 26, markdown: cppFuncCallA },
        { id: 'cpp-m0-interfaces', type: 'notes', title: 'C++ Core Guidelines: Strongly-Typed Interfaces & Preconditions (I.)', readMins: 22, markdown: cppInterfaces },
        {
          id: 'cpp-m0-quiz',
          type: 'quiz',
          title: 'Lifetimes, Borrowing, Interfaces & Overflow Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q0', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m0), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m0-lab',
          type: 'lab',
          title: 'Lab 1: Overflow-Safe Prefix Maximums (C++20)',
          estimatedMins: 16,
          language: 'cpp',
          objective: 'Read `n` then `n` signed integers; emit cumulative prefix maximums handling negative arrays and 64-bit bounds.',
          steps: ['Handle `nums.empty()`.', 'Seed `long long cur = nums[0]` (NOT `0`!).', 'Reserve vector capacity and append running `std::max`.'],
          hints: ['Write `long long cur = nums[0];` and loop `cur = std::max(cur, x);`.'],
          solutionTakeaway: 'Seeding running max from `nums[0]` handles arbitrary negative bounds cleanly.',
          starterCode: `#include <algorithm>\n#include <iostream>\n#include <vector>\n\nstd::vector<long long> running_max(const std::vector<long long>& nums) {\n    // TODO: compute running prefix maximums safely handling negative numbers\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(std::cin >> n) || n <= 0) return 0;\n    std::vector<long long> nums(n);\n    for (int i = 0; i < n; ++i) std::cin >> nums[i];\n\n    auto out = running_max(nums);\n    for (size_t i = 0; i < out.size(); ++i) {\n        if (i > 0) std::cout << " ";\n        std::cout << out[i];\n    }\n    std::cout << "\\n";\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m0-tc1', input: '5\n3 1 7 2 9', expectedStdout: '3 3 7 7 9' },
            { id: 'cpp-m0-tc2', input: '4\n-10 -5 -12 -1', expectedStdout: '-10 -5 -5 -1' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m0-expr',
      title: 'Expressions, Declarations, Enumerations & Source Hygiene (`ES / Con`)',
      summary: 'Safe declarations, casts, strict bounds arithmetic, scoped enum classes, consteval & ODR header hygiene.',
      items: [
        { id: 'cpp-m0-es-dcl', type: 'notes', title: 'C++ Core Guidelines: Declarations & Integer Arithmetic Safety (ES.dcl)', readMins: 22, markdown: cppEsDcl },
        { id: 'cpp-m0-es-expr', type: 'notes', title: 'C++ Core Guidelines: Expressions, Conversions & Order of Evaluation (ES.expr)', readMins: 24, markdown: cppEsExpr },
        { id: 'cpp-m0-es-stmt', type: 'notes', title: 'C++ Core Guidelines: Statements, Scoped Enums, Constants & Source Files', readMins: 24, markdown: `${cppEsStmt}\n\n---\n\n${cppFuncCallB}` },
        {
          id: 'cpp-m0-expr-quiz',
          type: 'quiz',
          title: 'Expressions, Conversions, Enums & ODR Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q0es', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m0es), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'cpp-m1',
      title: 'RAII, Smart Pointers & Deterministic Resource Ownership',
      summary: 'Stack unwinding, unique_ptr/shared_ptr/weak_ptr cycles, C handle deleters & member initializer lists.',
      items: [
        { id: 'cpp-m1-notes', type: 'notes', title: 'RAII Unwinding, Smart Pointers, Value Categories & Member Init', readMins: 20, markdown: readAuthorMd('cpp-m1.md') },
        { id: 'cpp-m1-res', type: 'notes', title: 'C++ Core Guidelines: Allocation & Smart Pointer Rules (R.alloc / R.smart)', readMins: 20, markdown: cppResource },
        {
          id: 'cpp-m1-quiz',
          type: 'quiz',
          title: 'RAII, Ownership, unique_ptr & weak_ptr Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m1), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m1-lab',
          type: 'lab',
          title: 'Lab 2: RAII Buffer & Unique Pointer Transfer',
          estimatedMins: 20,
          language: 'cpp',
          objective: 'Use `std::make_unique<Packet>` and `std::move` observing RAII destruction ordering and null moved-from sources.',
          steps: ['Allocate `first` via `std::make_unique<Packet>("frame-1", ...)`.', 'Move to `second` with `std::move(first)`.', 'Compute `sum_buffer(second->payload)` using `const&` borrowing and invoke `second.reset()`.'],
          hints: ['Use `std::accumulate(data.begin(), data.end(), 0);` inside `sum_buffer`.'],
          solutionTakeaway: '`std::unique_ptr` guarantees exclusive zero-overhead ownership with deterministic `.reset()` destruction.',
          starterCode: `#include <iostream>\n#include <memory>\n#include <numeric>\n#include <string>\n#include <vector>\n\nstruct Packet {\n    std::string id;\n    std::vector<int> payload;\n\n    Packet(std::string packet_id, std::vector<int> data)\n        : id(std::move(packet_id)), payload(std::move(data)) {\n        std::cout << "init:" << id << "\\n";\n    }\n\n    ~Packet() {\n        std::cout << "drop:" << id << "\\n";\n    }\n};\n\nint sum_buffer(const std::vector<int>& data) {\n    // TODO: Return the sum of all integers in data without copying data\n    return 0;\n}\n\nint main() {\n    // TODO:\n    // 1. Allocate first using std::make_unique<Packet>("frame-1", std::vector<int>{5, 10, 15})\n    // 2. Move ownership to second via std::move(first)\n    // 3. Print "moved_empty:" followed by (first == nullptr ? "true" : "false")\n    // 4. Print "sum:" followed by sum_buffer(second->payload)\n    // 5. Call second.reset() so "drop:frame-1" prints before "after_reset"\n    std::cout << "after_reset\\n";\n    return 0;\n}\n`,
          testCases: [{ id: 'cpp-m1-lab-tc1', input: '', expectedStdout: 'init:frame-1\nmoved_empty:true\nsum:30\ndrop:frame-1\nafter_reset', isHidden: false }],
        },
      ],
    },
    {
      id: 'cpp-m3-move',
      title: 'Classes, Rule of Zero/Five, Polymorphism & C++11 Move Semantics',
      summary: 'Concrete types, noexcept moves, virtual destructors, slicing prevention, Copy-and-Swap & Modern C++11.',
      items: [
        { id: 'cpp-m3-classes', type: 'notes', title: 'C++ Core Guidelines: Concrete Classes, Constructors & Default Ops', readMins: 22, markdown: cppClassCoreA },
        { id: 'cpp-m3-copy', type: 'notes', title: 'C++ Core Guidelines: Destructors, Copy & Move Rules (C.dtor / C.copy)', readMins: 20, markdown: cppClassCoreB },
        { id: 'cpp-m3-hier', type: 'notes', title: 'C++ Core Guidelines: Class Hierarchies & Dynamic Dispatch (C.hier)', readMins: 24, markdown: cppClassHierA },
        { id: 'cpp-m3-overload', type: 'notes', title: 'C++ Core Guidelines: Lambdas, Overloading & Unions (C.lambdas / C.over)', readMins: 22, markdown: `${cppClassCon}\n\n---\n\n${cppClassHierB}` },
        { id: 'cpp-m3-cpp11', type: 'notes', title: 'Modern C++11 Reference: Move Semantics, Lambdas & Variadic Templates', readMins: 22, markdown: cpp11Ref },
        {
          id: 'cpp-m3-quiz',
          type: 'quiz',
          title: 'Rule of Zero/Five, Move Semantics & Inheritance Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q3', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m3), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m3-lab',
          type: 'lab',
          title: 'Lab 3: Move-Only RAII Byte Buffer Wrapper (C++20)',
          estimatedMins: 18,
          language: 'cpp',
          objective: 'Implement `sum()` using `0LL` 64-bit accumulator and construct `MoveOnlyBuf b(std::move(a))` proving zero-copy ownership transfer.',
          steps: ['Return `std::accumulate(data_.begin(), data_.end(), 0LL)` inside `sum()`.', 'Construct `MoveOnlyBuf b(std::move(a));` moving internal vector out of `a`.', 'Verify `moved_size:0 dst_sum:15`.'],
          hints: ['Deleting copy constructors stops accidental array clones while defaulted `noexcept` move zeroes source size.'],
          solutionTakeaway: 'Move-only RAII wrappers encode unique transfer semantics at compile time.',
          starterCode: `#include <iostream>\n#include <numeric>\n#include <utility>\n#include <vector>\n\nclass MoveOnlyBuf {\n    std::vector<int> data_;\npublic:\n    explicit MoveOnlyBuf(std::vector<int> d) : data_(std::move(d)) {}\n    MoveOnlyBuf(const MoveOnlyBuf&) = delete;\n    MoveOnlyBuf& operator=(const MoveOnlyBuf&) = delete;\n    MoveOnlyBuf(MoveOnlyBuf&& other) noexcept = default;\n    MoveOnlyBuf& operator=(MoveOnlyBuf&& other) noexcept = default;\n\n    size_t size() const { return data_.size(); }\n    long long sum() const {\n        // TODO: return sum of all elements as 64-bit long long (0LL seed!)\n        return 0;\n    }\n};\n\nint main() {\n    MoveOnlyBuf a(std::vector<int>{2, 5, 8});\n    // TODO: move-construct MoveOnlyBuf b from a using std::move(a)\n    MoveOnlyBuf b(std::vector<int>{});\n    std::cout << "moved_size:" << a.size() << " dst_sum:" << b.sum() << "\\n";\n    return 0;\n}`,
          testCases: [{ id: 'cpp-m3-tc1', input: '', expectedStdout: 'moved_size:0 dst_sum:15' }],
        },
      ],
    },
    {
      id: 'cpp-m2',
      title: 'STL Containers, `<algorithm>`, Cache Locality & Midterm',
      summary: 'Contiguous vs node containers, iterator invalidation, Strict Weak Ordering, C++14 & Midterm Checkpoint.',
      items: [
        { id: 'cpp-m2-notes', type: 'notes', title: 'Cache-Aware Containers, Iterator Traps, `<algorithm>` & Concepts', readMins: 20, markdown: readAuthorMd('cpp-m2.md') },
        { id: 'cpp-m2-sl', type: 'notes', title: 'C++ Core Guidelines: Standard Library Containers, Strings & Chrono (SL)', readMins: 18, markdown: cppStdlib },
        { id: 'cpp-m2-con', type: 'notes', title: 'Modern C++14 Generics & Lambdas Reference (C++14 + C.lambdas)', readMins: 22, markdown: `${cpp14Ref}\n\n---\n\n${cppClassCon}` },
        {
          id: 'cpp-m2-quiz',
          type: 'quiz',
          title: 'STL Containers, Algorithms & Iterator Safety Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q-m2', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m2), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-mid-exam',
          type: 'exam',
          title: 'Midterm Checkpoint Exam: Lifetimes, RAII, OOP & STL Internals',
          durationMins: 30,
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-mid', [], examCursor, 20, cppExamPool, seenPrompts),
        },
        {
          id: 'cpp-m2-lab',
          type: 'lab',
          title: 'Lab 4: Sort & Merge Overlapping Intervals',
          estimatedMins: 18,
          language: 'cpp',
          objective: 'Read `n` pairs `(start, end)`, sort via strict weak comparator, and emit merged non-overlapping intervals.',
          steps: ['Check `if (ivs.empty()) return {};`.', 'Sort using strict `<` tuple comparator.', 'Merge `ivs[i].first <= out.back().second` cleanly.'],
          hints: ['Structured bindings `for (const auto& [s, e] : out)` format concisely cleanly.'],
          solutionTakeaway: 'Strict `<` comparators + move-constructed output pairs keep sorting safe and fast.',
          starterCode: `#include <algorithm>\n#include <iostream>\n#include <utility>\n#include <vector>\n\nstd::vector<std::pair<int, int>> merge_intervals(std::vector<std::pair<int, int>> ivs) {\n    // TODO: sort and merge overlapping [start, end] pairs\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(std::cin >> n) || n <= 0) return 0;\n    std::vector<std::pair<int, int>> ivs(n);\n    for (int i = 0; i < n; ++i) std::cin >> ivs[i].first >> ivs[i].second;\n\n    for (const auto& [s, e] : merge_intervals(std::move(ivs))) {\n        std::cout << s << " " << e << "\\n";\n    }\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m2-tc1', input: '4\n1 3\n8 10\n2 6\n15 18', expectedStdout: '1 6\n8 10\n15 18' },
            { id: 'cpp-m2-tc2', input: '2\n1 4\n4 5', expectedStdout: '1 5' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m6-templates',
      title: 'Templates, Concepts, Variadics & Compile-Time Generics (`T:`)',
      summary: 'Generic design, C++20 Concept constraints, template definitions, variadic fold expressions & metaprogramming.',
      items: [
        { id: 'cpp-m6-tmpl-a', type: 'notes', title: 'C++ Core Guidelines: Generic Programming & Concepts (`T.gp / T.concepts`)', readMins: 20, markdown: cppTmplBasics },
        { id: 'cpp-m6-tmpl-b', type: 'notes', title: 'C++ Core Guidelines: Template Definitions, Variadics & TMP (`T.def / T.var`)', readMins: 22, markdown: cppTmplAdv },
        {
          id: 'cpp-m6-quiz',
          type: 'quiz',
          title: 'Templates, Forwarding, Concepts & Fold Expressions Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q6t', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m6tmpl), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'cpp-m4-modern',
      title: 'Modern C++17 & C++20: Span, Concepts, Ranges & Vocabulary Types',
      summary: 'Structured bindings, optional/variant/string_view, concepts, std::span, ranges::sort & spaceship <=>.',
      items: [
        { id: 'cpp-m4-cpp17', type: 'notes', title: 'Modern C++17: Structured Bindings, optional, variant & string_view', readMins: 18, markdown: cpp17Ref },
        { id: 'cpp-m4-cpp20', type: 'notes', title: 'Modern C++20: Concepts, std::span, Ranges & Three-Way <=>', readMins: 20, markdown: cpp20Ref },
        {
          id: 'cpp-m4-lab',
          type: 'lab',
          title: 'Lab 5: O(log n) Sorted Range Counter via std::span & lower_bound',
          estimatedMins: 18,
          language: 'cpp',
          objective: 'Count elements inside sorted vector lying within closed `[lo, hi]` cleanly in `O(log n)` via `std::span`.',
          steps: ['Accept non-owning `std::span<const int> xs`.', 'Call `std::lower_bound(..., lo)` and `std::upper_bound(..., hi)`.', 'Return `static_cast<int>(it_hi - it_lo)`.'],
          hints: ['Note `upper_bound` sits past all occurrences of `hi`.'],
          solutionTakeaway: '`std::span` + standard binary search bounds write clean zero-allocation O(log n) queries.',
          starterCode: `#include <algorithm>\n#include <iostream>\n#include <span>\n#include <vector>\n\nint count_in_range(std::span<const int> xs, int lo, int hi) {\n    // TODO: use std::lower_bound and std::upper_bound on xs in O(log n)\n    return 0;\n}\n\nint main() {\n    int n, lo, hi;\n    if (!(std::cin >> n >> lo >> hi)) return 0;\n    std::vector<int> nums(n);\n    for (int i = 0; i < n; ++i) std::cin >> nums[i];\n    std::cout << count_in_range(nums, lo, hi) << "\\n";\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m4-tc1', input: '6 20 35\n10 20 20 20 35 50', expectedStdout: '4' },
            { id: 'cpp-m4-tc2', input: '4 100 200\n1 5 9 12', expectedStdout: '0' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m5-conc',
      title: 'Concurrency, Memory Models, Exception Guarantees & Performance (`CP / E / Per`)',
      summary: 'Happens-before atomics, jthread/scoped_lock deadlocks, false sharing alignment, FFI noexcept & TSan.',
      items: [
        { id: 'cpp-m5-notes', type: 'notes', title: 'C++ Memory Model, Atomics CAS, Locks, FFI noexcept & False Sharing', readMins: 20, markdown: readAuthorMd('cpp-m5.md') },
        { id: 'cpp-m5-conc-notes', type: 'notes', title: 'C++ Core Guidelines: Concurrency, Parallelism & Lock-Free Rules (CP)', readMins: 24, markdown: cppConcurrency },
        { id: 'cpp-m5-err-notes', type: 'notes', title: 'C++ Core Guidelines: Exception Safety Guarantees & Error Handling (E.)', readMins: 22, markdown: cppErrors },
        { id: 'cpp-m5-perf-notes', type: 'notes', title: 'C++ Core Guidelines: Systems Performance & Cache Rules (Per.)', readMins: 16, markdown: cppPerf },
        {
          id: 'cpp-m5-quiz',
          type: 'quiz',
          title: 'Memory Models, Atomics, Exceptions & Cache Alignment Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q5', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m5), { idx: 0 }, 12, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m5-lab',
          type: 'lab',
          title: 'Lab 6: Zero-Copy Safe Token Parser With std::string_view & std::optional',
          estimatedMins: 18,
          language: 'cpp',
          objective: 'Parse lines formatted `key=positive_int` via `std::string_view` and `std::optional<int>` skipping malformed or negative entries without exceptions or string allocations; print `valid:<cnt> sum:<total>`.',
          steps: ['Implement `parse_nonneg(std::string_view sv)` returning `std::nullopt` on empty/non-digit inputs.', 'Split on `=` via `sv.find(\'=\')` and `sv.substr(...)`.', 'Sum valid values inside a `long long` accumulator outputting `valid:<cnt> sum:<total>`.'],
          hints: ['Guard empty integer substring `if (num_sv.empty()) return std::nullopt;` before looping digits!'],
          solutionTakeaway: '`std::string_view` + `std::optional` parse untrusted inputs cleanly with zero heap copies and exception-free safety.',
          starterCode: `#include <cstdint>\n#include <iostream>\n#include <optional>\n#include <string>\n#include <string_view>\n\nstd::optional<int64_t> parse_kv_value(std::string_view line) {\n    // TODO: split line on '=', validate right-hand side is non-empty digits -> optional<int64_t>\n    return std::nullopt;\n}\n\nint main() {\n    std::string line;\n    int valid = 0;\n    int64_t total = 0;\n    while (std::getline(std::cin, line)) {\n        if (auto val = parse_kv_value(line)) {\n            ++valid;\n            total += *val;\n        }\n    }\n    std::cout << "valid:" << valid << " sum:" << total << "\\n";\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m5-tc1', input: 'cpu=40\nmem=bad\nworkers=-5\ndisk=110\nbadline\n', expectedStdout: 'valid:2 sum:150' },
            { id: 'cpp-m5-tc2', input: 'a=100\nb=0\nc=\n', expectedStdout: 'valid:2 sum:100' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m3',
      title: 'Synthesis Revision & Final Certification Exam',
      summary: 'High-yield C++20 ownership, UB, concurrency & template guidelines, 14 flashcards, and 30-question Final Exam.',
      items: [
        {
          id: 'cpp-m3-rev',
          type: 'revision',
          title: 'Quick Revision: C++20 Lifetimes, Ownership & UB Cheat Sheet',
          estimatedMins: 16,
          summaryPoints: [
            'Pass cheap scalars & non-owning views (`int`, `std::string_view`, `std::span<const T>`) by value; borrow large structs/containers via `const&`.',
            'Never return references/`string_view` pointing to local stack variables or temporary strings; return `std::vector`/`std::string` by value via PRVO.',
            'Guard against signed overflow UB (`int64_t`, `0LL` accumulate seed!), unsigned empty wraparound (`size_t 0 - 1`), and mixed signed compares (`std::cmp_less`).',
            'Declare zero raw owning `new`/`delete`; default to `std::make_unique<T>` (`reset()` destroys, `.release()` leaks raw ptr) and break `shared_ptr` cycles via `std::weak_ptr::lock()`.',
            'Follow Rule of Zero; when writing Rule of Five, mark moves `noexcept` (`std::vector` copies unless moves promise `noexcept`!) and clear moved pointers (`std::exchange`).',
            'Prevent Polymorphic slicing via `const Base&` / `unique_ptr<Base>`, mark destructors `virtual ~Base() = default;`, and annotate overrides with `override`.',
            'Default to contiguous `std::vector` + `.reserve()`; inspect associative maps via `.find()` / `.contains()` / `.try_emplace()`; avoid `std::vector<bool>` proxies.',
            'Keep `std::sort` comparators strictly irreflexive (`<`, never `<=`); compose C++20 `std::ranges` projections comfortably.',
            'Use C++20 `std::jthread` + `std::scoped_lock` (never `volatile` flags or unnamed lock guards!) and pass predicates to `condition_variable::wait`.',
            'Compile continuously with `-std=c++20 -Wall -Wextra -Wpedantic -Werror` and validate tests with ASan + UBSan + TSan!',
          ],
          referenceTables: [
            {
              id: 'cpp-ref-ownership',
              title: 'C++ Core Guidelines Ownership & Parameter Passing Matrix',
              headers: ['Intent / Ownership', 'Function Parameter / Type', 'Safety / Lifetime Guarantee'],
              rows: [
                ['Unique exclusive ownership', '`std::unique_ptr<T>` (transfer via `std::move`)', 'Zero overhead deterministic destruction on scope exit'],
                ['Shared reference-counted ownership', '`std::shared_ptr<T>` + `std::weak_ptr<T>`', 'Always break cycles via `weak_ptr::lock()`'],
                ['Non-owning contiguous array / string', '`std::span<const T>` / `std::string_view`', '16B value view; never extend past owner lifetime'],
                ['Read-only expensive struct', '`const T&`', 'Avoids copy; bind safely inside local call frame only'],
                ['Consuming sink / transfer', '`std::vector<T>` / `std::string` return by value', 'C++17 PRVO guarantees zero-copy elision on prvalue returns'],
              ],
            },
            {
              id: 'cpp-ref-concurrency',
              title: 'Concurrency Primitives & Sanitizers Quick Matrix',
              headers: ['Problem Class', 'Broken Legacy Idiom', 'C++20 Safe Replacement'],
              rows: [
                ['Thread lifecycle / exceptions', '`std::thread t; ... t.join();`', '`std::jthread` (RAII auto-join + stop_token)'],
                ['Locking multiple mutexes', '`lock(m1); lock(m2);`', '`std::scoped_lock lock(m1, m2);` (deadlock-free)'],
                ['Cross-thread signaling flag', '`volatile bool ready;`', '`std::atomic<bool>` (`acquire`/`release`) or `mutex`'],
                ['Detecting UB / leaks / races', 'Uninstrumented `-O2` builds', '`-fsanitize=address,undefined` and `-fsanitize=thread`'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Writing `for (size_t i = 0; i < vec.size() - 1; ++i)` or seeding `std::accumulate(..., 0)`.',
              whyItFails: 'When `vec` is empty `0ULL - 1ULL` underflows to `SIZE_MAX` causing out-of-bounds reads, and 32-bit `0` overflows `int` silently.',
              fix: 'Guard `vec.size() < 2` or write `i + 1 < vec.size()` / `std::ssize(vec)`, and seed `0LL` (`int64_t`) for large sums.',
            },
            {
              mistake: 'Storing `std::string_view` to temporary strings or returning references to local variables.',
              whyItFails: 'Temporary strings destroy at the semicolon leaving `string_view` dangling (Use-After-Free UB).',
              fix: 'Bind `string_view` strictly to lvalues whose storage outlives the view, and return owning `std::string` by value.',
            },
            {
              mistake: 'Using `operator[]` (`if (counts[k] > 0)`) or keeping raw pointers/iterators across `vec.push_back()`.',
              whyItFails: '`counts[k]` mutates maps by inserting default zero entries, and `vector` growth invalidates every old element pointer.',
              fix: 'Use `.contains()` / `.find()` for read-only lookups and call `vec.reserve(N)` or store integer indices.',
            },
            {
              mistake: 'Writing `a <= b` in `std::sort` comparators or omitting `noexcept` on custom move constructors.',
              whyItFails: '`<=` violates Strict Weak Ordering irreflexivity (`comp(x,x)` must be `false`), crashing sorting partitions; un-marked moves force `std::vector` to copy.',
              fix: 'Compare strictly with `<` (`std::tie`) and mark custom Rule-of-Five move constructors/assignments `noexcept`.',
            },
            {
              mistake: 'Writing an unnamed temporary `std::unique_lock<std::mutex>(mtx);` or deleting derived objects without `virtual ~Base()`.',
              whyItFails: 'Unnamed temporaries destroy immediately at the semicolon (zero lock protection!), and non-virtual base destructors invoke UB on `unique_ptr<Base>`.',
              fix: 'Name every lock (`std::scoped_lock guard(mtx);`) and declare `virtual ~Base() = default;` on every polymorphic interface.',
            },
            {
              mistake: 'Synchronizing threads via `volatile bool` or ignoring 64-byte cache-line false sharing.',
              whyItFails: '`volatile` provides zero memory ordering fences or atomicity across cores, and packed thread counters thrash L1 cache lines.',
              fix: 'Use `std::atomic<T>` or `std::mutex` + condition variables, and pad hot worker counters with `alignas(64)`.',
            },
          ],
          flashcards: [
            { id: 'cpp-fc-1', topicTag: 'Undefined Behavior', front: 'Why does `for (size_t i = 0; i < v.size() - 1; ++i)` crash on empty vectors?', back: 'Unsigned subtraction `0ULL - 1ULL` wraps to `SIZE_MAX (~1.84e19)`. Guard `v.size() < 2`, write `i + 1 < v.size()`, or use `std::ssize(v)`!' },
            { id: 'cpp-fc-2', topicTag: 'Type Safety', front: 'Why use `std::bit_cast<uint32_t>(float_val)` instead of `*reinterpret_cast<uint32_t*>(&f)`?', back: 'Type-punning unrelated pointers triggers Strict Aliasing UB; `std::bit_cast` (or `memcpy`) preserves standard object lifetime safely at 0 cost!' },
            { id: 'cpp-fc-3', topicTag: 'Move Semantics', front: 'What does `std::move(x)` execute at CPU runtime, and what happens if `x` is `const`?', back: 'Zero runtime instructions — purely casts to xvalue `T&&`! Moving a `const` object silently invokes **Copy Construction** instead of moving!' },
            { id: 'cpp-fc-4', topicTag: 'Value Categories', front: 'Inside `void consume(Buffer&& buf)`, is variable `buf` an lvalue or rvalue?', back: 'An **lvalue** ("if it has a name, it is an lvalue!") — pass forward with `std::move(buf)` to move from `buf` reliably!' },
            { id: 'cpp-fc-5', topicTag: 'Rule of Five', front: 'Why MUST move constructors/assignments be marked `noexcept`?', back: '`std::vector` reallocation falls back to slower **copying** (`std::move_if_noexcept`) unless element moves guarantee `noexcept`!' },
            { id: 'cpp-fc-6', topicTag: 'Smart Pointers', front: 'How fix `shared_ptr` Parent <-> Child cyclic memory leaks?', back: 'Make parent/back pointers `std::weak_ptr` and upgrade atomically via `if (auto sp = wp.lock())` (never check `!wp.expired()` separately!).' },
            { id: 'cpp-fc-7', topicTag: 'OOP & Polymorphism', front: 'What happens if a derived class fails to mark base `~Shape()` as `virtual`?', back: 'Deleting `Derived` via `unique_ptr<Shape>` calls ONLY `~Shape()`, skipping `~Derived()` and leaking derived fields (**UB**!).' },
            { id: 'cpp-fc-8', topicTag: 'STL Maps', front: 'Why does `if (counts[missing_key] > 0)` mutate `std::unordered_map`?', back: '`operator[]` silently inserts zero-initialized keys if missing; use `.find()` or C++20 `.contains()` cleanly for reads!' },
            { id: 'cpp-fc-9', topicTag: 'Algorithms', front: 'Why does `std::sort` crash on comparators returning `a <= b`?', back: 'Violates irreflexivity (`comp(x, x)` must equal `false`), sending partition pointers straight past bounds!' },
            { id: 'cpp-fc-10', topicTag: 'Containers', front: 'Explain `.reserve(N)` vs `.resize(N)` on `std::vector`:', back: '`.reserve(N)` allocates capacity ONLY (`size()` stays `0`, `v[0]` invalid!); `.resize(N)` constructs `N` live elements.' },
            { id: 'cpp-fc-11', topicTag: 'Concurrency', front: 'Why is `std::jthread` preferred over legacy `std::thread` and `scoped_lock(m1, m2)` over `lock(m1); lock(m2)`?', back: '`jthread` joins deterministically in its destructor (`noexcept`/exceptions safe without `std::terminate()`); `scoped_lock` locks N mutexes deadlock-free!' },
            { id: 'cpp-fc-12', topicTag: 'Memory Model', front: 'Why is `volatile bool ready` broken for multi-thread synchronization?', back: '`volatile` omits atomicity & memory fences (meant for hardware MMIO/signals); cross-thread state requires `std::atomic` / `std::mutex`!' },
            { id: 'cpp-fc-13', topicTag: 'RAII Traps', front: 'What happens calling an unnamed `std::unique_lock<std::mutex>(mtx);` or discarded `std::async` future?', back: 'Temporary RAII objects destroy **AT THE SEMICOLON**: the lock unlocks early (`zero protection!`) and temporary async futures block synchronously!' },
            { id: 'cpp-fc-14', topicTag: 'Performance', front: 'How stop False Sharing across per-thread counters `counts[0], counts[1]`?', back: 'Separate hot per-thread atomics onto independent 64-byte CPU cache lines using `alignas(64)` (`std::hardware_destructive_interference_size`)!' },
          ],
        },
        {
          id: 'cpp-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: C++20 Systems & Memory Safety',
          durationMins: 45,
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-fin', [], examCursor, 30, cppExamPool, seenPrompts),
        },
      ],
    },
  ];

  return {
    id: 'cpp-systems',
    slug: 'modern-cpp-systems',
    title: 'Modern C++ Systems & Memory Safety',
    track: 'Systems & C++',
    category: 'Systems & C++',
    level: 'Intermediate',
    description: 'Deep C++20 systems engineering covering RAII, smart pointers, Rule of Zero/Five, move semantics, C++ Core Guidelines (F/ES/I/R/C/T/SL/CP/E/Per), templates/concepts, memory-order concurrency, and UB sanitizers across 9 modules, 25 chapters, and 6 IDE C++ labs.',
    estimatedHours: 50,
    instructor: 'Dr. Elena Rostova',
    instructorInit: 'ER',
    featured: true,
    following: false,
    popularity: 91,
    publishedOrder: 3,
    poster: {
      gradient: 'from-[#0B0F17] via-[#151E2E] to-[#0A1322]',
      accentHex: '#38BDF8',
      secondaryHex: '#F59E0B',
      badge: 'C++20 · SYSTEMS',
      kicker: 'RAII · CONCEPTS · CONCURRENCY',
      headline: 'Modern C++20 Systems',
      codeSnippet: 'CppCoreGuidelines + C++20',
      motif: 'cpp',
    },
    attribution: {
      sourceName: 'Adapted from isocpp/CppCoreGuidelines & modern-cpp-features',
      sourceUrl: 'https://github.com/isocpp/CppCoreGuidelines',
      license: 'MIT License',
    },
    modules,
  };
}

const targets = [
  ['sql-relational-design.json', buildSqlCourse()],
  ['modern-cpp-systems.json', buildCppCourse()],
];

for (const [file, course] of targets) {
  const cleanedCourse = cleanCourseTitles(course);
  const outPath = path.join(OUT_DIR, file);
  fs.writeFileSync(outPath, `${JSON.stringify(cleanedCourse, null, 2)}\n`, 'utf8');
  console.log(`Generated ${outPath}`);
}
