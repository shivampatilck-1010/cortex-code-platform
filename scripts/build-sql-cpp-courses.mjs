import fs from 'node:fs';
import path from 'node:path';
import { balanceCodeFences, cleanMarkdown } from './ingest-courses.mjs';
import { parseSgmlToMarkdown, sanitizeEducationalProse, sliceMarkdownSections, takeUniqueCourseQuestions } from './parsers.mjs';
import { CPP_EXAM_QUESTIONS, SQL_EXAM_QUESTIONS } from './question-banks-cs.mjs';

const OUT_DIR = path.resolve('public/courses');
const TMP_DIR = path.resolve('.tmp-curricula');
fs.mkdirSync(OUT_DIR, { recursive: true });

function selectByIndices(bank, indices) {
  return [{ questions: indices.map((i) => bank[i]).filter(Boolean) }];
}

function remainingByIndices(bank, usedSets) {
  const used = new Set(usedSets.flat());
  return [{ questions: bank.filter((_, idx) => !used.has(idx)) }];
}

function readPostgresSgml(filename) {
  const full = path.join(TMP_DIR, 'postgres-docs', 'doc', 'src', 'sgml', filename);
  if (!fs.existsSync(full)) return '';
  return balanceCodeFences(sanitizeEducationalProse(parseSgmlToMarkdown(fs.readFileSync(full, 'utf8'))));
}

function readModernCppFeature(filename) {
  const full = path.join(TMP_DIR, 'modern-cpp-features', filename);
  if (!fs.existsSync(full)) return '';
  return balanceCodeFences(
    sanitizeEducationalProse(
      cleanMarkdown(fs.readFileSync(full, 'utf8'), 'https://github.com/AnthonyCalandra/modern-cpp-features.git', '', 'master')
    )
  );
}

// =========================================================================
// SQL UNIVERSITY DEEP NOTES
// =========================================================================

const SQL_M0_MD = `
## 1. Intuition: Why Relational Tables & Constraints Exist

Before PostgreSQL or SQLite returns any query row, persistent data lives inside typed **Relations (Tables)** composed of fixed-type **columns** (\`BIGINT\`, \`INTEGER\`, \`TEXT\`, \`NUMERIC\`, \`TIMESTAMPTZ\`) and unordered **tuples (rows)**. Rather than validating integrity inconsistently across web backends, batch jobs, and CLI scripts, relational engines enforce data invariants atomically inside the storage engine at commit time:
- **\`PRIMARY KEY\`**: Enforces strictly unique, non-null row identity and provisions a backing B-Tree index automatically.
- **\`FOREIGN KEY\`**: Enforces **referential integrity**, guaranteeing child rows (\`orders.user_id\`) reference existing parent rows (\`users.id\`). Choose deletion actions consciously: \`ON DELETE RESTRICT\` blocks removing referenced parents (safest default for financial records), \`ON DELETE CASCADE\` prunes dependent children cleanly, and \`ON DELETE SET NULL\` preserves historical audit rows while clearing dangling pointers.
- **\`CHECK (...)\`**: Evaluates deterministic domain predicates per row (\`rating BETWEEN 0 AND 5\`, \`end_at >= start_at\`, \`qty >= 0\`).
- **\`UNIQUE\` & \`NOT NULL\`**: Block duplicate business keys (user emails, tenant slugs) and disallow silent missing mandatory fields.
- **Exact Money Types (\`NUMERIC\` / integer cents vs \`FLOAT8\`)**: Never store currency in IEEE-754 binary floating-point (\`REAL\` / \`DOUBLE PRECISION\`) because decimal fractions like \`0.1\` accumulate rounding errors (\`0.1 + 0.2 = 0.30000000000000004\`)! Store ledger amounts in exact fixed-point \`NUMERIC(12, 2)\` or integer minor units (\`BIGINT cents\`).

## 2. Database Normalization Theory: 1NF, 2NF, 3NF & BCNF

Unnormalized schemas duplicate facts across rows, producing three structural defects: **Insertion Anomalies** (cannot record a new department until an employee joins), **Update Anomalies** (updating a department manager forces modifying 500 employee rows consistently), and **Deletion Anomalies** (deleting the last employee erases the department metadata). Normalization eliminates redundancy step by step:

| Normal Form | Formal Condition | Example Violation | Normalized Decomposition |
| :--- | :--- | :--- | :--- |
| **1NF** | Every attribute stores one atomic scalar value (no CSV lists or nested repeating columns \`tag1, tag2\`) | \`books(id, title, tags="sql,db")\` | Separate \`book_tags(book_id, tag)\` M:N junction table |
| **2NF** | In 1NF + **zero partial dependencies** on any strict subset of a composite key | \`enroll(sid, cid, student_name)\` where PK is \`(sid, cid)\` | Move \`student_name\` into \`students(sid, student_name)\` |
| **3NF** | In 2NF + **zero transitive dependencies** between non-key columns (\`A -> B -> C\`) | \`emp(id, dept_id, dept_budget)\` where \`dept_budget\` depends on \`dept_id\` | Split \`departments(dept_id, dept_budget)\` linked by FK |
| **BCNF** | For every non-trivial functional dependency \`X -> Y\`, determinant \`X\` MUST be a **superkey** | Overlapping composite candidate keys creating dependency leaks | Isolate \`(X, Y)\` into its own table with \`X\` as PK |

### Step-by-Step Case Study: Fixing a Broken Order Table
Imagine an initial order log \`raw_orders(order_id, customer_email, customer_tier, product_skus, dept_name)\`:
1. Splitting multi-valued \`product_skus = "A1,B2"\` into rows inside \`order_items(order_id, sku, qty, unit_price_cents)\` achieves **1NF**.
2. Extracting \`customers(customer_id, email, tier)\` removes \`customer_email -> customer_tier\` transitive dependency (achieving **3NF**) and removes partial dependencies off composite line-item keys (achieving **2NF**).
3. Storing \`unit_price_cents\` on \`order_items\` rather than joining \`products.current_price\` intentionally denormalizes the snapshot at checkout time so future catalog price changes never rewrite historical invoices!

## 3. Three-Valued Logic (3VL) & \`NULL\` Semantics

\`NULL\` means *"unknown or absent"*, NEVER zero or empty string! Any comparison \`=\`, \`!=\`, \`<\`, \`>\` involving \`NULL\` evaluates to **\`UNKNOWN\`**. SQL truth tables follow **Three-Valued Logic**:
- \`TRUE AND UNKNOWN = UNKNOWN\`, \`FALSE AND UNKNOWN = FALSE\`, \`UNKNOWN OR TRUE = TRUE\`, \`NOT UNKNOWN = UNKNOWN\`.
- Because \`WHERE\` keeps ONLY rows evaluating strictly to **\`TRUE\`**, \`WHERE category != 'Swag'\` **silently DROPS rows where \`category IS NULL\`!**
- Use \`IS NULL\`, \`IS NOT NULL\`, or ANSI standard \`IS DISTINCT FROM\` (null-safe inequality!) instead of \`=\` or \`!=\`.
- Use \`COALESCE(expr, fallback)\` for deterministic display values and \`NULLIF(denom, 0)\` to convert zero denominators to \`NULL\` cleanly (\`num / NULLIF(denom, 0)\`), avoiding division-by-zero query failures.

\`\`\`sql
DROP TABLE IF EXISTS books;
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  genre TEXT,
  rating NUMERIC CHECK (rating >= 0 AND rating <= 5)
);
INSERT INTO books VALUES
  (1, 'Database Internals', 'Systems', 4.9),
  (2, 'Designing Data Systems', NULL, 5.0),
  (3, 'Swag Promo Booklet', 'Swag', 3.5);

-- Safe null handling: COALESCE supplies fallback, IS NOT 'Swag' / (genre IS NULL OR genre != 'Swag') preserves NULL rows!
SELECT
  title,
  COALESCE(genre, 'General') AS effective_genre,
  rating
FROM books
WHERE (genre IS NULL OR genre != 'Swag') AND rating >= 4.7
ORDER BY rating DESC, title ASC;
\`\`\`

## 4. Common Schema & Query Pitfalls
1. **Using \`NULL\` inside \`NOT IN (subquery)\`**: If a subquery returns even ONE \`NULL\`, \`x NOT IN (1, 2, NULL)\` expands to \`x != 1 AND x != 2 AND x != NULL\`, evaluating \`UNKNOWN\` and returning **zero rows**! Always use \`NOT EXISTS\` or \`LEFT JOIN ... IS NULL\`.
2. **Primary Keys Without Deterministic Tie-Breakers**: Always finish \`ORDER BY\` with a unique column (\`ORDER BY rating DESC, title ASC\`) so pagination never scrambles tied items.
`;

const SQL_M1_MD = `
## 1. Intuition: Relational Algebra, Joins & Anti-Joins

Relational operators form the mathematical foundation of SQL queries: **Selection** (\`sigma\`, \`WHERE\`), **Projection** (\`pi\`, \`SELECT\`), and **Joins** (\`bowtie\`, \`JOIN ... ON\`):
- **\`INNER JOIN\`**: Emits tuple pairs ONLY when keys satisfy the join predicate across both tables.
- **\`LEFT OUTER JOIN\`**: Preserves **every** left-table row cleanly, padding unmatched right-table columns with \`NULL\`.
- **\`FULL OUTER JOIN\`**: Preserves unmatched rows from BOTH sides (vital in reconciliation audits comparing billing ledgers vs payment logs).
- **\`CROSS JOIN\`**: Produces the \`|A| x |B|\` Cartesian product (useful for generating date-by-region reporting grids cleanly).
- **Self-Join**: Joins a table against itself using distinct aliases (\`employees e LEFT JOIN employees mgr ON e.manager_id = mgr.id\`) to inspect organizational trees.

### Classic Exam Trap: Breaking a \`LEFT JOIN\` Inside \`WHERE\`
Writing \`FROM departments d LEFT JOIN employees e ON e.dept_id = d.id WHERE e.active = 1\` silently destroys zero-employee departments because unmatched rows carry \`e.active IS NULL\`, and \`NULL = 1\` evaluates to \`UNKNOWN\`! Move right-table match filters inside the **\`ON\`** clause (\`LEFT JOIN employees e ON e.dept_id = d.id AND e.active = 1\`) whenever preserving empty parent groups is required. Similarly, implement safe **anti-joins** (finding parent rows with ZERO children) using \`WHERE child.pk IS NULL\` or \`WHERE NOT EXISTS (...)\` rather than \`NOT IN\`.

## 2. Logical Query Evaluation Order vs Written Syntax Order

Although we type \`SELECT\` first, the SQL planner evaluates clauses in strict logical dependency order — explaining why aliases created in \`SELECT\` CANNOT be referenced inside \`WHERE\` or \`HAVING\`!

| Stage | Clause | Operates On | Aggregates Allowed? | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| 1 | \`FROM / JOIN\` | Base tables | No | Build working cartesian/joined tuple stream |
| 2 | \`WHERE\` | Individual tuples | **No** | Prune base rows early before grouping |
| 3 | \`GROUP BY\` | Surviving tuples | Defines buckets | Partition tuples into distinct aggregate groups |
| 4 | \`HAVING\` | Grouped buckets | **Yes** | Prune summary groups post-aggregation |
| 5 | \`SELECT / OVER()\` | Expressions & Window frames | Yes | Project aliases & evaluate partition windows |
| 6 | \`ORDER BY / LIMIT\` | Final output rows | Yes (can see aliases!) | Deterministic tie-broken sort & pagination |

### \`COUNT(*)\` vs \`COUNT(col)\` vs Conditional Aggregation
- **\`COUNT(*)\`**: Counts every tuple in the group regardless of nulls (\`0\` on empty \`LEFT JOIN\`? Careful: use **\`COUNT(e.id)\`**, NEVER \`COUNT(*)\` after \`LEFT JOIN\`, or an empty department reports headcount \`1\` from the null-padded row!!).
- **\`COUNT(col)\`** / **\`AVG(col)\`**: Ignores rows where \`col IS NULL\`. Compute true team average across zero-activity days via \`AVG(COALESCE(score, 0))\`.
- **Single-Pass Pivoting**: Use \`SUM(CASE WHEN status = 'approved' THEN amount ELSE 0 END)\` (or PostgreSQL \`FILTER (WHERE ...)\`) to summarize multiple conditional buckets in one table scan.

## 3. Analytic Window Functions, Ranking Ties & Window Frames

Unlike \`GROUP BY\`, window functions (\`OVER (...)\`) collapse **ZERO** rows — computing running totals, moving averages, period-over-period comparisons (\`LAG\` / \`LEAD\`), and ranks directly alongside row attributes:

| Ranking Function | Output on Tied \`[260k, 260k, 95k]\` | Behavior |
| :--- | :--- | :--- |
| \`ROW_NUMBER()\` | \`1, 2, 3\` | Arbitrary unique sequence on ties (add secondary sort key!) |
| \`RANK()\` | \`1, 1, 3\` | Olympic ties: equal keys share rank and skip next numbers |
| \`DENSE_RANK()\` | \`1, 1, 2\` | Consecutive ranks with zero gaps on ties |

Pay close attention to the default frame whenever \`ORDER BY\` appears inside \`OVER (PARTITION BY ... ORDER BY dt)\`: SQL defaults to \`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW\`, making \`SUM(x) OVER (ORDER BY dt)\` include **all peer tied dates** up to the current row! Specify explicit \`ROWS BETWEEN 2 PRECEDING AND CURRENT ROW\` for fixed 3-row rolling windows!

\`\`\`sql
DROP TABLE IF EXISTS emp_demo;
DROP TABLE IF EXISTS dept_demo;

CREATE TABLE dept_demo (id INTEGER PRIMARY KEY, dept_name TEXT NOT NULL);
CREATE TABLE emp_demo (id INTEGER PRIMARY KEY, name TEXT NOT NULL, dept_id INTEGER NOT NULL, salary INTEGER NOT NULL);

INSERT INTO dept_demo (id, dept_name) VALUES (1, 'Engineering'), (2, 'Product'), (3, 'Research');
INSERT INTO emp_demo (id, name, dept_id, salary) VALUES (1, 'Ada', 1, 150000), (2, 'Linus', 1, 135000), (3, 'Grace', 2, 125000);

SELECT
  d.dept_name,
  COUNT(e.id) AS headcount,
  COALESCE(SUM(e.salary), 0) AS total_salary,
  RANK() OVER (ORDER BY COALESCE(SUM(e.salary), 0) DESC) AS payroll_rank
FROM dept_demo d
LEFT JOIN emp_demo e ON e.dept_id = d.id
GROUP BY d.id, d.dept_name
ORDER BY payroll_rank ASC, d.dept_name ASC;
\`\`\`
`;

const SQL_M2_MD = `
## 1. Common Table Expressions (\`WITH\`), Top-N Per Group & Recursive Trees

Because \`WHERE\` evaluates BEFORE window functions in \`SELECT\`, writing \`WHERE ROW_NUMBER() OVER (...) <= 3\` fails with a syntax/planning error! Wrapping the window computation inside a **Common Table Expression (CTE)** (\`WITH ranked AS (...)\`) materializes a clean named virtual relation whose computed columns become directly filterable in the outer query:
\`\`\`sql
WITH ranked_reps AS (
  SELECT region, rep, amount,
    ROW_NUMBER() OVER (PARTITION BY region ORDER BY amount DESC, rep ASC) AS rn
  FROM sales
)
SELECT region, rep, amount FROM ranked_reps WHERE rn = 1 ORDER BY region ASC;
\`\`\`

### Recursive CTEs (\`WITH RECURSIVE\`) for Graphs & Hierarchies
Standard joins only inspect fixed depth (e.g., manager -> direct report). **\`WITH RECURSIVE\`** iterates until an empty step terminates, solving variable-depth org charts, bill-of-materials, and DAG reachability cleanly in SQL:
1. **Anchor Member**: Non-recursive base \`SELECT\` seeding root rows (\`depth = 0\`).
2. **\`UNION ALL\`**: Combines anchor with recursive step (use \`UNION\` instead of \`UNION ALL\` only when deduplicating cyclic graph traversal!).
3. **Recursive Member**: Joins the CTE's own name back to child rows while adding a cycle-safe depth cap (\`WHERE depth < 20\`).

## 2. Subquery Mechanics & Set Algebra (\`UNION\`, \`INTERSECT\`, \`EXCEPT\`)

| Construct | Short-Circuit / Semantics | Null / Duplicate Handling | When to Prefer |
| :--- | :--- | :--- | :--- |
| **Correlated \`EXISTS\`** | Stops scanning inner index at first matching tuple (**semi-join**) | Completely immune to nulls | Testing presence/absence across huge child tables |
| **\`NOT IN (subquery)\`** | Tests all elements unless null breaks logic | **Returns empty if ANY NULL appears!** | Never use on nullable columns — use \`NOT EXISTS\`! |
| **\`UNION ALL\`** | Appends result sets directly in O(N) | Keeps all duplicates | Fast stream merging when inputs are disjoint |
| **\`UNION\`** | Merges + hashes/sorts to deduplicate | Eliminates duplicate tuples | Deduplicating overlapping tables (pays sort/hash cost) |
| **\`INTERSECT\` / \`EXCEPT\`** | Set intersection / asymmetric difference | Deduplicates by default (add \`ALL\` for multiset) | Finding regressions or reconciling snapshot diffs |

## 3. B-Tree Index Internals, Selectivity & SARGable Predicates

Understanding PostgreSQL / SQLite B-Tree indexes explains why two semantically identical queries can differ by **1000x latency**:
1. **Leftmost Prefix Rule & Key Column Ordering**: A composite B-Tree on \`(tenant_id, status, created_at)\` speeds queries filtering \`(tenant_id)\`, \`(tenant_id, status)\`, or \`(tenant_id, status, created_at)\`, yet CANNOT efficiently seek strictly on \`(created_at)\` alone! Place **high-selectivity equality (\`=\`) columns FIRST**, and **range (\`>\`, \`<\`, \`BETWEEN\`) columns LAST**! Why? Once a range inequality branches across many values on column 1, remaining columns in that index slice are no longer globally contiguous!
2. **SARGable (Search ARGument-able) Expressions**: Wrapping an indexed column inside a non-monotonic function — \`WHERE strftime('%Y', created_at) = '2026'\` or \`WHERE price * 1.1 > 100\` — blinds the optimizer, forcing a full \`Seq Scan\`! Rewrite predicates cleanly on bare columns: \`WHERE created_at >= '2026-01-01' AND created_at < '2027-01-01'\` or \`WHERE price > 100 / 1.1\`.
3. **Covering Indexes (\`INCLUDE\`) & \`Index Only Scan\`**: When every selected column lives inside the index payload plus the key, PostgreSQL avoids random heap-page fetches completely (provided the visibility map marks pages all-visible!).
4. **Partial Indexes**: Indexing ONLY active hot rows (\`CREATE INDEX idx_open_jobs ON jobs(run_at) WHERE status = 'queued';\`) shrinks B-Tree RAM footprint dramatically while keeping archived rows zero-overhead!

\`\`\`sql
DROP TABLE IF EXISTS sales;
CREATE TABLE sales (region TEXT NOT NULL, rep TEXT NOT NULL, amount INTEGER NOT NULL);
INSERT INTO sales VALUES ('West','Ada',900),('West','Max',750),('East','Eva',820),('East','Leo',820);

WITH ranked_reps AS (
  SELECT region, rep, amount,
    ROW_NUMBER() OVER (PARTITION BY region ORDER BY amount DESC, rep ASC) AS rn,
    SUM(amount) OVER (PARTITION BY region) AS region_total
  FROM sales
)
SELECT region, rep, amount, region_total FROM ranked_reps WHERE rn = 1 ORDER BY region ASC;
\`\`\`

## 4. Query Plan Diagnosis: \`EXPLAIN ANALYZE\` & Hash vs Nested Loop Joins
1. **\`Seq Scan\` vs \`Index Scan\` vs \`Index Only Scan\`**: Choosing an index is NOT always faster! If a predicate matches more than ~15–25% of table rows, sequential block reads outperform random heap page hopping across B-Tree leaves.
2. **Physical Join Strategies**: Databases pick **Nested Loop Join** when the outer relation is tiny and inner key is indexed, **Hash Join** for unindexed large equijoins fitting \`work_mem\`, and **Merge Join** when both streams arrive pre-sorted cleanly!
3. **Avoid Correlated Scalar Subqueries Inside \`SELECT\`**: A correlated subquery in the projection list re-executes once per outer row (\`N+1\` query explosion inside SQL!); rewrite it as a single \`LEFT JOIN\` against an aggregated CTE cleanly.
`;

const SQL_M6_ACID_MD = `
## 1. ACID Properties, Write-Ahead Logging (WAL) & Crash Recovery

Transactions bundle multiple reads and mutations into an indivisible state transition:
- **Atomicity**: Either every statement inside \`BEGIN ... COMMIT\` commits permanently or zero effects survive on \`ROLLBACK\` or power loss. Storage engines guarantee this via **Write-Ahead Logging (WAL)**: every page mutation is appended sequentially to durable WAL segments *before* dirty buffer pages reach heap files. On crash restart, REDO replays committed WAL records and UNDO rolls back incomplete transactions.
- **Consistency**: Database structural constraints (\`PRIMARY KEY\`, \`FOREIGN KEY\`, \`UNIQUE\`, \`CHECK\`) hold valid before a transaction starts and immediately upon commit.
- **Isolation**: Governs which uncommitted or concurrently committed changes become visible to parallel sessions.
- **Durability**: Once \`COMMIT\` acknowledges success, committed WAL bytes have flushed safely to non-volatile disk (\`fsync\`).

## 2. Concurrency Anomalies & SQL Isolation Levels

| Anomaly | What Goes Wrong Without Isolation | Read Committed (PG Default) | Repeatable Read (Snapshot) | Serializable (SSI) |
| :--- | :--- | :--- | :--- | :--- |
| **Dirty Read** | Reading bytes written by an uncommitted txn that later rolls back | **Prevented** | **Prevented** | **Prevented** |
| **Non-Repeatable Read** | Querying same row ID twice inside one txn returns two values | Allowed | **Prevented** | **Prevented** |
| **Phantom Read** | Re-running same range predicate reveals newly inserted matching rows | Allowed | **Prevented** (PG MVCC!) | **Prevented** |
| **Write Skew** | Two txns read overlapping invariant & update *disjoint* rows breaking invariant | Allowed | **Allowed** | **Prevented!** |

### Understanding Write Skew (Why Snapshot Isolation Still Fails!)
Suppose a hospital requires at least **1** on-call doctor per shift, and currently both Alice and Bob are on call. Alice checks \`COUNT(on_call) = 2\`, removes *herself*; simultaneously Bob's snapshot ALSO reads \`COUNT = 2\`, so Bob removes *himself*! Because they modified **disjoint** rows (\`Alice\` vs \`Bob\`), row-level write conflict checks pass under \`REPEATABLE READ\`, leaving **0** doctors on call! PostgreSQL \`SERIALIZABLE\` (Serializable Snapshot Isolation / SSI) tracks predicate \`SIRead\` locks across read ranges and aborts one transaction with \`SQLSTATE 40001 (serialization_failure)\` — requiring application retry loops!

## 3. PostgreSQL MVCC Tuple Versioning (\`xmin\`, \`xmax\` & \`VACUUM\`)

Under **Multi-Version Concurrency Control (MVCC)**, \`UPDATE\` never overwrites heap tuples in place! Instead, PostgreSQL appends a **new tuple version** tagged with creating transaction ID \`xmin\`, while marking the prior version's \`xmax\`:
- **Readers NEVER block writers, and writers NEVER block readers**: Each snapshot strictly inspects tuples whose \`xmin <= snapshot_xid\` committed and \`xmax\` is either unset or invisible to its snapshot.
- **Why \`VACUUM\` / Autovacuum Exists**: Old dead tuples accumulate space bloat across frequent updates and retain old transaction IDs (\`XID\`). Routine autovacuum reclaims dead line pointers inside free-space maps and advances \`frozenxid\` before 32-bit XID wraparound halts writes!

## 4. Eliminating Lost Updates, Queues & Deadlocks in Practice

1. **Atomic Conditional Update (Prevent Lost Updates)**: Never \`SELECT balance\` in Python, compute \`balance - 50\`, and \`UPDATE SET balance = ...\` — concurrent workers overwrite each other! Execute single-statement \`UPDATE accounts SET balance = balance - $1 WHERE id = $2 AND balance >= $1 RETURNING balance;\` or optimistic CAS versioning (\`WHERE id = $id AND version = $expected\`).
2. **High-Throughput Worker Queues (\`SKIP LOCKED\`)**: Workers polling a \`jobs\` table with \`SELECT id FROM jobs WHERE status = 'ready' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED;\` grab distinct unlocked tasks cleanly without blocking behind peers!
3. **Canonical Lock Ordering (Preventing Deadlocks)**: Deadlocks require a circular wait graph (\`T1 holds A waits B\`, \`T2 holds B waits A\`). Always acquire row locks in ascending ID order (\`min(src_id, dst_id)\` BEFORE \`max(src_id, dst_id)\`), structurally forbidding cycles!
4. **Short Transaction Boundaries**: Never call slow third-party HTTP APIs or LLM endpoints *inside* an open \`BEGIN ... COMMIT\` database transaction; holding row locks or MVCC snapshots across seconds stalls concurrent writers AND prevents \`VACUUM\` from reclaiming dead tuples cleanly across the entire cluster!
`;

// =========================================================================
// C++ UNIVERSITY SYSTEMS DEEP NOTES (UNIVERSITY-GRADE >= 700w EACH)
// =========================================================================

const CPP_M0_MD = `
## 1. Memory Regions, Stack Lifetimes & Borrowing Parameters

C++ exposes physical memory layout deterministically with zero background Garbage Collector stalls. Every object lives in one of three primary storage durations:
- **Automatic (Stack) Storage**: Local variables advance the stack pointer by constant frame offset; destructors fire deterministically in **reverse declaration order (LIFO)** upon exiting enclosing braces \`}\`, even across exceptions. Returning \`const T&\` or \`std::string_view\` pointing into a local stack array creates a **dangling reference (Use-After-Free Undefined Behavior)**!
- **Dynamic (Heap / Free Store) Storage**: Variable-sized runtime allocations (\`std::vector\`, \`std::string\`, \`std::make_unique<T>\`) live on heap pages yet should ALWAYS remain governed by stack-owned RAII handles rather than naked pointers.
- **Static Storage**: Globals and \`static\` locals persist across program lifetime (function-local \`static\` initialization is thread-safe since C++11!).

| Parameter Type | Copy Overhead | Ownership Semantics | Canonical Usage |
| :--- | :--- | :--- | :--- |
| \`int\`, \`double\`, \`std::string_view\`, \`std::span<const int>\` | Register / 16-byte view | Non-owning slice | Primitives & read-only borrowed views (pass by value!) |
| \`const std::vector<T>&\` | Zero heap allocation | Borrowed immutable | Large containers read without mutation |
| \`std::vector<T>&\` | Zero heap allocation | Borrowed mutable out/in-out | Mutating caller-owned containers in place |
| \`std::unique_ptr<T>\` | Pointer transfer only | Exclusive ownership sink | Caller relinquishes ownership explicitly via \`std::move\` |

### Dangling \`std::string_view\` Hazard
\`std::string_view\` carries only \`(const char* ptr, size_t len)\` — it owns NO characters! Initializing \`std::string_view sv = make_temp_string();\` binds \`sv\` to a temporary \`std::string\` destroyed right at the semicolon! Never return or persist a \`string_view\` beyond its underlying backing buffer's lifetime.

## 2. Undefined Behavior, Signed Overflow, \`size_t\` Underflow & Struct Padding

In C and C++, **Undefined Behavior (UB)** is NOT merely "an unspecified integer result" — compilers legally assume UB never happens and delete null checks, bounds checks, or entire loop termination paths based on that assumption! Watch the top four systems bugs:
1. **Signed Integer Overflow Is UB**: Summing large arrays inside 32-bit \`int\` overflows past \`INT_MAX (~2.14e9)\` into UB; always widen sums/products to \`int64_t\` / \`long long\` (\`std::accumulate(v.begin(), v.end(), 0LL)\` — note \`0LL\`, because passing \`0\` deduces 32-bit \`int\` accumulator!).
2. **Unsigned \`size_t\` Wraparound**: Writing \`for (size_t i = 0; i < vec.size() - 1; ++i)\` wraps \`0ULL - 1ULL\` to \`SIZE_MAX (~1.8e19)\` whenever \`vec\` is empty! Guard \`if (vec.size() < 2)\`, write \`i + 1 < vec.size()\`, or use C++20 signed \`std::ssize(vec)\`.
3. **Zero-Seeding Maximums**: Initializing \`long long best = 0;\` fails all-negative arrays like \`[-10, -5, -1]\`; guard non-empty inputs and seed \`long long best = nums[0];\`.
4. **Uninitialized Primitives & Struct Alignment Padding**: Local \`int x;\` holds stack garbage until initialized (\`int x{};\` value-initializes to \`0\`). Similarly, ordering struct fields carelessly (\`char, double, char\`) forces alignment padding inflating size to **24 bytes** instead of **16 bytes** (\`double, char, char\`) — packing structs largest-to-smallest improves CPU cache density automatically!

\`\`\`cpp
#include <algorithm>
#include <cstdint>
#include <iostream>
#include <span>
#include <vector>

std::vector<int64_t> running_prefix_max(std::span<const int64_t> xs) {
    if (xs.empty()) return {};
    std::vector<int64_t> out;
    out.reserve(xs.size());
    int64_t best = xs[0];
    for (int64_t v : xs) {
        best = std::max(best, v);
        out.push_back(best);
    }
    return out;
}

int main() {
    std::vector<int64_t> negs{-9000000000LL, -4000000000LL, -7500000000LL};
    for (auto v : running_prefix_max(negs)) {
        std::cout << v << " ";  // -9000000000 -4000000000 -4000000000
    }
    std::cout << "\\n";
    return 0;
}
\`\`\`

## 3. Strict Compile Flags, Sanitizers & Undefined Behavior Defense
- **Compile Defensively**: Enable \`-Wall -Wextra -Wpedantic -Wconversion -Werror\` on every systems build so narrowing \`double -> int\` and signed/unsigned mismatches fail compilation immediately rather than corrupting indices silently at 3 AM!
- **Sanitizers in Testing**: Link Debug tests with \`-fsanitize=address,undefined\` (ASan + UBSan) to trap out-of-bounds buffer reads, stack-use-after-return, signed overflow, and unaligned dereferences deterministically on the exact faulting instruction!
`;

const CPP_M1_MD = `
## 1. RAII Invariants, Stack Unwinding & Deterministic Teardown

Manual \`new\` / \`delete\`, \`fopen\` / \`fclose\`, and \`mtx.lock()\` / \`mtx.unlock()\` pairs fail reliably in real software whenever an early \`return\`, loop \`break\`, or thrown exception bypasses tail cleanup lines. **RAII (Resource Acquisition Is Initialization)** ties resource lifetime directly to an object's scope: constructors acquire valid invariants (or throw cleanly), and destructors \`~T()\` release resources deterministically when leaving scope in reverse construction order. Even if an exception unwinds 12 call frames, every constructed RAII guard along the stack executes its destructor cleanly!

## 2. Smart Pointer Ownership Taxonomy & Breaking Reference Cycles

Never write bare owning \`new\` or \`delete\` in modern C++ application code:

| Smart Pointer | Copyable? | Overhead | Ownership Model | Essential Rule |
| :--- | :--- | :--- | :--- | :--- |
| \`std::unique_ptr<T>\` | No (\`std::move\` only) | **0 bytes** over raw pointer | Exclusive single owner | Default smart pointer everywhere; allocate via \`std::make_unique<T>()\` |
| \`std::shared_ptr<T>\` | Yes (atomic refcount) | Control block + 2 pointers | Shared multi-owner lifetime | Use strictly when lifetime truly spans independent asynchronous owners |
| \`std::weak_ptr<T>\` | Yes (non-owning observer) | Same control block | Breaks reference cycles safely | Upgrade safely via atomic \`if (auto sp = wp.lock())\` — never store cyclic \`shared_ptr\`! |

### Why \`std::make_unique\` Prevents Exception Leaks & How \`weak_ptr\` Stops Cycles
- **\`make_unique\` Safety**: Prior to C++17, \`fn(std::unique_ptr<A>(new A), may_throw())\` could evaluate \`new A\`, then \`may_throw()\`, leaking \`A\` before \`unique_ptr\` constructed! Always prefer \`std::make_unique<T>(args...)\` and \`std::make_shared<T>(args...)\` (which also packs the object and control block into ONE single heap allocation!).
- **Cyclic Memory Leaks with \`shared_ptr\`**: If Parent holds \`shared_ptr<Child>\` and Child holds \`shared_ptr<Parent>\`, neither reference count ever reaches \`0\` when external callers drop them — leaking memory permanently! Make back-pointers **\`std::weak_ptr<Parent>\`**; weak pointers increment only the *weak count*, letting the object destroy immediately when the last strong \`shared_ptr\` dies, while \`.lock()\` safely returns \`nullptr\` instead of dangling!
- **Wrapping C Handles**: Raw \`FILE*\` or socket FDs integrate smoothly into \`std::unique_ptr<FILE, decltype(&fclose)>(fopen(...), &fclose)\`.

## 3. Rule of Zero, Rule of Five & \`noexcept\` Move Semantics

Follow **Rule of Zero** whenever classes compose RAII members (\`std::string\`, \`std::vector\`, \`std::unique_ptr\`): write ZERO custom destructors, copy constructors, or move operators and let the compiler synthesize optimal defaults! Whenever a class manually manages a raw handle (so you implement a custom destructor), apply **Rule of Five** — explicitly declare/define all 5 special members (\`~T()\`, copy ctor, copy assign, move ctor, move assign) AND mark move operations **\`noexcept\`**! Why does \`noexcept\` matter critically? When \`std::vector\` doubles capacity, strong exception safety forces it to **COPY** every element slowly instead of moving them UNLESS the move constructor guarantees \`noexcept\`!

\`\`\`cpp
#include <iostream>
#include <memory>
#include <string>

struct Resource {
    std::string label;
    explicit Resource(std::string l) : label(std::move(l)) { std::cout << "acquire:" << label << "\\n"; }
    ~Resource() { std::cout << "release:" << label << "\\n"; }
};

int main() {
    auto owner = std::make_unique<Resource>("db-conn");
    auto next_owner = std::move(owner);
    std::cout << "owner_null:" << (owner == nullptr ? "true" : "false") << "\\n";
    next_owner.reset();
    std::cout << "clean_exit\\n";
    return 0;
}
\`\`\`

## 4. Moved-From Guarantees, Copy-and-Swap & Custom Deleters
1. **Moved-From Object Invariant**: After \`auto b = std::move(a);\`, standard library types leave \`a\` in a *"valid but unspecified state"* — safe to destroy or reassign (\`a.clear()\` or \`a = new_val\`), NEVER assume it holds old elements or is necessarily zeroed unless documented (\`std::unique_ptr\` is explicitly guaranteed \`nullptr\` after move!).
2. **Preventing Object Slicing**: Passing derived instances **by value** to a base parameter \`void log(Base b)\` truncates derived fields and vtable bindings! Always pass polymorphic bases by reference or pointer (\`const Base&\` / \`std::unique_ptr<Base>\`) and mark polymorphic base destructors \`virtual ~Base() = default;\`!
`;

const CPP_M2_MD = `
## 1. Cache Locality, Container Taxonomy & Iterator Invalidation

Algorithmic Big-O ignores CPU **L1/L2 cache line latency**: touching RAM costs ~100ns (~300 CPU cycles) while an L1 cache hit costs ~1ns! Because \`std::vector<T>\` packs elements contiguously in memory, hardware prefetchers stream sequential reads orders of magnitude faster than pointer-chasing node structures like \`std::list\` or \`std::map\`!

| Container | Memory Layout | Random / Lookup | Iterator Invalidation Danger | Default Rule |
| :--- | :--- | :--- | :--- | :--- |
| \`std::vector<T>\` | Single contiguous heap array | O(1) index | **ALL** iterators/pointers/refs invalidate on reallocation (\`push_back\` beyond \`capacity\`)! | Default sequence container; call \`.reserve(n)\` upfront! |
| \`std::deque<T>\` | Segmented contiguous chunks | O(1) ends + index | Growth invalidates **iterators**, yet keeps element **references/pointers valid** | Queue/sliding ends without vector front shifts |
| \`std::unordered_map\` | Open/bucket hash table | O(1) avg / O(n) worst | Rehash invalidates **iterators**, preserves references | Fast hash lookups; inspect via \`.find()\` / \`.contains()\` |
| \`std::map\` / \`std::set\` | Red-Black balanced BST | O(log n) guaranteed | **Zero invalidation** on inserts/other deletes! | Needed ONLY when sorted range iteration or pointer stability matters |

### Two Classic Container Bugs That Crash Production C++
1. **Dangling References Across \`vector::push_back\`**: Writing \`const auto& first = vec[0]; vec.push_back(x); use(first);\` triggers **Use-After-Free UB** if \`vec\` reallocates its internal heap buffer during \`push_back\`! Similarly, erasing inside \`for (auto it = v.begin(); it != v.end(); ++it)\` corrupts \`it\` unless assigning \`it = v.erase(it);\` or using C++20 \`std::erase_if(v, pred)\`!
2. **Accidental Mutation With \`map[missing_key]\`**: Calling \`if (counts[key] == 0)\` **inserts** a brand-new zero-value entry into \`std::map\` / \`std::unordered_map\`, mutating state and breaking \`const\` methods! Always probe read-only lookups with \`if (auto it = counts.find(key); it != counts.end())\` or C++20 \`counts.contains(key)\`.

## 2. \`<algorithm>\`, Strict Weak Ordering & Vocabulary Types

Prefer standard algorithms (\`std::sort\`, \`std::lower_bound\`, \`std::upper_bound\`, \`std::partition\`, \`std::ranges::sort\`) over hand-rolled nested loops:
- **Strict Weak Ordering Invariant**: Any comparator passed to \`std::sort\` or \`std::map\` **MUST be irreflexive** (\`comp(x, x) == false\`), asymmetric, and transitive! Writing \`return a <= b;\` breaks irreflexivity — causing \`std::sort\`'s IntroSort partition pointer to walk straight out-of-bounds past array end into heap corruption! Always use strict \`<\` or \`>\`.
- **Binary Search Helpers**: On sorted sequences, \`std::lower_bound(first, last, val)\` returns the first element **\`>= val\`** while \`std::upper_bound(first, last, val)\` returns the first element **\`> val\`** — so \`upper_bound - lower_bound\` counts exact occurrences of \`val\` or any closed interval \`[lo, hi]\` in **O(log n)**!
- **Modern Vocabulary Types (C++17/20)**: Replace magic \`-1\` sentinels with \`std::optional<T>\`, avoid \`void*\` unions with type-safe \`std::variant<Ts...>\`, pass contiguous slices generically via \`std::span<const T>\`, and unpack tuples cleanly with structured bindings \`for (const auto& [key, val] : counts)\`!

\`\`\`cpp
#include <algorithm>
#include <iostream>
#include <span>
#include <vector>

int count_closed_range(std::span<const int> sorted_xs, int lo, int hi) {
    auto it_lo = std::lower_bound(sorted_xs.begin(), sorted_xs.end(), lo);
    auto it_hi = std::upper_bound(sorted_xs.begin(), sorted_xs.end(), hi);
    return static_cast<int>(it_hi - it_lo);
}

int main() {
    std::vector<int> scores{10, 20, 20, 20, 35, 50};
    std::cout << "In [20, 35]: " << count_closed_range(scores, 20, 35) << "\\n";  // 4
    return 0;
}
\`\`\`

## 3. Small String Optimization (SSO), \`emplace_back\` vs \`push_back\` & \`std::views\`
- **Small String Optimization**: Short \`std::string\` values (~15–22 bytes depending on standard library ABI) live inline directly inside the string struct with zero \`malloc\`, while \`push_back\` takes a constructed \`T\` whereas \`emplace_back(args...)\` forwards constructor arguments directly into uninitialized buffer memory.
- **Avoid Invalid \`std::vector<bool>\` References**: \`std::vector<bool>\` packs bits instead of \`bool\` bytes (proxy bitfield references!), so \`auto& ref = flags[0]\` fails compilation! Use \`std::vector<uint8_t>\` or \`std::bitset<N>\` when true addressable booleans or fast bitsets are required.
`;

// =========================================================================
// BUILD COURSE 3: SQL & RELATIONAL DESIGN (7 MODULES, 14 NOTES, 5 LABS, 85 Qs)
// =========================================================================
function buildSqlCourse() {
  const seenPrompts = new Set();
  const sqlQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 51, 53, 78],
    m1filter: [7, 8, 9, 13, 19, 43, 50, 55, 56, 65],
    m1: [10, 11, 12, 16, 17, 18, 20, 21, 42, 69],
    m2: [14, 15, 22, 23, 24, 25, 39, 40, 71, 83],
    m4: [26, 27, 28, 29, 30, 38, 48, 52, 59, 60],
    m5: [31, 32, 33, 34, 35, 36, 37, 73, 79, 88],
  };

  const pgDdl = readPostgresSgml('ddl.sgml');
  const pgQuery = readPostgresSgml('query.sgml');
  const pgDml = readPostgresSgml('dml.sgml');
  const pgQueries = readPostgresSgml('queries.sgml');
  const pgAdv = readPostgresSgml('advanced.sgml');
  const pgIndices = readPostgresSgml('indices.sgml');
  const pgPerform = readPostgresSgml('perform.sgml');
  const pgMvcc = readPostgresSgml('mvcc.sgml');

  const modules = [
    {
      id: 'sql-m0',
      title: 'Relational Model, Normalization (1NF-BCNF) & DDL Constraints',
      summary: 'Primary/foreign keys, normal forms (1NF/2NF/3NF/BCNF), three-valued NULL logic, and PostgreSQL DDL schemas.',
      items: [
        { id: 'sql-m0-notes', type: 'notes', title: 'Normalization (1NF-BCNF), Relational Keys & 3VL NULL Semantics', readMins: 16, markdown: SQL_M0_MD.trim() },
        { id: 'sql-m0-ddl', type: 'notes', title: 'PostgreSQL Manual: Data Definition, Constraints & Schemas (DDL)', readMins: 28, markdown: pgDdl },
        {
          id: 'sql-m0-quiz',
          type: 'quiz',
          title: 'Normalization, DDL Constraints & Three-Valued Logic Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q0', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m0), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'sql-m1-filter',
      title: 'SELECT Query Foundations, DML Mutations & RETURNING',
      summary: 'Filtering pipelines, COALESCE/NULLIF, sorting tie-breakers, and atomic PostgreSQL INSERT/UPDATE/DELETE.',
      items: [
        { id: 'sql-m1-pgquery', type: 'notes', title: 'PostgreSQL Manual: Query Language Foundations & Tutorial', readMins: 20, markdown: pgQuery },
        { id: 'sql-m1-pgdml', type: 'notes', title: 'PostgreSQL Manual: Data Manipulation (INSERT, UPDATE, DELETE & RETURNING)', readMins: 18, markdown: pgDml },
        {
          id: 'sql-m1-filter-quiz',
          type: 'quiz',
          title: 'SELECT Filtering, NULLs & DML Mutations Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-qf', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m1filter), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Joins, Aggregations & Logical Execution Pipeline',
      summary: 'Execution order, LEFT JOIN NULL hazards, GROUP BY vs HAVING, views, and window ranking functions.',
      items: [
        {
          id: 'sql-m1-notes',
          type: 'notes',
          title: 'SQL Execution Order, LEFT JOINs & Windowing Mechanics',
          readMins: 16,
          markdown: SQL_M1_MD.trim(),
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
        { id: 'sql-m1-adv', type: 'notes', title: 'PostgreSQL Manual: Views, Foreign Keys, Transactions & Windowing Intro', readMins: 22, markdown: pgAdv },
        {
          id: 'sql-m1-quiz',
          type: 'quiz',
          title: 'Concept Check: Joins, Grouping & Windows',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m1), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Subqueries, CTEs (WITH), Set Ops & Analytical Windows',
      summary: 'Table expressions, grouped pivots, UNION ALL vs UNION, recursive CTEs, and Top-N windowing.',
      items: [
        { id: 'sql-m2-notes', type: 'notes', title: 'WITH CTEs, SARGable Filtering & Window Top-N Architecture', readMins: 14, markdown: SQL_M2_MD.trim() },
        { id: 'sql-m2-queries', type: 'notes', title: 'PostgreSQL Manual: Complete Reference on Queries, Joins, Grouping & CTEs', readMins: 32, markdown: pgQueries },
        {
          id: 'sql-m2-quiz',
          type: 'quiz',
          title: 'CTEs, Subqueries & Set Operations Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m2', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m2), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Indexing Internals (B-Tree/GIN) & Query Planner (EXPLAIN)',
      summary: 'B-Tree structure, multi-column selectivity, partial & covering indexes, and reading EXPLAIN ANALYZE.',
      items: [
        { id: 'sql-m4-idx', type: 'notes', title: 'PostgreSQL Manual: Index Types, Multicolumn, Partial & Index-Only Scans', readMins: 28, markdown: pgIndices },
        { id: 'sql-m4-perf-notes', type: 'notes', title: 'PostgreSQL Manual: Performance Tips, Planner Statistics & EXPLAIN', readMins: 24, markdown: pgPerform },
        {
          id: 'sql-m4-quiz',
          type: 'quiz',
          title: 'Indexes, Cost Plans & EXPLAIN Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m4', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m4), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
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
      title: 'Transactions, Concurrency Control & MVCC Isolation',
      summary: 'ACID properties, Write-Ahead Logging, Dirty/Non-Repeatable/Phantom/Write-Skew anomalies, MVCC snapshots & lock ordering.',
      items: [
        { id: 'sql-m5-acid', type: 'notes', title: 'ACID Guarantees, Isolation Anomalies & Deadlock Avoidance', readMins: 16, markdown: SQL_M6_ACID_MD.trim() },
        { id: 'sql-m5-mvcc-notes', type: 'notes', title: 'PostgreSQL Manual: Concurrency Control, MVCC & Transaction Isolation', readMins: 32, markdown: pgMvcc },
        {
          id: 'sql-m5-quiz',
          type: 'quiz',
          title: 'ACID Transactions, MVCC & Locking Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-q-m5', selectByIndices(SQL_EXAM_QUESTIONS, sqlQuizMap.m5), { idx: 0 }, 10, SQL_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'sql-m5-lab',
          type: 'lab',
          title: 'Lab 5: Department Budget Guard With HAVING & Conditional Count',
          estimatedMins: 16,
          language: 'sql',
          objective: 'Return `(dept, total_spend, approved_cnt)` for departments having `approved_cnt >= 2` AND `SUM(CASE WHEN status = \'approved\' THEN amount ELSE 0 END) >= 500`, sorted `total_spend DESC, dept ASC`.',
          steps: ['Group rows by `dept`.', 'Use conditional aggregation `SUM(CASE WHEN status = \'approved\' THEN amount ELSE 0 END)` and `SUM(CASE WHEN status = \'approved\' THEN 1 ELSE 0 END)`.', 'Filter buckets in `HAVING` and sort descending.'],
          hints: ['Put BOTH aggregate conditions cleanly in `HAVING` after `GROUP BY dept`.'],
          solutionTakeaway: 'Single-pass conditional aggregation + `HAVING` avoids multiple scans cleanly.',
          starterCode: `DROP TABLE IF EXISTS expenses;\nCREATE TABLE expenses (id INTEGER PRIMARY KEY, dept TEXT NOT NULL, status TEXT NOT NULL, amount INTEGER NOT NULL);\n\nINSERT INTO expenses VALUES\n  (1, 'Infra', 'approved', 400),\n  (2, 'Infra', 'approved', 250),\n  (3, 'Infra', 'rejected', 999),\n  (4, 'ML', 'approved', 600),\n  (5, 'ML', 'pending', 300),\n  (6, 'Sec', 'approved', 300),\n  (7, 'Sec', 'approved', 350);\n\n-- TODO: SELECT dept, total_approved_spend AS total_spend, approved_cnt\n-- Restrict HAVING approved_cnt >= 2 AND total_approved_spend >= 500\n-- Order by total_spend DESC, dept ASC\n`,
          testCases: [{ id: 'sql-m5-lab-tc1', input: '', expectedStdout: 'Infra|650|2\nSec|650|2' }],
        },
      ],
    },
    {
      id: 'sql-m3',
      title: 'Quick SQL Revision & Final Certification Exam',
      summary: 'Execution pipeline cheat sheet, normalization/MVCC matrix, flashcards, and 25-question Comprehensive Final Exam.',
      items: [
        {
          id: 'sql-m3-rev',
          type: 'revision',
          title: 'Quick Revision: SQL Pipeline, Joins & Windowing Sheet',
          estimatedMins: 12,
          summaryPoints: [
            'Execution order: `FROM/JOIN` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` (windows) -> `ORDER BY` -> `LIMIT`.',
            '`col IS NULL` checks nulls; `COALESCE` supplies defaults; never trust `NOT IN` over nullable subqueries.',
            'Normalize OLTP schemas (1NF-BCNF) to prevent update/insert/delete anomalies.',
            'Order composite B-Tree indexes equality (`=`) columns BEFORE range (`<`, `>`) columns and keep predicates SARGable.',
            'Use PostgreSQL MVCC awareness + canonical lock ordering + `SKIP LOCKED` queues for concurrent safety.',
          ],
          referenceTables: [
            {
              id: 'sql-rank-tbl',
              title: 'Window Ranking Comparison (Ties: 90, 90, 80)',
              headers: ['Function', 'Ranks', 'Gaps?'],
              rows: [
                ['`ROW_NUMBER()`', '1, 2, 3', 'Distinct sequential'],
                ['`RANK()`', '1, 1, 3', 'Yes (Olympic ties)'],
                ['`DENSE_RANK()`', '1, 1, 2', 'No gaps'],
                ['`SUM() OVER (ROWS 2 PRECEDING)`', '3-row sliding window', 'Deterministic even on tie dates'],
                ['`COUNT(*)` vs `COUNT(col)`', 'All rows vs Non-null rows', 'Use `COUNT(right.id)` in `LEFT JOIN`!'],
                ['`UNION` vs `UNION ALL`', 'Deduplicated vs Append', 'Use `UNION ALL` when sets are disjoint'],
              ],
            },
          ],
          commonMistakes: [
            { mistake: 'Filtering window alias inside `WHERE`', whyItFails: '`WHERE` precedes `SELECT` windowing.', fix: 'Wrap inside `WITH cte AS (...)`.' },
            { mistake: 'Comparing `col = NULL` or `NOT IN (NULL)`', whyItFails: 'Returns UNKNOWN (dropping all rows silently).', fix: 'Use `IS NULL` / `NOT EXISTS` / `LEFT JOIN ... IS NULL`.' },
            { mistake: 'Placing right-table filter in `WHERE` on a `LEFT JOIN`', whyItFails: 'Filters null-padded rows down to INNER JOIN behavior.', fix: 'Move right-table condition into `ON ... AND right.active = 1`.' },
          ],
          flashcards: [
            { id: 'sql-fc-1', topicTag: 'Order', front: 'Why can `HAVING COUNT(*) > 2` work while `WHERE COUNT(*) > 2` fails?', back: '`WHERE` precedes grouping; `HAVING` runs on formed groups.' },
            { id: 'sql-fc-2', topicTag: 'Joins', front: 'How can `WHERE right.col = "X"` break a `LEFT JOIN`?', back: 'Rejects unmatched NULL right rows, reverting to INNER JOIN.' },
            { id: 'sql-fc-3', topicTag: 'MVCC', front: 'What anomaly survives Repeatable Read snapshot isolation?', back: 'Write Skew on disjoint rows — prevented only by SERIALIZABLE (or explicit locking).' },
            { id: 'sql-fc-4', topicTag: 'Windows', front: 'Ranks on `100, 100, 80` for `RANK()` vs `DENSE_RANK()`?', back: '`RANK` gives `1, 1, 3`; `DENSE_RANK` gives `1, 1, 2`.' },
            { id: 'sql-fc-5', topicTag: 'Normalization', front: 'What separates 2NF from 3NF?', back: '2NF removes partial dependencies on composite key subsets; 3NF removes transitive non-key dependencies (`A -> B -> C`).' },
            { id: 'sql-fc-6', topicTag: 'Indexes', front: 'Why does `WHERE YEAR(created_at) = 2026` prevent B-Tree seek?', back: 'Function-wrapped columns are non-SARGable; use range `created_at >= "2026-01-01" AND created_at < "2027-01-01"`.' },
            { id: 'sql-fc-7', topicTag: 'Nulls', front: 'Why does `COUNT(*)` mislead after `LEFT JOIN`?', back: '`COUNT(*)` counts null-padded unmatched rows as 1; count `COUNT(child.id)` instead.' },
            { id: 'sql-fc-8', topicTag: 'Concurrency', front: 'How do job workers poll Postgres tables without blocking?', back: '`SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1` claims an unlocked row in parallel.' },
          ],
        },
        {
          id: 'sql-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: Relational SQL & Database Systems',
          durationMins: 35,
          passScore: 75,
          questions: takeUniqueCourseQuestions('sql-fe', remainingByIndices(SQL_EXAM_QUESTIONS, Object.values(sqlQuizMap)), { idx: 0 }, 25, SQL_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 15), 0), 0);
  return {
    id: 'sql-design',
    slug: 'sql-relational-design',
    title: 'SQL & Relational Query Design',
    track: 'SQL & Data',
    category: 'Databases & SQL',
    level: 'Beginner',
    description:
      'Complete 7-module university database systems & SQL curriculum adapted from PostgreSQL REL_17 Official Manual & SQLite Docs: 1NF-BCNF normalization, DDL/DML, 3VL NULL logic, joins, CTEs & windows, B-Tree/GIN indexing, EXPLAIN, MVCC/ACID concurrency, 5 SQLite labs, and 85-question exam suite.',
    estimatedHours: Math.max(22, Math.round(totalMins / 30)),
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
// BUILD COURSE 4: MODERN C++20 SYSTEMS (7 MODULES, 14 NOTES, 5 LABS, 85 Qs)
// =========================================================================
function buildCppCourse() {
  const seenPrompts = new Set();
  const cppQuizMap = {
    m0: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    m1: [10, 11, 12, 13, 14, 15, 17, 18, 19, 81],
    m3: [20, 21, 22, 23, 24, 34, 41, 42, 43, 44],
    m2: [25, 26, 27, 28, 29, 40, 46, 55, 62, 63],
    m4: [30, 31, 32, 33, 49, 50, 58, 68, 85, 86],
    m5: [16, 36, 37, 38, 39, 47, 52, 54, 67, 70],
  };

  const coreRaw = fs.readFileSync(path.join(TMP_DIR, 'cpp-guidelines', 'CppCoreGuidelines.md'), 'utf8');
  const sliceCore = (patterns) => balanceCodeFences(sanitizeEducationalProse(sliceMarkdownSections(coreRaw, patterns)));
  const gFuncExpr = sliceCore([/^F\.def:/i, /^F\.call:/i, /^ES\.dcl:/i, /^ES\.expr:/i, /^Arithmetic$/i]);
  const gResource = sliceCore([/^R\.alloc:/i, /^R\.smart:/i]);
  const gClasses = sliceCore([/^C\.concrete:/i, /^C\.ctor:/i, /^C\.defop:/i, /^C\.dtor:/i, /^C\.copy:/i, /^C\.hier:/i]);
  const gConLambda = sliceCore([/^C\.con:/i, /^C\.lambdas:/i, /^C\.over:/i, /^C\.other:/i]);
  const gConc = sliceCore([/^CP\.con:/i, /^CP\.coro:/i, /^CP\.par:/i, /^CP\.mess:/i, /^CP\.free:/i]);
  const gPerfErr = sliceCore([/^Per:/i, /^E:/i]);

  const cpp11 = readModernCppFeature('CPP11.md');
  const cpp14 = readModernCppFeature('CPP14.md');
  const cpp17 = readModernCppFeature('CPP17.md');
  const cpp20 = readModernCppFeature('CPP20.md');

  const modules = [
    {
      id: 'cpp-m0',
      title: 'Value Semantics, Lifetimes, Functions & Expressions',
      summary: 'Stack frames, fixed-width ints, parameter borrowing rules (`F.call`), and expression/arithmetic safety.',
      items: [
        { id: 'cpp-m0-notes', type: 'notes', title: 'From Scratch: Stack Frames, Value Semantics & STL Vectors', readMins: 14, markdown: CPP_M0_MD.trim() },
        { id: 'cpp-m0-guide', type: 'notes', title: 'C++ Core Guidelines: Function Signatures & Expression Safety (F / ES)', readMins: 28, markdown: `# Function Definitions, Parameter Passing & Expressions\n\n${gFuncExpr}` },
        {
          id: 'cpp-m0-quiz',
          type: 'quiz',
          title: 'Stack, Parameters & Integer Safety Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q0', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m0), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m0-lab',
          type: 'lab',
          title: 'Lab 1: Overflow-Safe Prefix Maximums (C++20)',
          estimatedMins: 16,
          language: 'cpp',
          objective: 'Read `n` 64-bit signed ints and print running prefix maximums handling negative arrays cleanly.',
          steps: ['Pass vector as `const std::vector<long long>&`.', 'Seed `cur = nums[0]`.', 'Output space-separated prefix maximums.'],
          hints: ['Initialize `long long cur = nums[0];` rather than `0`.'],
          solutionTakeaway: 'Seeding from `nums[0]` prevents wrong answers on all-negative sequences.',
          starterCode: `#include <algorithm>\n#include <iostream>\n#include <vector>\n\nstd::vector<long long> running_max(const std::vector<long long>& nums) {\n    // TODO: compute running prefix maximums safely handling negative numbers\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(std::cin >> n) || n <= 0) return 0;\n    std::vector<long long> nums(n);\n    for (int i = 0; i < n; ++i) std::cin >> nums[i];\n\n    auto out = running_max(nums);\n    for (size_t i = 0; i < out.size(); ++i) {\n        if (i > 0) std::cout << " ";\n        std::cout << out[i];\n    }\n    std::cout << "\\n";\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m0-tc1', input: '5\n3 1 7 2 9', expectedStdout: '3 3 7 7 9' },
            { id: 'cpp-m0-tc2', input: '4\n-10 -5 -12 -1', expectedStdout: '-10 -5 -5 -1' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m1',
      title: 'RAII, Smart Pointers & Deterministic Resource Ownership',
      summary: 'Deterministic destructors, exclusive `unique_ptr`, cyclic-safe `weak_ptr`, and zero raw `new/delete`.',
      items: [
        { id: 'cpp-m1-notes', type: 'notes', title: 'RAII, Smart Pointers & Deterministic Destructor Order', readMins: 15, markdown: CPP_M1_MD.trim() },
        { id: 'cpp-m1-res', type: 'notes', title: 'C++ Core Guidelines: Allocation & Smart Pointer Rules (R.alloc / R.smart)', readMins: 24, markdown: `# Resource Management & Smart Pointers\n\n${gResource}` },
        {
          id: 'cpp-m1-quiz',
          type: 'quiz',
          title: 'Concept Check: References, Ownership & Lifetimes',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m1), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m1-lab',
          type: 'lab',
          title: 'Lab 2: RAII Buffer & Unique Pointer Transfer',
          estimatedMins: 25,
          language: 'cpp',
          objective: 'Implement `sum_buffer(const std::vector<int>&)` and deterministic `std::unique_ptr<Packet>` move & reset.',
          steps: ['Implement `sum_buffer`.', 'Create `first = std::make_unique<Packet>(...)`, move to `second`.', 'Print `moved_empty:true`, `sum:30`, `second.reset()` before `after_reset`.'],
          hints: ['Print `"moved_empty:" << (first == nullptr ? "true" : "false") << "\\n"` and call `second.reset();` cleanly.'],
          solutionTakeaway: 'RAII handles make allocation and teardown scopes explicit.',
          starterCode: `#include <iostream>\n#include <memory>\n#include <numeric>\n#include <string>\n#include <vector>\n\nstruct Packet {\n    std::string id;\n    std::vector<int> payload;\n\n    Packet(std::string packet_id, std::vector<int> data)\n        : id(std::move(packet_id)), payload(std::move(data)) {\n        std::cout << "init:" << id << "\\n";\n    }\n\n    ~Packet() {\n        std::cout << "drop:" << id << "\\n";\n    }\n};\n\nint sum_buffer(const std::vector<int>& data) {\n    // TODO: Return the sum of all integers in data without copying data\n    return 0;\n}\n\nint main() {\n    // TODO:\n    // 1. Allocate first using std::make_unique<Packet>("frame-1", std::vector<int>{5, 10, 15})\n    // 2. Move ownership to second via std::move(first)\n    // 3. Print "moved_empty:" followed by (first == nullptr ? "true" : "false")\n    // 4. Print "sum:" followed by sum_buffer(second->payload)\n    // 5. Call second.reset() so "drop:frame-1" prints before "after_reset"\n    std::cout << "after_reset\\n";\n    return 0;\n}\n`,
          testCases: [{ id: 'cpp-m1-lab-tc1', input: '', expectedStdout: 'init:frame-1\nmoved_empty:true\nsum:30\ndrop:frame-1\nafter_reset', isHidden: false }],
        },
      ],
    },
    {
      id: 'cpp-m3-move',
      title: 'Classes, Rule of Zero/Five & C++11 Move Semantics',
      summary: 'Special member functions, `noexcept` moves, rvalue references, forwarding references, and lambdas.',
      items: [
        { id: 'cpp-m3-classes', type: 'notes', title: 'C++ Core Guidelines: Classes, Rule of Zero/Five & Hierarchies', readMins: 32, markdown: `# Classes, Constructors & Rule of Zero/Five\n\n${gClasses}` },
        { id: 'cpp-m3-cpp11', type: 'notes', title: 'Modern C++11 Reference: Move Semantics, Lambdas & Variadic Templates', readMins: 26, markdown: cpp11 },
        {
          id: 'cpp-m3-quiz',
          type: 'quiz',
          title: 'Rule of Five, Move Semantics & OOP Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q-m3', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m3), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m3-lab',
          type: 'lab',
          title: 'Lab 3: Move-Only RAII Byte Buffer Wrapper (C++20)',
          estimatedMins: 20,
          language: 'cpp',
          objective: 'Complete `MoveOnlyBuf` so copy construction/assignment stay deleted, move transfers pointer + clears source to empty cleanly, and print `moved_size:0 dst_sum:15`.',
          steps: ['Delete copy constructor and copy assignment (`= delete`).', 'Implement `noexcept` move constructor transferring `data_` with `std::move` cleanly.', 'Compute sum via `std::accumulate` using `0LL`.'],
          hints: ['Remember moving a `std::vector` inside member initializer leaves source empty automatically (`src.size() == 0`)!'],
          solutionTakeaway: 'Explicitly deleting copies while defaulting `noexcept` moves yields crisp zero-copy move semantics.',
          starterCode: `#include <iostream>\n#include <numeric>\n#include <utility>\n#include <vector>\n\nclass MoveOnlyBuf {\n    std::vector<int> data_;\npublic:\n    explicit MoveOnlyBuf(std::vector<int> d) : data_(std::move(d)) {}\n    MoveOnlyBuf(const MoveOnlyBuf&) = delete;\n    MoveOnlyBuf& operator=(const MoveOnlyBuf&) = delete;\n    MoveOnlyBuf(MoveOnlyBuf&& other) noexcept = default;\n    MoveOnlyBuf& operator=(MoveOnlyBuf&& other) noexcept = default;\n\n    size_t size() const { return data_.size(); }\n    long long sum() const {\n        // TODO: return sum of all elements as 64-bit long long (0LL seed!)\n        return 0;\n    }\n};\n\nint main() {\n    MoveOnlyBuf a(std::vector<int>{2, 5, 8});\n    // TODO: move-construct MoveOnlyBuf b from a using std::move(a)\n    MoveOnlyBuf b(std::vector<int>{});\n    std::cout << "moved_size:" << a.size() << " dst_sum:" << b.sum() << "\\n";\n    return 0;\n}`,
          testCases: [{ id: 'cpp-m3-tc1', input: '', expectedStdout: 'moved_size:0 dst_sum:15' }],
        },
      ],
    },
    {
      id: 'cpp-m2',
      title: 'STL Containers, <algorithm> & Modern C++14 Generics',
      summary: 'Containers & cache locality, Strict Weak Ordering comparators, iterator invalidation, and C++14 lambdas.',
      items: [
        { id: 'cpp-m2-notes', type: 'notes', title: 'STL Sorting, Strict Weak Ordering & Iterator Safety', readMins: 14, markdown: CPP_M2_MD.trim() },
        { id: 'cpp-m2-con', type: 'notes', title: 'Containers, Lambdas & Modern C++14 Generics Reference', readMins: 24, markdown: `# Containers, Lambdas & C++14\n\n${gConLambda}\n\n---\n\n${cpp14}` },
        {
          id: 'cpp-m2-quiz',
          type: 'quiz',
          title: 'STL Algorithms, Map Lookup & Iterator UB Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q-m2', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m2), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m2-lab',
          type: 'lab',
          title: 'Lab 4: Sort & Merge Overlapping Intervals',
          estimatedMins: 18,
          language: 'cpp',
          objective: 'Read `n` pairs `start end`, sort cleanly with `<`, merge touching/overlapping spans (`<=`), and print.',
          steps: ['Sort using strict `<`.', 'Extend `out.back().second = std::max(out.back().second, ivs[i].second)` when `ivs[i].first <= out.back().second`.', 'Print merged `[s e]` pairs.'],
          hints: ['Condition `ivs[i].first <= out.back().second` cleanly merges `[1, 4]` and `[4, 5]`.'],
          solutionTakeaway: 'Strict `<` sort + single linear pass cleanly merges arbitrary overlapping spans.',
          starterCode: `#include <algorithm>\n#include <iostream>\n#include <utility>\n#include <vector>\n\nstd::vector<std::pair<int, int>> merge_intervals(std::vector<std::pair<int, int>> ivs) {\n    // TODO: sort and merge overlapping [start, end] pairs\n    return {};\n}\n\nint main() {\n    int n;\n    if (!(std::cin >> n) || n <= 0) return 0;\n    std::vector<std::pair<int, int>> ivs(n);\n    for (int i = 0; i < n; ++i) std::cin >> ivs[i].first >> ivs[i].second;\n\n    for (const auto& [s, e] : merge_intervals(std::move(ivs))) {\n        std::cout << s << " " << e << "\\n";\n    }\n    return 0;\n}`,
          testCases: [
            { id: 'cpp-m2-tc1', input: '4\n1 3\n8 10\n2 6\n15 18', expectedStdout: '1 6\n8 10\n15 18' },
            { id: 'cpp-m2-tc2', input: '2\n1 4\n4 5', expectedStdout: '1 5' },
          ],
        },
      ],
    },
    {
      id: 'cpp-m4-modern',
      title: 'Modern C++17 & C++20: Span, Concepts, Ranges & Vocabulary Types',
      summary: 'Structured bindings, `optional`/`variant`/`string_view`, C++20 Concepts, `std::span`, and Ranges.',
      items: [
        { id: 'cpp-m4-cpp17', type: 'notes', title: 'Modern C++17: Structured Bindings, optional, variant & string_view', readMins: 22, markdown: cpp17 },
        { id: 'cpp-m4-cpp20', type: 'notes', title: 'Modern C++20: Concepts, std::span, Ranges & Three-Way <=>', readMins: 26, markdown: cpp20 },
        {
          id: 'cpp-m4-quiz',
          type: 'quiz',
          title: 'Modern C++17/20 Features, Concepts & Span Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q-m4', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m4), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
        {
          id: 'cpp-m4-lab',
          type: 'lab',
          title: 'Lab 5: O(log n) Sorted Range Counter via std::span & lower_bound',
          estimatedMins: 16,
          language: 'cpp',
          objective: 'Accept sorted numbers as `std::span<const int>`, sort if needed, and return count of values in inclusive range `[lo, hi]` using `std::lower_bound` and `std::upper_bound`.',
          steps: ['Use `std::lower_bound(xs.begin(), xs.end(), lo)` and `std::upper_bound(xs.begin(), xs.end(), hi)`.', 'Return `static_cast<int>(it_hi - it_lo)`.', 'Print one count integer cleanly.'],
          hints: ['Remember `upper_bound(hi)` points past all `<= hi` items, while `lower_bound(lo)` points at first `>= lo` item!'],
          solutionTakeaway: '`lower_bound`/`upper_bound` over `std::span` solves sorted range frequency cleanly without temporary vectors.',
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
      title: 'Concurrency, Lock-Free Atomics, Performance & Error Handling',
      summary: 'C++ Core Guidelines on Threads, `scoped_lock`/`jthread`, cache lines, exceptions (`E.`), and Performance (`Per.`).',
      items: [
        { id: 'cpp-m5-conc-notes', type: 'notes', title: 'C++ Core Guidelines: Concurrency, Parallelism & Lock-Free Rules (CP)', readMins: 28, markdown: `# Systems Concurrency & Parallelism\n\n${gConc}` },
        { id: 'cpp-m5-perf-notes', type: 'notes', title: 'C++ Core Guidelines: Error Handling & Low-Latency Performance (E / Per)', readMins: 24, markdown: `# Performance Engineering & Error Handling\n\n${gPerfErr}` },
        {
          id: 'cpp-m5-quiz',
          type: 'quiz',
          title: 'Concurrency, Atomics, Exceptions & Cache Quiz',
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-q-m5', selectByIndices(CPP_EXAM_QUESTIONS, cppQuizMap.m5), { idx: 0 }, 10, CPP_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
    {
      id: 'cpp-m3',
      title: 'Quick C++ Systems Revision & Final Certification Exam',
      summary: 'RAII & UB checklist, parameter passing table, flashcards, and 25-question Comprehensive Final Exam.',
      items: [
        {
          id: 'cpp-m3-rev',
          type: 'revision',
          title: 'Quick Revision: C++20 Lifetimes, Ownership & UB Cheat Sheet',
          estimatedMins: 12,
          summaryPoints: [
            'Use `const T&` / `std::string_view` / `std::span` for read-only borrows; `std::unique_ptr` + `std::move` for exclusive ownership.',
            'Always seed max/min trackers from `nums[0]`, pass `0LL` to `std::accumulate`, and mark move constructors `noexcept`.',
            'Never return references or `std::string_view` bound to local stack objects or expired temporaries.',
            'Prefer contiguous `std::vector` with `.reserve()` for CPU cache locality and check maps via `.find()` / `.contains()`.',
            'Use `std::scoped_lock` for multi-mutex deadlock freedom, `std::jthread` for RAII joins, and ASan/UBSan in CI.',
          ],
          referenceTables: [
            {
              id: 'cpp-pass-tbl',
              title: 'C++ Core Guidelines Parameter Passing & Ownership Matrix',
              headers: ['Parameter', 'Intent', 'Overhead / Safety'],
              rows: [
                ['`int` / `string_view` / `span<const T>`', 'Read cheap values/views', 'Register pass, non-owning'],
                ['`const T&`', 'Inspect heavy types', 'Zero heap copy'],
                ['`T&`', 'Mutate caller container', 'Pointer alias'],
                ['`std::unique_ptr<T>`', 'Transfer exclusive sink ownership', 'Move only, 0-overhead'],
                ['`std::shared_ptr` + `std::weak_ptr`', 'Multi-owner + non-owning backlink', 'Prevents cycle leaks'],
                ['`noexcept` Move Ctor', 'Exception-safe vector growth', 'Enables moves during resize'],
              ],
            },
          ],
          commonMistakes: [
            { mistake: 'Copying `std::unique_ptr<T> b = a;`', whyItFails: 'Copy constructor intentionally deleted.', fix: 'Use `std::move(a)` explicitly.' },
            { mistake: 'Returning `const std::string&` or `std::string_view` bound to local var', whyItFails: 'Local frame dies at `return`, leaving dangling reference UB.', fix: 'Return owning `std::string` by value.' },
            { mistake: '`std::lock_guard<std::mutex>(mtx);` missing var name', whyItFails: 'Temporary unlocks immediately at semicolon!', fix: 'Name variable: `std::scoped_lock lock(mtx);`.' },
            { mistake: 'Calling `std::accumulate(v.begin(), v.end(), 0)` on large ints', whyItFails: 'Accumulator defaults to 32-bit `int` from `0`, causing signed overflow UB.', fix: 'Pass explicit `0LL` or `int64_t{0}` seed.' },
          ],
          flashcards: [
            { id: 'cpp-fc-1', topicTag: 'RAII', front: 'When are local C++ object destructors invoked?', back: 'Deterministically in reverse order on scope exit — even when exceptions unwind!' },
            { id: 'cpp-fc-2', topicTag: 'Moves', front: 'State of `p` after `auto q = std::move(p);`?', back: '`p == nullptr` while `q` owns the pointer.' },
            { id: 'cpp-fc-3', topicTag: 'STL', front: 'What does `counts[missing]` do on `std::unordered_map`?', back: 'Inserts default value `0` silently — use `.contains()` or `.find()` for reads!' },
            { id: 'cpp-fc-4', topicTag: 'Sorts', front: 'Why forbid `<=` inside `std::sort` comparators?', back: 'Violates irreflexivity (`comp(x,x)==false`), triggering Undefined Behavior inside introsort.' },
            { id: 'cpp-fc-5', topicTag: 'Ownership', front: 'Why pair `std::weak_ptr` with cyclic `std::shared_ptr` graphs?', back: 'Weak references do not bump strong refcount, preventing circular memory leaks, and `.lock()` atomically tests liveness.' },
            { id: 'cpp-fc-6', topicTag: 'Containers', front: 'Why does marking move constructors `noexcept` speed up `std::vector`?', back: 'Without `noexcept`, `vector` reallocation copies elements slowly to preserve strong exception safety.' },
            { id: 'cpp-fc-7', topicTag: 'Concurrency', front: 'How does `std::scoped_lock lock(m1, m2)` prevent lock-order deadlocks?', back: 'Uses a deadlock-avoidance locking algorithm across multiple mutexes simultaneously.' },
            { id: 'cpp-fc-8', topicTag: 'Safety', front: 'Why can `for (size_t i = 0; i < v.size() - 1; ++i)` crash on empty `v`?', back: '`0ULL - 1ULL` wraps underflow to `SIZE_MAX`; use `std::ssize(v)` or check `i + 1 < v.size()`.' },
          ],
        },
        {
          id: 'cpp-m3-exam',
          type: 'exam',
          title: 'Final Certification Exam: C++20 Systems & Memory Safety',
          durationMins: 35,
          passScore: 75,
          questions: takeUniqueCourseQuestions('cpp-fe', remainingByIndices(CPP_EXAM_QUESTIONS, Object.values(cppQuizMap)), { idx: 0 }, 25, CPP_EXAM_QUESTIONS, seenPrompts),
        },
      ],
    },
  ];

  const totalMins = modules.reduce((s, m) => s + m.items.reduce((a, i) => a + (i.readMins || i.estimatedMins || i.durationMins || 15), 0), 0);
  return {
    id: 'cpp-systems',
    slug: 'modern-cpp-systems',
    title: 'Modern C++ Systems & Memory Safety',
    track: 'Systems & C++',
    category: 'Systems & C++',
    level: 'Intermediate',
    description:
      'Complete 7-module C++20 systems engineering curriculum adapted from AnthonyCalandra/modern-cpp-features & isocpp/CppCoreGuidelines (MIT): RAII, smart pointers, Rule of Zero/Five, move semantics, STL containers, Concepts & Spans, concurrency, 5 C++20 labs, and 85-question exam suite.',
    estimatedHours: Math.max(22, Math.round(totalMins / 30)),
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

for (const [fn, data] of targets) {
  const outPath = path.join(OUT_DIR, fn);
  fs.writeFileSync(outPath, JSON.stringify(data, null, 2), 'utf8');
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Built public/courses/${fn}: ${data.modules.length} modules, ${data.modules.flatMap((m) => m.items).length} items, ${kb} KB`);
}
