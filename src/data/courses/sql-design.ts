import type { Course } from '@/types/learn';

export const sqlDesignCourse: Course = {
  id: 'sql-design',
  slug: 'sql-relational-design',
  title: 'SQL & Relational Query Design',
  track: 'SQL & Data',
  category: 'Databases & SQL',
  level: 'Beginner',
  description:
    'Learn SQL and relational database design from scratch: schemas, constraints, filtering & sorting, INNER vs LEFT JOINs, GROUP BY vs HAVING, conditional aggregation, CTEs, window functions, quick revision sheets, and final exam.',
  estimatedHours: 14,
  instructor: 'Marcus Vance',
  instructorInit: 'MV',
  featured: true,
  following: false,
  popularity: 93,
  publishedOrder: 4,
  poster: {
    gradient: 'from-[#1E190C] via-[#312611] to-[#120F08]',
    accentHex: '#FACC15',
    secondaryHex: '#D97706',
    badge: 'SQLITE · RELATIONAL',
    kicker: 'SCHEMAS · JOINS · WINDOWING',
    headline: 'Relational Query Craft',
    codeSnippet: 'RANK() OVER (ORDER BY salary DESC)',
    motif: 'sql',
  },
  attribution: {
    sourceName: 'Adapted from PostgreSQL Official Tutorial Part I & II and SQLite Docs',
    sourceUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
    license: 'PostgreSQL License',
  },
  modules: [
    {
      id: 'sql-m0',
      title: 'Relational Schemas, Filtering & Sorting (From Scratch)',
      summary:
        'Start from tables, primary/foreign keys, and constraints, then filter and rank single tables cleanly with WHERE, ORDER BY, and LIMIT.',
      items: [
        {
          id: 'sql-m0-notes',
          type: 'notes',
          title: 'From Scratch: Tables, Keys, Constraints & Basic SELECT',
          readMins: 9,
          tldr: [
            'A relational table consists of unordered rows adhering to typed columns (`INTEGER`, `TEXT`, `NUMERIC`) and constraints (`PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `CHECK`).',
            'Rows have no guaranteed display order unless you explicitly specify `ORDER BY ... ASC | DESC`.',
            '`NULL` denotes an unknown/absent value: never check `col = NULL`; always write `col IS NULL` or `col IS NOT NULL`.',
          ],
          sections: [
            {
              id: 'relational-keys-constraints',
              heading: 'Schemas, Primary Keys & Three-Valued NULL Logic',
              paragraphs: [
                'SQL models entities as relations where a `PRIMARY KEY` uniquely identifies every row and a `FOREIGN KEY` references an existing parent row so orphan records cannot sneak in.',
                'When filtering with `WHERE`, remember three-valued logic: comparing anything with `NULL` using `=` or `!=` yields `UNKNOWN` (excluded by `WHERE`). Always check missingness with `IS NULL` or `IS NOT NULL` and replace nulls cleanly during output with `COALESCE(col, fallback)`.',
              ],
              table: {
                caption: 'Essential DDL Constraints & Null Rules',
                headers: ['Constraint / Operator', 'Enforces / Evaluates', 'Key Gotcha'],
                rows: [
                  ['`PRIMARY KEY`', 'Unique non-null row identifier', 'Enables fast B-Tree lookup automatically'],
                  ['`FOREIGN KEY`', 'Referential integrity to parent table', 'Requires explicit enablement in some engines (`PRAGMA foreign_keys = ON`)'],
                  ['`CHECK (price >= 0)`', 'Row-level domain rule on write', 'Null values satisfy CHECK unless `NOT NULL` is also declared'],
                  ['`IS NULL` / `COALESCE`', 'Test or substitute unknown values', '`col = NULL` NEVER evaluates true in SQL'],
                ],
              },
              codeBlock: {
                filename: 'schema_basics.sql',
                language: 'sql',
                runnableInIde: true,
                code: `DROP TABLE IF EXISTS books;
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  genre TEXT NOT NULL,
  rating NUMERIC CHECK (rating >= 0 AND rating <= 5)
);

INSERT INTO books (id, title, genre, rating) VALUES
  (1, 'Database Internals', 'Systems', 4.9),
  (2, 'Designing Data Systems', 'Systems', 5.0),
  (3, 'SQL Cookbook', 'Databases', 4.7);

SELECT title, rating FROM books WHERE genre = 'Systems' ORDER BY rating DESC, title ASC;`,
              },
            },
          ],
          keyTakeaways: [
            'Always pair secondary ties inside `ORDER BY` (e.g., `ORDER BY score DESC, id ASC`) so output remains deterministic.',
          ],
        },
        {
          id: 'sql-m0-quiz',
          type: 'quiz',
          title: 'Schema & NULL Logic Quiz',
          passScore: 75,
          questions: [
            {
              id: 'sql-q0',
              prompt: 'Why does `SELECT * FROM users WHERE deleted_at = NULL;` return zero rows even when rows contain NULL?',
              options: [
                'Because SQL evaluates `value = NULL` as `UNKNOWN`, never `TRUE`',
                'Because `NULL` equals empty string `""`',
                'Because `ORDER BY` is missing',
                'Because `WHERE` only checks integers',
              ],
              correctIndex: 0,
              explanation: 'SQL three-valued logic requires `deleted_at IS NULL` to test for missing values.',
            },
            {
              id: 'sql-q0b',
              prompt: 'What does `COALESCE(bonus, 0)` return when `bonus` is `NULL`?',
              options: ['`NULL`', '`0`', '`-1`', '`Error`'],
              correctIndex: 1,
              explanation: '`COALESCE` returns its first non-null argument.',
            },
          ],
        },
        {
          id: 'sql-m0-lab',
          type: 'lab',
          title: 'Lab 1: Schema Filter, COALESCE & Deterministic Sort',
          estimatedMins: 14,
          language: 'sql',
          objective:
            'Query active (`active = 1`) products costing at least `20`, substitute missing `category` nulls with `General`, and return `(name, effective_category, price)` ordered by `price DESC, name ASC`.',
          steps: [
            'Keep the `DROP/CREATE/INSERT` setup at the top of `query.sql` untouched.',
            'Filter rows with `WHERE active = 1 AND price >= 20`.',
            'Select `name`, `COALESCE(category, \'General\') AS effective_category`, and `price`, sorted cleanly.',
          ],
          hints: [
            'Remember: NEVER test `category = NULL`; let `COALESCE(category, \'General\')` handle null defaults.',
          ],
          solutionTakeaway:
            'Combining `WHERE`, `COALESCE`, and tie-broken `ORDER BY` turns nullable records into deterministic reports.',
          starterCode: `DROP TABLE IF EXISTS products;
CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  price INTEGER NOT NULL,
  active INTEGER NOT NULL
);

INSERT INTO products (id, name, category, price, active) VALUES
  (1, 'USB-C Dock', 'Hardware', 85, 1),
  (2, 'Sticker Pack', 'Swag', 8, 1),
  (3, 'Laptop Stand', NULL, 45, 1),
  (4, 'Legacy Mouse', 'Hardware', 30, 0),
  (5, 'Mechanical Keycap', NULL, 45, 1);

-- TODO: SELECT name, COALESCE(category, 'General') AS effective_category, price ...
-- Filter active = 1 AND price >= 20, ORDER BY price DESC, name ASC
`,
          testCases: [
            {
              id: 'sql-m0-lab-tc1',
              input: '',
              expectedStdout: 'USB-C Dock|Hardware|85\nLaptop Stand|General|45\nMechanical Keycap|General|45',
            },
          ],
        },
      ],
    },
    {
      id: 'sql-m1',
      title: 'Joins, Aggregations & Window Functions',
      summary:
        'Connect normalized tables with INNER/LEFT JOINs, understand WHERE vs GROUP BY vs HAVING execution order, and rank groups with windowing.',
      items: [
        {
          id: 'sql-m1-notes',
          type: 'notes',
          title: 'SQL Execution Order, LEFT JOINs & Windowing Mechanics',
          readMins: 12,
          tldr: [
            'SQL logically executes `FROM / JOIN` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` / `OVER (...)` -> `ORDER BY`.',
            'Never filter nullable `LEFT JOIN` right-table columns in `WHERE`; place right-table filters inside the `ON` condition.',
            'Window functions (`RANK() OVER (...)`, `SUM() OVER (...)`) compute across partitions without collapsing rows.',
          ],
          sections: [
            {
              id: 'inner-and-left-joins',
              heading: 'INNER JOIN vs. LEFT JOIN and the NULL Trap',
              paragraphs: [
                'Normalized schemas split entities across tables linked by foreign keys (for example, `employees.dept_id -> departments.id`). An `INNER JOIN` emits pairs only where the join predicate matches on both sides.',
                'A `LEFT JOIN` guarantees every row from the left table appears at least once in the intermediate result, with `NULL` values in the right-table columns when no match exists. Be careful when combining `LEFT JOIN` with `WHERE`: adding `WHERE right_table.col = "X"` discards the unmatched `NULL` rows and silently converts your `LEFT JOIN` into an `INNER JOIN`.',
              ],
              callout: {
                kind: 'pitfall',
                title: 'Filter Right-Table Conditions Inside ON for LEFT JOIN',
                body: 'If you want all departments plus only active employees in each department, place `AND e.status = \'active\'` inside the `LEFT JOIN ... ON` clause rather than in `WHERE`.',
              },
            },
            {
              id: 'grouping-and-having',
              heading: 'Logical Execution Order: WHERE vs. GROUP BY vs. HAVING',
              paragraphs: [
                'Although `SELECT` is written first, SQL executes logically in a strict pipeline: `FROM / JOIN` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` (including window functions) -> `ORDER BY`.',
                'Because `WHERE` runs before grouping, it cannot reference aggregate functions like `COUNT(*)` or `SUM(salary)`. Use `WHERE` to exclude raw input rows early, and use `HAVING` to filter collapsed groups after `GROUP BY` completes.',
              ],
              table: {
                headers: ['Clause', 'Runs On', 'Can Reference Aggregates?', 'Typical Purpose'],
                rows: [
                  ['FROM / JOIN', 'Base tables', 'No', 'Combine rows via key predicates'],
                  ['WHERE', 'Individual rows', 'No', 'Drop rows before grouping'],
                  ['GROUP BY', 'Filtered rows', 'Creates groups', 'Collapse rows by key columns'],
                  ['HAVING', 'Grouped buckets', 'Yes', 'Keep groups meeting aggregate criteria'],
                  ['OVER (...)', 'Window partitions', 'Yes (in SELECT)', 'Running totals, ranks without collapsing'],
                ],
              },
            },
            {
              id: 'window-functions',
              heading: 'Window Functions with PARTITION BY and ORDER BY',
              paragraphs: [
                'Aggregate queries with `GROUP BY` collapse N rows into 1 row per group. Window functions keep all N rows intact while computing a value across a related frame defined by `OVER (PARTITION BY ... ORDER BY ...)`.',
                'You can even combine `GROUP BY` and a window function in the same query: SQL computes the grouped `SUM(salary)` first, and then `RANK() OVER (ORDER BY SUM(salary) DESC)` ranks the resulting department summary rows.',
              ],
              callout: {
                kind: 'tip',
                title: 'ROW_NUMBER vs. RANK vs. DENSE_RANK',
                body: '`ROW_NUMBER()` always assigns 1, 2, 3 even on ties; `RANK()` leaves gaps after ties (1, 1, 3); `DENSE_RANK()` keeps consecutive numbers (1, 1, 2).',
              },
              codeBlock: {
                filename: 'joins_and_windows.sql',
                language: 'sql',
                runnableInIde: true,
                code: `DROP TABLE IF EXISTS emp_demo;
DROP TABLE IF EXISTS dept_demo;

CREATE TABLE dept_demo (
  id INTEGER PRIMARY KEY,
  dept_name TEXT NOT NULL
);

CREATE TABLE emp_demo (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  dept_id INTEGER NOT NULL,
  salary INTEGER NOT NULL
);

INSERT INTO dept_demo (id, dept_name) VALUES
  (1, 'Engineering'),
  (2, 'Product'),
  (3, 'Research');

INSERT INTO emp_demo (id, name, dept_id, salary) VALUES
  (1, 'Ada', 1, 150000),
  (2, 'Linus', 1, 135000),
  (3, 'Grace', 2, 125000);

SELECT
  d.dept_name,
  COUNT(e.id) AS headcount,
  COALESCE(SUM(e.salary), 0) AS total_salary,
  RANK() OVER (ORDER BY COALESCE(SUM(e.salary), 0) DESC) AS payroll_rank
FROM dept_demo d
LEFT JOIN emp_demo e ON e.dept_id = d.id
GROUP BY d.id, d.dept_name
ORDER BY payroll_rank ASC, d.dept_name ASC;
`,
              },
            },
          ],
          keyTakeaways: [
            'Use `LEFT JOIN` with `COALESCE` when unmatched parent rows must remain visible.',
            'Filter raw rows in `WHERE` before grouping and filter aggregate metrics in `HAVING` after `GROUP BY`.',
            'Window functions execute after `GROUP BY` and `HAVING`, letting you rank or compute running totals across grouped results.',
          ],
        },
        {
          id: 'sql-m1-quiz',
          type: 'quiz',
          title: 'Concept Check: Joins, Grouping & Windows',
          passScore: 75,
          questions: [
            {
              id: 'sql-q1',
              prompt: 'Which clause filters rows BEFORE `GROUP BY` forms buckets?',
              options: ['HAVING', 'WHERE', 'ORDER BY', 'OVER'],
              correctIndex: 1,
              explanation:
                '`WHERE` filters individual input rows prior to `GROUP BY`, whereas `HAVING` filters groups after aggregation.',
            },
            {
              id: 'sql-q2',
              prompt: 'Why does the query below omit departments with zero employees despite using `LEFT JOIN`?',
              codeSnippet: {
                language: 'sql',
                code: `SELECT d.dept_name, e.name
FROM departments d
LEFT JOIN employees e ON e.dept_id = d.id
WHERE e.salary > 50000;`,
              },
              options: [
                'SQLite treats LEFT JOIN identically to INNER JOIN.',
                'Unmatched rows have `e.salary IS NULL`, and `NULL > 50000` is false/unknown in `WHERE`.',
                'GROUP BY is required before WHERE.',
                'LEFT JOIN only returns the first matching row.',
              ],
              correctIndex: 1,
              explanation:
                'Filtering `e.salary > 50000` in `WHERE` rejects every unmatched department row where `e.salary` is `NULL`. Moving the filter into `ON` preserves unmatched rows.',
            },
            {
              id: 'sql-q3',
              prompt: 'How many rows does `SELECT name, dept_id, SUM(salary) OVER (PARTITION BY dept_id) FROM employees` return if `employees` has 12 rows across 3 departments?',
              options: ['3 rows', '12 rows', '1 row', '36 rows'],
              correctIndex: 1,
              explanation:
                'Window functions compute an aggregate per partition without collapsing rows, so all 12 employee rows are preserved.',
            },
            {
              id: 'sql-q4',
              prompt: 'If two departments tie for 1st place in payroll, what rank does `RANK() OVER (ORDER BY total_salary DESC)` assign to the next-highest department?',
              options: ['1', '2', '3', 'NULL'],
              correctIndex: 2,
              explanation:
                '`RANK()` leaves a gap after ties (`1, 1, 3`), whereas `DENSE_RANK()` assigns `1, 1, 2`.',
            },
          ],
        },
        {
          id: 'sql-m1-lab',
          type: 'lab',
          title: 'Lab 2: Department Payroll & Rank Analysis',
          estimatedMins: 20,
          language: 'sql',
          objective:
            'Combine `INNER JOIN`, `GROUP BY`, and `RANK() OVER (ORDER BY SUM(e.salary) DESC)` in SQLite 3 to summarize and rank department payroll.',
          steps: [
            'Keep the `DROP TABLE`, `CREATE TABLE`, and `INSERT` statements at the top of `query.sql` intact.',
            'Join `departments d` with `employees e` on `e.dept_id = d.id` using `INNER JOIN`.',
            'Group by `d.id, d.name` and select `d.name`, `COUNT(e.id) AS headcount`, `SUM(e.salary) AS total_payroll`, and `RANK() OVER (ORDER BY SUM(e.salary) DESC) AS payroll_rank`.',
            'Order the final output by `payroll_rank ASC, d.name ASC`.',
            'Run tests in Cortex IDE and verify the pipe-delimited output matches `Engineering|2|260000|1` followed by `Product` and `Design`.',
          ],
          hints: [
            'Write `SELECT d.name AS department_name, COUNT(e.id) AS headcount, SUM(e.salary) AS total_payroll, RANK() OVER (ORDER BY SUM(e.salary) DESC) AS payroll_rank ...`.',
          ],
          solutionTakeaway:
            'SQL computes `GROUP BY` sums first, allowing `RANK() OVER (...)` in `SELECT` to rank department aggregates directly.',
          starterCode: `DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS departments;

CREATE TABLE departments (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE employees (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  dept_id INTEGER NOT NULL,
  salary INTEGER NOT NULL
);

INSERT INTO departments (id, name) VALUES
  (1, 'Engineering'),
  (2, 'Product'),
  (3, 'Design');

INSERT INTO employees (id, name, dept_id, salary) VALUES
  (1, 'Elena', 1, 120000),
  (2, 'Marcus', 1, 140000),
  (3, 'Priya', 2, 110000),
  (4, 'Liam', 2, 130000),
  (5, 'Sora', 3, 95000);

-- TODO: Write a single SELECT query below (keep table setup above intact)
-- Return columns: department_name, headcount, total_payroll, payroll_rank
-- Combine INNER JOIN, GROUP BY, and RANK() OVER (ORDER BY SUM(e.salary) DESC)
-- Order results by payroll_rank ASC, d.name ASC
`,
          testCases: [
            {
              id: 'sql-m1-lab-tc1',
              input: '',
              expectedStdout: 'Engineering|2|260000|1\nProduct|2|240000|2\nDesign|1|95000|3',
              isHidden: false,
            },
          ],
        },
      ],
    },
    {
      id: 'sql-m2',
      title: 'CTEs, Top-N Per Group & Query Indexes',
      summary:
        'Structure multi-stage analytics cleanly using Common Table Expressions (`WITH`), `ROW_NUMBER()` Top-N filters, and selective B-Tree indexes.',
      items: [
        {
          id: 'sql-m2-notes',
          type: 'notes',
          title: 'WITH CTEs, Conditional CASE Aggregation & B-Tree Indexes',
          readMins: 10,
          tldr: [
            'Common Table Expressions (`WITH step_name AS (...)`) read top-down and replace deeply nested subqueries.',
            'Top-N per group combines `ROW_NUMBER() OVER (PARTITION BY grp ORDER BY val DESC)` inside a CTE with an outer `WHERE rn <= N`.',
            'Place the most selective equality columns first inside multi-column B-Tree indexes (`CREATE INDEX idx ON t(col_eq, col_range)`).',
          ],
          sections: [
            {
              id: 'top-n-cte',
              heading: 'Top-N Per Category Using CTE + ROW_NUMBER',
              paragraphs: [
                'Because SQL prohibits referencing window functions directly inside `WHERE` (window functions evaluate during `SELECT`), wrap the windowed query inside a `WITH ranked AS (...)` CTE and filter `WHERE rn <= N` in the outer query.',
              ],
              codeBlock: {
                filename: 'cte_top_n.sql',
                language: 'sql',
                runnableInIde: true,
                code: `DROP TABLE IF EXISTS scores;
CREATE TABLE scores (team TEXT, player TEXT, pts INTEGER);
INSERT INTO scores VALUES ('Red','A',12),('Red','B',19),('Blue','C',15),('Blue','D',10);

WITH ranked AS (
  SELECT team, player, pts,
         ROW_NUMBER() OVER (PARTITION BY team ORDER BY pts DESC) AS rn
  FROM scores
)
SELECT team, player, pts FROM ranked WHERE rn = 1 ORDER BY team ASC;`,
              },
            },
          ],
          keyTakeaways: [
            'Explain query plans (`EXPLAIN QUERY PLAN` / `EXPLAIN ANALYZE`) to verify indexes turn full `SCAN`s into fast `SEARCH` lookups.',
          ],
        },
        {
          id: 'sql-m2-lab',
          type: 'lab',
          title: 'Lab 3: Highest Earner Per Department With CTE',
          estimatedMins: 16,
          language: 'sql',
          objective:
            'Use a `WITH` CTE and `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, name ASC)` to output `(dept, name, salary)` for the single top earner per department ordered by `dept ASC`.',
          steps: [
            'Keep table setup statements intact.',
            'Assign `rn = ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC, name ASC)` inside a CTE.',
            'Select `dept, name, salary` where `rn = 1`, ordered by `dept ASC`.',
          ],
          hints: [
            'Window functions cannot be placed in `WHERE`; filter `WHERE rn = 1` outside the `WITH` CTE.',
          ],
          solutionTakeaway:
            'CTE + `ROW_NUMBER() OVER (PARTITION BY ...)` is the standard relational idiom for Top-N per group.',
          starterCode: `DROP TABLE IF EXISTS staff;
CREATE TABLE staff (
  id INTEGER PRIMARY KEY,
  dept TEXT NOT NULL,
  name TEXT NOT NULL,
  salary INTEGER NOT NULL
);

INSERT INTO staff (id, dept, name, salary) VALUES
  (1, 'Backend', 'Arjun', 140000),
  (2, 'Backend', 'Maya', 155000),
  (3, 'Data', 'Chen', 130000),
  (4, 'Data', 'Zoe', 130000);

-- TODO: Use WITH ranked AS (...) + ROW_NUMBER() to return (dept, name, salary) top 1 per dept
-- Tie-break equal salaries by name ASC with final ORDER BY dept ASC
`,
          testCases: [
            {
              id: 'sql-m2-lab-tc1',
              input: '',
              expectedStdout: 'Backend|Maya|155000\nData|Chen|130000',
            },
          ],
        },
      ],
    },
    {
      id: 'sql-m3',
      title: 'Quick SQL Revision & Final Exam',
      summary:
        'Master the logical clause execution pipeline, Join Null traps, window rank functions, flashcards, and timed Final Exam.',
      items: [
        {
          id: 'sql-m3-rev',
          type: 'revision',
          title: 'Quick Revision: SQL Pipeline, Joins & Windowing Sheet',
          estimatedMins: 8,
          summaryPoints: [
            'Execution pipeline: `FROM/JOIN` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` (windows) -> `ORDER BY` -> `LIMIT`.',
            '`COUNT(*)` counts all rows including NULLs; `COUNT(col)` counts non-null values in `col` only.',
            'Right-table predicates for preserved `LEFT JOIN` matches belong inside `ON`, NOT `WHERE`.',
          ],
          referenceTables: [
            {
              id: 'sql-window-table',
              title: 'Ranking Window Function Comparison (Ties: 90, 90, 80)',
              headers: ['Function', 'Output Ranks', 'Tie Handling'],
              rows: [
                ['`ROW_NUMBER()`', '1, 2, 3', 'Distinct monotonic position (needs deterministic tie-breaker)'],
                ['`RANK()`', '1, 1, 3', 'Leaves gap equal to tied count'],
                ['`DENSE_RANK()`', '1, 1, 2', 'No gaps after ties'],
              ],
            },
          ],
          commonMistakes: [
            {
              mistake: 'Filtering window aliases inside `WHERE` (e.g., `WHERE ROW_NUMBER() ... = 1`)',
              whyItFails: '`WHERE` executes before `SELECT` evaluates window expressions.',
              fix: 'Compute the window column inside a `WITH cte AS (...)` and filter in the outer query.',
            },
            {
              mistake: 'Comparing `col = NULL` or `col != NULL`',
              whyItFails: 'SQL evaluates `UNKNOWN` (falsy in `WHERE`) for all `= NULL` / `!= NULL` checks.',
              fix: 'Always write `col IS NULL` / `col IS NOT NULL`.',
            },
          ],
          flashcards: [
            {
              id: 'sql-fc-1',
              topicTag: 'Execution Order',
              front: 'Why can `HAVING COUNT(*) > 2` succeed whereas `WHERE COUNT(*) > 2` errors?',
              back: '`WHERE` runs before `GROUP BY` forms groups; `HAVING` runs immediately after grouping.',
            },
            {
              id: 'sql-fc-2',
              topicTag: 'Joins',
              front: 'How can `WHERE right.col = "X"` silently break a `LEFT JOIN`?',
              back: 'Unmatched left rows have `right.col = NULL`, failing the `WHERE` predicate and turning the join into an `INNER JOIN`.',
            },
            {
              id: 'sql-fc-3',
              topicTag: 'Aggregates',
              front: 'What is the difference between `COUNT(*)` and `COUNT(email)`?',
              back: '`COUNT(*)` counts every row in the group; `COUNT(email)` skips rows where `email IS NULL`.',
            },
            {
              id: 'sql-fc-4',
              topicTag: 'Windowing',
              front: 'For tied totals `100, 100, 80`, what ranks do `RANK()` vs `DENSE_RANK()` emit?',
              back: '`RANK()` emits `1, 1, 3`; `DENSE_RANK()` emits `1, 1, 2`.',
            },
          ],
        },
        {
          id: 'sql-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Relational SQL Design',
          durationMins: 20,
          passScore: 75,
          questions: [
            {
              id: 'sql-fe-1',
              prompt: 'In standard SQL evaluation order, which clause executes FIRST logically?',
              options: ['`SELECT`', '`WHERE`', '`FROM / JOIN`', '`ORDER BY`'],
              correctIndex: 2,
              explanation: 'SQL builds the working source rows via `FROM / JOIN` before filtering or selecting.',
            },
            {
              id: 'sql-fe-2',
              prompt: 'Given rows `(dept=A, sal=100)`, `(dept=A, sal=100)`, `(dept=A, sal=75)`, what `DENSE_RANK() OVER (ORDER BY sal DESC)` values are assigned?',
              options: ['`1, 2, 3`', '`1, 1, 3`', '`1, 1, 2`', '`1, 2, 2`'],
              correctIndex: 2,
              explanation: '`DENSE_RANK` assigns identical ranks for ties without leaving gaps (`1, 1, 2`).',
            },
            {
              id: 'sql-fe-3',
              prompt: 'Where should a filter `e.active = 1` be placed if we want ALL departments returned even when they have zero active employees?',
              options: [
                'Inside the `LEFT JOIN employees e ON e.dept_id = d.id AND e.active = 1` condition',
                'Inside the outer `WHERE e.active = 1` clause',
                'Inside `ORDER BY`',
                'Inside `GROUP BY`',
              ],
              correctIndex: 0,
              explanation: 'Placing right-table predicates in `ON` preserves unmatched left rows as NULLs.',
            },
            {
              id: 'sql-fe-4',
              prompt: 'Why is a composite `WITH ranked AS (...)` CTE needed when filtering the top 3 rows per category?',
              options: [
                'SQLite disables CTEs unless `ORDER BY` appears inside',
                'Window functions evaluate after `WHERE`, so filtering `rn <= 3` must occur in an outer query',
                'SQL lacks integer comparison in `GROUP BY`',
                '`LIMIT 3` automatically groups by category',
              ],
              correctIndex: 1,
              explanation: 'Windowed columns become visible to `WHERE` only after materialization in a CTE/subquery.',
            },
          ],
        },
      ],
    },
  ],
};
