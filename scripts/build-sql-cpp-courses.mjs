import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/courses');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SQL_M0_MD = `
## 1. Intuition: Why Relational Tables & Constraints Exist

Before SQLite or PostgreSQL returns a single query row, data must live inside structured **Relations (Tables)**. Think of a table like a strict typed ledger: each **column** enforces a fixed domain data type (\`INTEGER\`, \`TEXT\`, \`NUMERIC\`), and every **row** represents one entity record. Unlike spreadsheets where text easily slips into price columns or duplicate IDs break formulas, relational databases push validation directly into **schema constraints**:

- **\`PRIMARY KEY\`**: Guarantees unique, non-null row identity across the table and automatically builds a fast B-Tree lookup index.
- **\`FOREIGN KEY\`**: Ensures child references (\`employees.dept_id\`) correspond to valid parent rows (\`departments.id\`), blocking dangling orphans.
- **\`NOT NULL\` & \`UNIQUE\`**: Reject missing mandatory values and accidental duplicates on write.
- **\`CHECK (rating >= 0 AND rating <= 5)\`**: Validates row business invariants right inside the storage engine.

## 2. Three-Valued Logic & The Classic \`= NULL\` Bug

SQL represents unknown or missing data using \`NULL\`. Crucially, \`NULL\` is **not zero** and **not an empty string** — it means *"value unknown"*. Comparing ANY expression against \`NULL\` using \`=\` or \`!=\` evaluates to \`UNKNOWN\` rather than \`TRUE\`! Because \`WHERE\` retains rows ONLY when the predicate evaluates strictly to \`TRUE\`, queries like \`WHERE category = NULL\` silently return zero rows even when nulls exist!

| Expression | Input Value | Evaluates To | Filtered Result in \`WHERE\` |
| :--- | :--- | :--- | :--- |
| \`category = NULL\` | \`NULL\` | \`UNKNOWN\` | **Excluded** |
| \`category != 'Swag'\` | \`NULL\` | \`UNKNOWN\` | **Excluded!** |
| \`category IS NULL\` | \`NULL\` | \`TRUE\` | **Included cleanly** |
| \`COALESCE(category, 'General')\` | \`NULL\` | \`'General'\` | Substitutes fallback cleanly |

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
  (3, 'SQL Performance', 'Databases', 4.7);

SELECT
  title,
  COALESCE(genre, 'General') AS effective_genre,
  rating
FROM books
WHERE rating >= 4.7
ORDER BY rating DESC, title ASC;
\`\`\`

## 3. Deterministic Ordering With Tie-Breakers

In relational algebra, tables hold an **unordered set/multiset** of tuples. Even if rows happened to print in insertion order during initial tests, query planners, parallel scans, or index lookups reorder rows freely whenever no explicit \`ORDER BY\` appears. Whenever sorting metrics that can tie (such as \`price DESC\`), always include a unique deterministic tie-breaker like \`, id ASC\` or \`, name ASC\` so pagination and reports remain reproducible!

## 4. Safe Query Idioms & PostgreSQL / SQLite Type Affinity

When writing queries across PostgreSQL and SQLite, pay attention to three subtle production habits:
1. **Strict String Quoting**: Single quotes (\`'Databases'\`) delimit string literals, whereas double quotes (\`"user_id"\`) delimit column/table identifiers (needed only when reserved words appear). Never wrap strings in double quotes!
2. **Aggregate Null Semantics**: Aggregates like \`AVG(rating)\` and \`COUNT(genre)\` ignore \`NULL\` values automatically, whereas \`COUNT(*)\` counts every matching row regardless of null columns. Forgetting that difference skews average calculations silently!
3. **Integer Division Trap**: Dividing integer columns (\`5 / 2\`) truncates to integer \`2\` in both PostgreSQL and SQLite! Multiply by \`1.0\` (\`COUNT(hits) * 1.0 / COUNT(*)\`) or \`CAST(x AS REAL)\` whenever computing ratios and percentages.

### Quick Check Summary
- Enforce domain integrity in the schema (\`PRIMARY KEY\`, \`NOT NULL\`, \`CHECK\`, \`FOREIGN KEY\`).
- Always test missing columns with \`IS NULL\` / \`IS NOT NULL\`, never \`= NULL\`.
- Always anchor \`ORDER BY\` lists with a deterministic unique column to avoid tie jitter during \`LIMIT\`/\`OFFSET\` pagination.
`;

const SQL_M1_MD = `
## 1. Intuition: Connecting Normalized Entities Without Losing Rows

Repeating a department's full address and budget on every employee row wastes storage and creates update anomalies when that department renames. **Normalization** separates entities into focused tables linked by foreign keys, then reassembles needed facts at query time with **Joins**.

- **\`INNER JOIN\`**: Emits pairs ONLY when keys satisfy the \`ON\` match condition across both tables. Departments with zero employees drop out cleanly.
- **\`LEFT JOIN\`**: Preserves **every** left-table row at least once! When no matching right-table child exists, right-table columns fill with \`NULL\`.

### Watch Out for the Right-Table \`WHERE\` Null Trap!

When combining \`LEFT JOIN\` with \`WHERE\`, filtering on a right-table column like \`WHERE e.status = 'active'\` rejects all unmatched left rows (where \`e.status IS NULL\`), **silently degrading your \`LEFT JOIN\` into an \`INNER JOIN\`**! Place right-table filter predicates inside the \`LEFT JOIN ... ON\` condition whenever unmatched left rows must remain visible.

## 2. Logical Execution Pipeline vs Written Clause Syntax

Although queries start visually with \`SELECT\`, relational engines evaluate clauses in a strict dataflow pipeline:

| Execution Stage | Clause | Operates On | Aggregates Permitted? | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| 1 | \`FROM / JOIN\` | Base tables | No | Build combined working rowset |
| 2 | \`WHERE\` | Individual rows | **No** | Drop unneeded input rows early |
| 3 | \`GROUP BY\` | Filtered rows | Defines groups | Partition rows into summary buckets |
| 4 | \`HAVING\` | Grouped buckets | **Yes** | Filter summary buckets after aggregation |
| 5 | \`SELECT / OVER()\` | Expressions / Window frames | Yes | Compute columns & ranking windows |
| 6 | \`ORDER BY / LIMIT\` | Final output | Yes | Sort and slice output rows |

Because \`WHERE\` executes BEFORE \`GROUP BY\`, \`WHERE COUNT(*) > 2\` throws a syntax error — put row filters in \`WHERE\` and aggregate conditions in \`HAVING\`.

## 3. Window Functions: Calculating Across Partitions Without Collapsing Rows

Unlike \`GROUP BY\` (which shrinks \`N\` rows down into \`1\` summary row per bucket), **Window Functions** compute running totals, group comparisons, or ranks across a window defined by \`OVER (PARTITION BY ... ORDER BY ...)\` while preserving every row. You can also combine both: \`GROUP BY\` computes department totals first, and then \`RANK() OVER (ORDER BY SUM(e.salary) DESC)\` ranks those aggregated totals cleanly!

| Ranking Function | Output on Tied Totals \`[260k, 260k, 95k]\` | Behavior |
| :--- | :--- | :--- |
| \`ROW_NUMBER()\` | \`1, 2, 3\` | Sequential numbers regardless of ties |
| \`RANK()\` | \`1, 1, 3\` | Ties share rank; leaves gap matching tie count |
| \`DENSE_RANK()\` | \`1, 1, 2\` | Ties share rank with zero gaps afterward |

\`\`\`sql
DROP TABLE IF EXISTS emp_demo;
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
\`\`\`
`;

const SQL_M2_MD = `
## 1. Common Table Expressions (\`WITH\`) & Top-N Per Group

Complex analytical SQL quickly degrades into unreadable inside-out nested subqueries. **Common Table Expressions (CTEs)** introduced with \`WITH cte_name AS (...)\` read sequentially top-to-bottom like modular helper functions, dramatically improving maintainability and enabling **Top-N Per Category** analytics.

Because window functions execute in Stage 5 (\`SELECT\`), filtering directly like \`WHERE ROW_NUMBER() OVER (...) = 1\` fails! Wrapping the windowed calculation inside a CTE materializes \`rn\`, allowing an outer query to filter \`WHERE rn <= N\` cleanly.

\`\`\`sql
DROP TABLE IF EXISTS sales;
CREATE TABLE sales (region TEXT, rep TEXT, amount INTEGER);
INSERT INTO sales VALUES ('West','Ada',900),('West','Max',750),('East','Eva',820),('East','Leo',820);

WITH ranked_reps AS (
  SELECT
    region,
    rep,
    amount,
    ROW_NUMBER() OVER (PARTITION BY region ORDER BY amount DESC, rep ASC) AS rn
  FROM sales
)
SELECT region, rep, amount
FROM ranked_reps
WHERE rn = 1
ORDER BY region ASC;
\`\`\`

## 2. Conditional Aggregation & Set Operations

Combine \`SUM(CASE WHEN cond THEN 1 ELSE 0 END)\` (or PostgreSQL \`COUNT(*) FILTER (WHERE cond)\`) inside \`GROUP BY\` to build multi-column pivot summaries in **one single table scan** rather than running three separate filtered queries. And when merging result sets:
- \`UNION\` removes duplicate rows across halves (forcing an extra sort/hash step!).
- \`UNION ALL\` concatenates both queries directly at O(n) speed when halves are disjoint or duplicates are wanted.

## 3. B-Tree Indexes, Selectivity & Avoiding Full Table Scans

Adding a B-Tree index (\`CREATE INDEX idx_orders_cust_date ON orders(customer_id, created_at)\`) keeps sorted lookup pointers enabling **O(log n)** index searches instead of scanning millions of heap rows. Remember column ordering matters: B-Trees maintain lexicographic sort order on the leftmost key first! Place **equality (\`=\`) columns before range (\`>\`, \`<\`) columns** so both filters exploit the index cleanly, and verify real execution plans with \`EXPLAIN QUERY PLAN\` / \`EXPLAIN ANALYZE\`.

## 4. Running Totals, Moving Averages & Query Performance Hygiene

Window frames also support ordered running accumulation cleanly without slow correlated self-joins:
- \`SUM(amount) OVER (ORDER BY tx_date, id)\` computes cumulative balance in one single linear pass over the sorted partition.
- \`AVG(latency) OVER (ORDER BY ts ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)\` computes a sliding 7-event moving average without subquery quadratic complexity!

### Avoid Index-Breaking Predicate Patterns
Even if \`created_at\` carries an index, wrapping the indexed column inside a scalar function—like \`WHERE strftime('%Y', created_at) = '2026'\` or \`WHERE LOWER(email) = 'ada@dev.io'\`—forces a **full sequential table scan** because B-Tree entries store raw values rather than function outputs! Rewrite filters as half-open indexable ranges:

\`\`\`sql
-- Index-friendly range filter (uses B-Tree index seek!)
SELECT id, created_at, amount
FROM orders
WHERE created_at >= '2026-01-01'
  AND created_at < '2027-01-01'
ORDER BY created_at ASC, id ASC;
\`\`\`

### Module 3 Key Takeaways
1. Materialize window rankings inside a CTE (\`WITH ranked AS (...)\`) before filtering Top-N rows with \`WHERE rn <= k\`.
2. Reach for \`UNION ALL\` instead of \`UNION\` whenever branches are known disjoint, eliminating redundant deduplication sorts.
3. Verify query plans with \`EXPLAIN QUERY PLAN\` whenever joins or predicates touch growing production tables.
`;

const CPP_M0_MD = `
## 1. Intuition: Deterministic Lifetimes & Stack vs Heap Layout

Unlike garbage-collected runtimes (Python, JavaScript, Java) where references share heap allocations invisibly until background GC runs, C++ exposes object memory layout and lifetimes explicitly — delivering zero-GC latency spikes and predictable hardware efficiency.

- **Stack Frames**: Declaring \`int count = 42;\` or \`std::array<int, 4> buf{};\` places bytes directly inside the CPU function call frame. Allocation is a single pointer shift, and cleanup runs deterministically in exact reverse declaration order (LIFO) when exiting \`{\` ... \`}\`.
- **Heap (Free Store)**: Dynamically sized buffers (\`std::vector\`, \`std::string\`, \`std::make_unique\`) allocate runtime storage on the heap while anchoring a lightweight owning control handle on the stack.

## 2. Value Semantics vs Const Borrowing (\`const&\`)

Watch out for accidental value copies when porting instincts from Java or Python! In C++, \`auto copy = my_vector;\` allocates a brand new heap buffer and clones EVERY element! Follow the **C++ Core Guidelines parameter passing table**:

| Parameter Type | Meaning / Cost | Use Case |
| :--- | :--- | :--- |
| \`int x\` / \`std::string_view sv\` | Small primitive / non-owning slice (<= 16B) | Fast register copy; read-only strings/numbers |
| \`const std::vector<T>& v\` | Read-only borrow | Heavy containers inspected without copies or mutation |
| \`std::vector<T>& v\` | Mutable borrow | In-place modification of caller-owned buffers |
| \`std::unique_ptr<T> ptr\` | Explicit ownership transfer | Sinks assuming permanent heap ownership via \`std::move\` |

## 3. Fixed-Width Integers & Edge Seeding Bugs

Standard 32-bit \`int\` overflows above \`2,147,483,647\` (producing silent **Signed Integer Overflow Undefined Behavior**!). Use \`int64_t\` or \`long long\` whenever products, prefix sums, or timestamps exceed \`2e9\`. Similarly, when tracking running maximums across signed inputs, initialize \`cur = nums[0]\` — never \`cur = 0\`, which fails completely when every array integer is negative!

\`\`\`cpp
#include <algorithm>
#include <cstdint>
#include <iostream>
#include <vector>

int64_t max_element_safe(const std::vector<int64_t>& xs) {
    int64_t best = xs[0];
    for (int64_t v : xs) {
        best = std::max(best, v);
    }
    return best;
}

int main() {
    std::vector<int64_t> negs{-9000000000LL, -4000000000LL, -7500000000LL};
    std::cout << max_element_safe(negs) << "\\n";  // -4000000000
}
\`\`\`

## 4. \`std::string_view\` Lifetimes & Modern Loop Hygiene

C++17 introduced \`std::string_view\` as a lightweight read-only slice pointing at existing character storage (\`(const char* data, size_t len)\`) with **zero heap allocation**. Passing \`std::string_view\` into parser helpers avoids allocating temporary \`std::string\` copies when inspecting string literals or substrings. However, **never return a \`std::string_view\` pointing into a temporary or local \`std::string\`**: once the temporary destroys at the semicolon, the view becomes a dangling pointer!

- **Prefer range-based \`for (const auto& item : items)\`**: avoids off-by-one loop bounds and avoids copying expensive element objects.
- **Notice signed vs unsigned mismatch**: calling \`vec.size()\` returns unsigned \`size_t\`. Computing \`vec.size() - 1\` when \`vec.empty()\` wraps underflow to \`18446744073709551615\`! Check \`!vec.empty()\` first or use \`std::ssize(vec)\` (C++20).

### Module 1 Recap
1. Stack variables clean up deterministically in reverse order; heap allocations stay wrapped inside owning containers like \`std::vector\`.
2. Pass large containers by \`const T&\`, read-only strings by \`std::string_view\`, and wide accumulators using \`int64_t\`.
3. Seed running max/min accumulators from \`xs[0]\` after guarding \`!xs.empty()\`, never from arbitrary zero constants.
`;

const CPP_M1_MD = `
## 1. RAII: Resource Acquisition Is Initialization

Manual \`new\` and \`delete\` pairs fail consistently across real engineering codebases: an early \`return\`, a \`break\`, or a thrown exception bypasses manual \`delete\` calls and permanently leaks heap buffers, open sockets, or file locks.

C++ solves resource cleanup structurally via **RAII (Resource Acquisition Is Initialization)**: acquire ownership inside a constructor (\`make_unique\`, \`std::lock_guard\`, \`std::vector\`) and release ownership automatically inside its destructor \`~Class()\`. Because C++ guarantees destructors run on EVERY stack frame exit path — normal return OR exception stack unwinding — resource leaks become structurally impossible when following the **Rule of Zero**.

## 2. Smart Pointer Ownership Taxonomy

| Pointer Type | Copying? | Ownership Model | Extra Cost Over Raw \`T*\` | Common Pitfall |
| :--- | :--- | :--- | :--- | :--- |
| \`std::unique_ptr<T>\` | Deleted (\`std::move\` only) | Strict single owner | **0 bytes & 0 cycles** | Accessing after \`std::move\` (now \`nullptr\`) |
| \`std::shared_ptr<T>\` | Yes (atomic refcount) | Shared reference-counted | Control block + atomic RMW | Parent/child cycles keep refcount >= 1 forever! |
| \`std::weak_ptr<T>\` | Yes (\`.lock() -> shared_ptr\`) | Non-owning observer | Weak control count | Breaks cyclic references safely |
| \`const T&\` / \`T*\` | Borrowed only | Non-owning view | Zero allocation | Never outlive pointed object (no local ref returns!) |

## 3. Never Return References to Local Stack Variables

\`\`\`cpp
// UNDEFINED BEHAVIOR (Dangling Reference!):
// const std::string& bad_name() { std::string tmp = "temp"; return tmp; }

// SAFE (Return by value -> NRVO / move construction):
#include <iostream>
#include <memory>
#include <string>

struct Resource {
    std::string label;
    explicit Resource(std::string l) : label(std::move(l)) {
        std::cout << "acquire:" << label << "\\n";
    }
    ~Resource() {
        std::cout << "release:" << label << "\\n";
    }
};

int main() {
    auto owner = std::make_unique<Resource>("db-conn");
    auto next_owner = std::move(owner);
    std::cout << "owner_null:" << (owner == nullptr ? "true" : "false") << "\\n";
    return 0;  // release:db-conn runs automatically on scope exit
}
\`\`\`

Notice that \`std::unique_ptr\` explicitly deletes copy assignment (\`auto b = owner;\` will NOT compile). You must express ownership handoff explicitly with \`std::move(owner)\`, which atomically transfers the pointer to \`next_owner\` and resets \`owner\` cleanly to \`nullptr\`.

## 4. Breaking Reference Cycles & Rule of Zero Architecture

While \`std::shared_ptr\` simplifies shared lifetimes across concurrent tasks or graph nodes, mutual ownership edges (\`parent->child\` AND \`child->parent\` both using \`shared_ptr\`) keep atomic reference counts permanently at \`>= 1\` even after external handles leave scope—producing silent heap leaks! Break back-edges cleanly using \`std::weak_ptr<T>\`, then call \`if (auto locked = parent.lock()) { ... }\` to upgrade safely inside short read blocks.

### Rule of Zero vs Rule of Five Checklist
- **Rule of Zero (Default Goal)**: Compose classes strictly from standard RAII members (\`std::string\`, \`std::vector\`, \`std::unique_ptr\`). You write ZERO destructors, ZERO copy constructors, and ZERO move assignment operators—the compiler generates all five safely and optimally!
- **Custom Mutex & File Guards**: Never unlock a \`std::mutex\` manually; bind \`std::scoped_lock lock(mtx);\` so stack unwinding unlocks deterministically even when mid-function logic throws.
- **Avoid Raw \`new\` / \`delete\`**: Prefer \`std::make_unique<T>(...)\` and \`std::make_shared<T>(...)\` so allocation and ownership construction execute in one exception-safe expression.
`;

const CPP_M2_MD = `
## 1. Expressive Computation With \`<algorithm>\`

Writing raw nested index loops invites off-by-one indexing bugs and hides algorithmic intent. Modern C++20 \`<algorithm>\` provides tested O(n) and O(n log n) primitives (\`std::sort\`, \`std::lower_bound\`, \`std::partition\`, \`std::accumulate\`) accepting clean zero-overhead lambda predicates.

## 2. Strict Weak Ordering & Comparator Undefined Behavior

Every comparator predicate \`comp(a, b)\` passed to \`std::sort\` MUST satisfy **Strict Weak Ordering** — in particular **irreflexivity**: \`comp(x, x)\` MUST ALWAYS evaluate \`false\`!

- **Safe Comparator**: \`return a.first != b.first ? a.first < b.first : a.second < b.second;\`
- **Broken Comparator**: \`return a.first <= b.first;\` — when comparing equal values \`(5, 5)\`, \`<=\` returns \`true\`, corrupting partition invariants inside quicksort/introsort loops and triggering out-of-bounds reads in optimized builds!

\`\`\`cpp
#include <algorithm>
#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::vector<std::pair<int, int>> ivs{{5, 8}, {1, 3}, {2, 6}, {8, 10}};
    std::sort(ivs.begin(), ivs.end(), [](const auto& a, const auto& b) {
        return a.first != b.first ? a.first < b.first : a.second < b.second;
    });
    for (const auto& [s, e] : ivs) {
        std::cout << "[" << s << ", " << e << "]\\n";
    }
}
\`\`\`

## 3. Iterator & Reference Invalidation During Vector Growth

Calling \`vec.push_back(x)\` when \`vec.size() == vec.capacity()\` allocates a brand-new contiguous heap array (typically 1.5x–2x larger), moves/copies existing elements across, and **frees the old buffer**. Any raw pointers, iterators, or \`const T&\` references previously pointing into \`vec\` instantly become **dangling references (Undefined Behavior)**! Either pre-allocate capacity upfront via \`vec.reserve(n)\` or index via integer offsets rather than holding element pointers across mutations.

## 4. Binary Search Primitives: \`std::lower_bound\` & \`std::upper_bound\`

Rather than re-implementing fragile off-by-one binary search loops manually, C++ \`<algorithm>\` supplies rock-solid O(log n) sorted range queries:
- **\`std::lower_bound(begin, end, val)\`**: Returns iterator to the **first element \`>= val\`**.
- **\`std::upper_bound(begin, end, val)\`**: Returns iterator to the **first element \`> val\`**.
- Notice \`upper_bound - lower_bound\` counts exact occurrences of \`val\` in a sorted vector in **O(log n)**! Always verify \`it != vec.end()\` before dereferencing \`*it\`!

\`\`\`cpp
#include <algorithm>
#include <iostream>
#include <vector>

int main() {
    std::vector<int> scores{10, 20, 20, 20, 35, 50};
    auto lo = std::lower_bound(scores.begin(), scores.end(), 20);
    auto hi = std::upper_bound(scores.begin(), scores.end(), 20);
    std::cout << "Count of 20: " << (hi - lo) << " first_idx: " << (lo - scores.begin()) << "\\n";
    // Output: Count of 20: 3 first_idx: 1
}
\`\`\`

### Container & Iterator Safety Rules
1. Use \`unordered_map\` for O(1) expected lookups and \`map\` when sorted key traversal or \`lower_bound\` range scans are needed.
2. Call \`reserve(n)\` before pushing \`n\` elements into \`vector\` or \`unordered_map\` to avoid repeated reallocations and bucket rehashes.
3. Never erase elements from a container while incrementing a stale iterator blindly—capture \`it = vec.erase(it)\` or use C++20 \`std::erase_if\`.

## 5. Custom Struct Hashing & Associative Lookup Guarantees

When storing composite structs or \`std::pair<int, int>\` inside \`std::unordered_map\`, the standard library provides NO default \`std::hash<std::pair<int, int>>\`. Either use ordered \`std::map\` (which derives lexicographic ordering from \`operator<\` automatically in O(log n) worst-case time without hash collisions), OR define a deterministic functor combining 64-bit hashes via bit shifting: \`h1 ^ (h2 * 0x9e3779b97f4a7c15ULL)\`. Notice also the critical pitfall with \`unordered_map::operator[]\`: calling \`counts[missing_key]\` silently **inserts** a zero-initialized value! Always check \`if (auto it = counts.find(key); it != counts.end())\` during read-only inspection passes so memory never swells with phantom default keys.
`;

function buildSqlCourse() {
  return {
    id: 'sql-design',
    slug: 'sql-relational-design',
    title: 'SQL & Relational Query Design',
    track: 'SQL & Data',
    category: 'Databases & SQL',
    level: 'Beginner',
    description:
      'Complete relational SQL mastery from scratch (adapted from PostgreSQL Official Documentation Part I & II): schemas & constraints, three-valued NULL logic, INNER vs LEFT JOINs, execution order, HAVING, CTEs, window ranking functions, B-Tree indexes, SQLite labs, flashcards, and timed exam.',
    estimatedHours: 14,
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
      kicker: 'SCHEMAS · JOINS · WINDOWING',
      headline: 'Database Management Systems',
      codeSnippet: 'SQL + Windowing',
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
        title: 'Relational Schemas, Filtering & Sorting',
        summary: 'Tables, keys, constraints, three-valued NULL rules, COALESCE, and deterministic sorting.',
        items: [
          { id: 'sql-m0-notes', type: 'notes', title: 'From Scratch: Tables, Keys, Constraints & NULL Logic', readMins: 10, markdown: SQL_M0_MD.trim() },
          {
            id: 'sql-m0-quiz',
            type: 'quiz',
            title: 'Schema & NULL Logic Quiz',
            passScore: 75,
            questions: [
              { id: 'sql-q0', prompt: 'Why does `SELECT * FROM users WHERE deleted_at = NULL;` return zero rows?', options: ['SQL evaluates `value = NULL` as `UNKNOWN`, never `TRUE`', '`NULL` equals `""`', 'Missing `ORDER BY`', 'WHERE rejects strings'], correctIndex: 0, explanation: 'Use `IS NULL` / `IS NOT NULL` for three-valued null checks.' },
              { id: 'sql-q0b', prompt: 'What does `COALESCE(bonus, 0)` return when `bonus` is `NULL`?', options: ['`NULL`', '`0`', '`-1`', '`Error`'], correctIndex: 1, explanation: '`COALESCE` outputs its first non-null parameter.' },
              { id: 'sql-q0c', prompt: 'What does `PRIMARY KEY` enforce automatically?', options: ['Unique + Non-Null identity plus fast index lookup', 'Nullable duplicates', 'Auto-sort without ORDER BY', 'Only text strings'], correctIndex: 0, explanation: 'Guarantees entity uniqueness and non-nullability.' },
              { id: 'sql-q0d', prompt: 'Why add a secondary tie-breaker column inside `ORDER BY price DESC, id ASC`?', options: ['Guarantees deterministic output order when prices tie', 'Prevents NULL values', 'Disables PRIMARY KEY', 'Executes before WHERE'], correctIndex: 0, explanation: 'Unordered ties otherwise vary across physical storage scans.' },
              { id: 'sql-q0e', prompt: 'Given `rating` is `NULL`, what does `CHECK (rating >= 0)` evaluate to?', options: ['Fails constraint', 'Passes unless `NOT NULL` is also specified', 'Converts NULL to 0', 'Deletes row'], correctIndex: 1, explanation: 'CHECK constraints only reject rows evaluating to strictly FALSE.' },
            ],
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
        title: 'Joins, Aggregations & Window Functions',
        summary: 'Execution pipeline order, LEFT JOIN NULL hazards, GROUP BY vs HAVING, and ranking windows.',
        items: [
          {
            id: 'sql-m1-notes',
            type: 'notes',
            title: 'SQL Execution Order, LEFT JOINs & Windowing Mechanics',
            readMins: 14,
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
          {
            id: 'sql-m1-quiz',
            type: 'quiz',
            title: 'Concept Check: Joins, Grouping & Windows',
            passScore: 75,
            questions: [
              { id: 'sql-q1', prompt: 'Which clause filters rows BEFORE `GROUP BY` forms buckets?', options: ['HAVING', 'WHERE', 'ORDER BY', 'OVER'], correctIndex: 1, explanation: '`WHERE` executes prior to grouping.' },
              { id: 'sql-q2', prompt: 'Why does `LEFT JOIN employees e ON ... WHERE e.salary > 50000` drop empty departments?', options: ['Treated as CROSS JOIN', 'Unmatched rows carry `e.salary = NULL`, failing `WHERE` comparison', 'GROUP BY missing', 'Takes 1st row'], correctIndex: 1, explanation: 'Right-table filter should sit inside `ON`.' },
              { id: 'sql-q3', prompt: 'How many rows does `SELECT name, SUM(salary) OVER (PARTITION BY dept_id) FROM employees` emit on 12 employees across 3 depts?', options: ['3 rows', '12 rows', '1 row', '36 rows'], correctIndex: 1, explanation: 'Windowing computes across partitions without collapsing base rows.' },
              { id: 'sql-q4', prompt: 'After 2-way tie for rank 1, next rank from `RANK() OVER (...)`?', options: ['1', '2', '3', 'NULL'], correctIndex: 2, explanation: '`RANK` leaves gap (`1, 1, 3`) unlike `DENSE_RANK` (`1, 1, 2`).' },
              { id: 'sql-q5-m1', prompt: 'Difference between `COUNT(*)` and `COUNT(email)`?', options: ['`COUNT(*)` counts every row; `COUNT(email)` excludes `email IS NULL`', 'Both ignore nulls', '`COUNT(*)` fails without `WHERE`', 'Identical'], correctIndex: 0, explanation: '`COUNT(col)` skips nulls inside that column.' },
            ],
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
        title: 'CTEs, Top-N Per Group & Indexes',
        summary: 'Readable multi-step WITH CTE pipelines, ROW_NUMBER() filtering, and selective composite B-Tree indexing.',
        items: [
          { id: 'sql-m2-notes', type: 'notes', title: 'WITH CTEs, Conditional CASE & B-Tree Indexing', readMins: 11, markdown: SQL_M2_MD.trim() },
          {
            id: 'sql-m2-quiz',
            type: 'quiz',
            title: 'CTEs & Query Performance Quiz',
            passScore: 75,
            questions: [
              { id: 'sql-q-m2-1', prompt: 'Why wrap `ROW_NUMBER() OVER (...)` in a `WITH ranked AS (...)` CTE before filtering `WHERE rn = 1`?', options: ['Window functions run in Stage 5 (`SELECT`) after Stage 2 (`WHERE`)', 'SQLite lacks `WHERE` in single queries', 'Subqueries disallow ints', 'Indexes require CTEs'], correctIndex: 0, explanation: 'Materializing `rn` lets an outer `WHERE` filter on window rank.' },
              { id: 'sql-q-m2-2', prompt: 'Fastest way to combine two disjoint non-overlapping subsets?', options: ['`UNION ALL`', '`UNION`', '`INTERSECT`', '`CROSS JOIN`'], correctIndex: 0, explanation: '`UNION ALL` avoids expensive duplicate-elimination sorting/hashing.' },
              { id: 'sql-q-m2-3', prompt: 'Column order in composite index for `WHERE status = "paid" AND created_at >= "2026-01-01"`?', options: ['`(created_at, status)`', '`(status, created_at)` — equality filter before range filter', 'Single column `id`', 'Random order'], correctIndex: 1, explanation: 'Equality prefix pins one contiguous `status` slice where timestamps stay sorted.' },
              { id: 'sql-q-m2-4', prompt: 'How compute conditional category counts in one table scan?', options: ['`SUM(CASE WHEN cond THEN 1 ELSE 0 END)`', 'Run 5 separate SELECT queries', 'Use `CROSS JOIN`', 'Delete rows'], correctIndex: 0, explanation: 'Conditional `CASE WHEN` avoids redundant scans.' },
              { id: 'sql-q-m2-5', prompt: 'Which command reveals whether SQLite scans the full table or uses a B-Tree index?', options: ['`EXPLAIN QUERY PLAN`', '`DESCRIBE`', '`PRAGMA SORT`', '`SELECT COUNT(*)`'], correctIndex: 0, explanation: 'Inspects `SCAN` vs `SEARCH ... USING INDEX` plan decisions.' },
            ],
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
        id: 'sql-m3',
        title: 'Quick SQL Revision & Final Exam',
        summary: 'Execution pipeline cheat sheet, join matrix, flashcards, and Final Exam.',
        items: [
          {
            id: 'sql-m3-rev',
            type: 'revision',
            title: 'Quick Revision: SQL Pipeline, Joins & Windowing Sheet',
            estimatedMins: 8,
            summaryPoints: [
              'Execution order: `FROM/JOIN` -> `WHERE` -> `GROUP BY` -> `HAVING` -> `SELECT` (windows) -> `ORDER BY` -> `LIMIT`.',
              '`col IS NULL` checks nulls; `COALESCE` supplies defaults.',
              'Put right-table filters in `LEFT JOIN ... ON` rather than `WHERE`.',
            ],
            referenceTables: [
              {
                id: 'sql-rank-tbl',
                title: 'Window Ranking Comparison (Ties: 90, 90, 80)',
                headers: ['Function', 'Ranks', 'Gaps?'],
                rows: [
                  ['`ROW_NUMBER()`', '1, 2, 3', 'Distinct sequential'],
                  ['`RANK()`', '1, 1, 3', 'Yes'],
                  ['`DENSE_RANK()`', '1, 1, 2', 'No gaps'],
                ],
              },
            ],
            commonMistakes: [
              { mistake: 'Filtering window alias inside `WHERE`', whyItFails: '`WHERE` precedes `SELECT` windowing.', fix: 'Wrap inside `WITH cte AS (...)`.' },
              { mistake: 'Comparing `col = NULL`', whyItFails: 'Returns UNKNOWN (excluded by `WHERE`).', fix: 'Use `IS NULL` or `IS NOT NULL`.' },
            ],
            flashcards: [
              { id: 'sql-fc-1', topicTag: 'Order', front: 'Why can `HAVING COUNT(*) > 2` work while `WHERE COUNT(*) > 2` fails?', back: '`WHERE` precedes grouping; `HAVING` runs on formed groups.' },
              { id: 'sql-fc-2', topicTag: 'Joins', front: 'How can `WHERE right.col = "X"` break a `LEFT JOIN`?', back: 'Rejects unmatched NULL right rows, reverting to INNER JOIN.' },
              { id: 'sql-fc-3', topicTag: 'Aggregates', front: 'Difference between `COUNT(*)` and `COUNT(col)`?', back: '`COUNT(*)` includes nulls; `COUNT(col)` counts non-null values.' },
              { id: 'sql-fc-4', topicTag: 'Windows', front: 'Ranks on `100, 100, 80` for `RANK()` vs `DENSE_RANK()`?', back: '`RANK` gives `1, 1, 3`; `DENSE_RANK` gives `1, 1, 2`.' },
            ],
          },
          {
            id: 'sql-m3-exam',
            type: 'exam',
            title: 'Final Certification Exam: Relational SQL Design',
            durationMins: 22,
            passScore: 75,
            questions: [
              { id: 'sql-fe-1', prompt: 'Clause evaluated FIRST logically?', options: ['`SELECT`', '`WHERE`', '`FROM / JOIN`', '`ORDER BY`'], correctIndex: 2, explanation: 'Builds base tuples first.' },
              { id: 'sql-fe-2', prompt: 'Ranks from `DENSE_RANK()` on `[100, 100, 75]`?', options: ['1, 2, 3', '1, 1, 3', '1, 1, 2', '1, 2, 2'], correctIndex: 2, explanation: 'No rank gaps after ties.' },
              { id: 'sql-fe-3', prompt: 'Where put `e.active = 1` when preserving empty departments in `LEFT JOIN`?', options: ['Inside `ON` predicate', 'Inside `WHERE`', 'Inside `ORDER BY`', 'Inside `HAVING`'], correctIndex: 0, explanation: '`ON` keeps unmatched left rows.' },
              { id: 'sql-fe-4', prompt: 'Why use a CTE before filtering `rn <= 3`?', options: ['Windowing executes after `WHERE`', 'CTEs skip sorting', 'SQLite bans integers in `WHERE`', '`LIMIT` groups partitions'], correctIndex: 0, explanation: 'Outer query filters computed window alias cleanly.' },
              { id: 'sql-fe-5', prompt: 'What does `COALESCE(NULL, NULL, "Fallback")` return?', options: ['`NULL`', '`"Fallback"`', '`0`', '`Error`'], correctIndex: 1, explanation: 'Returns first non-null expression.' },
              { id: 'sql-fe-6', prompt: 'What happens to `col = NULL` in SQL `WHERE`?', options: ['True for empty strings', 'Evaluates UNKNOWN -> excluded cleanly', 'Throws error', 'Matches zeros'], correctIndex: 1, explanation: 'Use `IS NULL` explicitly.' },
              { id: 'sql-fe-7', prompt: 'Better union operator when duplicates cannot occur cleanly across subsets?', options: ['`UNION`', '`UNION ALL`', '`FULL JOIN`', '`EXCEPT`'], correctIndex: 1, explanation: 'Skips duplicate deduplication sort/hash overhead.' },
              { id: 'sql-fe-8', prompt: 'Does `GROUP BY` collapse input rows?', options: ['Yes — emits 1 row per group', 'No — keeps N rows like windows', 'Only when `HAVING` exists', 'Never'], correctIndex: 0, explanation: 'Groups fold into single aggregated buckets.' },
              { id: 'sql-fe-9', prompt: 'Where place `eq_col` vs `range_col` in composite index for `WHERE eq_col = 1 AND range_col > 5`?', options: ['`(range_col, eq_col)`', '`(eq_col, range_col)`', 'Only index `range_col`', 'Reverse sort order'], correctIndex: 1, explanation: 'Equality keys precede range filters in B-Trees.' },
              { id: 'sql-fe-10', prompt: 'Why specify secondary tie columns in `ORDER BY`?', options: ['Ensures deterministic ordering across tied values', 'Avoids `SELECT *`', 'Speeds `INSERT`', 'Disables nulls'], correctIndex: 0, explanation: 'Prevents arbitrary physical tie ordering.' },
            ],
          },
        ],
      },
    ],
  };
}

function buildCppCourse() {
  return {
    id: 'cpp-systems',
    slug: 'modern-cpp-systems',
    title: 'Modern C++ Systems & Memory Safety',
    track: 'Systems & C++',
    category: 'Systems & C++',
    level: 'Intermediate',
    description:
      'Complete C++20 systems programming track adapted from LearnCpp & C++ Core Guidelines (MIT): stack vs heap layout, value semantics, const borrowing, RAII smart pointers, move semantics, `<algorithm>`, undefined behavior traps, C++20 labs, flashcards, and timed exam.',
    estimatedHours: 16,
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
      kicker: 'RAII · POINTERS · MOVE SEMANTICS',
      headline: 'Modern C++20 Systems',
      codeSnippet: 'CppCoreGuidelines',
      motif: 'cpp',
    },
    attribution: {
      sourceName: 'Adapted from isocpp/CppCoreGuidelines & LearnCpp Patterns',
      sourceUrl: 'https://github.com/isocpp/CppCoreGuidelines',
      license: 'MIT License',
    },
    modules: [
      {
        id: 'cpp-m0',
        title: 'Value Semantics, Stack vs Heap & Span Safety',
        summary: 'Stack frames, fixed-width ints, zero-copy `const&` parameters, and overflow-safe accumulation.',
        items: [
          { id: 'cpp-m0-notes', type: 'notes', title: 'From Scratch: Stack Frames, Value Semantics & STL Vectors', readMins: 11, markdown: CPP_M0_MD.trim() },
          {
            id: 'cpp-m0-quiz',
            type: 'quiz',
            title: 'Stack, Types & References Quiz',
            passScore: 75,
            questions: [
              { id: 'cpp-q0-1', prompt: 'When do stack-allocated C++ objects call their destructors?', options: ['Random background GC cycles', 'Deterministically on scope exit in reverse construction order (LIFO)', 'Only at `std::exit`', 'When `malloc` runs'], correctIndex: 1, explanation: 'Deterministic scope unwind is the core pillar of C++.' },
              { id: 'cpp-q0-2', prompt: 'What does `auto copy = my_vec;` do when `my_vec` is `std::vector<int>`?', options: ['Aliases same buffer', 'Deep-copies elements on heap', 'Moves pointers leaving `my_vec` empty', 'Fails compile'], correctIndex: 1, explanation: 'C++ value semantics copy container elements unless `&` or `std::move` is explicit.' },
              { id: 'cpp-q0-3', prompt: 'Why pick `int64_t` for cumulative financial totals?', options: ['32-bit signed `int` overflows around `2.14e9` causing UB', '`int64_t` prints faster', 'Standard forbids 32-bit math in loops', '`vector` only stores 64-bit types'], correctIndex: 0, explanation: 'Prevents signed overflow UB cleanly.' },
              { id: 'cpp-q0-4', prompt: 'Bug when initializing `long long best = 0;` for array max?', options: ['Fails if all inputs are negative', 'Exceeds stack', 'Fails compile', 'Skips odd indices'], correctIndex: 0, explanation: 'Seed from `nums[0]` cleanly instead of `0`.' },
              { id: 'cpp-q0-5', prompt: 'Pass `const std::vector<int>&` vs pass-by-value `std::vector<int>`: difference?', options: ['`const&` borrows read-only with zero heap allocation copy', 'Pass-by-value avoids heap', '`const&` frees memory early', 'No difference'], correctIndex: 0, explanation: 'Const reference avoids cloning buffers.' },
            ],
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
        title: 'RAII, Smart Pointers & Memory Safety',
        summary: 'Deterministic destructors, exclusive `std::unique_ptr`, cyclic-safe `weak_ptr`, and move handoffs.',
        items: [
          { id: 'cpp-m1-notes', type: 'notes', title: 'RAII, Smart Pointers & Deterministic Destructor Order', readMins: 13, markdown: CPP_M1_MD.trim() },
          {
            id: 'cpp-m1-quiz',
            type: 'quiz',
            title: 'Concept Check: References, Ownership & Lifetimes',
            passScore: 75,
            questions: [
              { id: 'cpp-q1', prompt: 'What happens compiling `std::unique_ptr<int> b = a;`?', options: ['Shared count becomes 2', 'Compilation fails: copy constructor deleted on `unique_ptr`', 'Silently sets `a = nullptr`', 'Clones heap memory'], correctIndex: 1, explanation: 'Use `std::move(a)` explicitly to transfer unique ownership.' },
              { id: 'cpp-q2', prompt: 'State of `p1` after `auto p2 = std::move(p1);`?', codeSnippet: { language: 'cpp', code: 'auto p1 = std::make_unique<int>(42);\nauto p2 = std::move(p1);' }, options: ['`p1` is `nullptr`, `p2` owns `42`', '`p1` keeps `42`', '`42` freed', 'Accessing `*p2` UB'], correctIndex: 0, explanation: 'Moves underlying pointer into `p2` and nulls `p1`.' },
              { id: 'cpp-q3', prompt: 'Why pair `std::weak_ptr` with `std::shared_ptr` in cycles?', options: ['Pointer math', 'Breaks strong reference cycles preventing permanent memory leaks', 'Skips atomics', 'Bypasses const'], correctIndex: 1, explanation: 'Weak count does not hold referenced objects alive.' },
              { id: 'cpp-q4', prompt: 'Best signature inspecting `std::vector<int>` without copies or taking ownership?', options: ['`std::vector<int> v`', '`const std::vector<int>& v`', '`unique_ptr<vector<int>>`', '`vector<int>*&&`'], correctIndex: 1, explanation: 'Read-only borrow with zero heap copies.' },
              { id: 'cpp-q5-m1', prompt: 'Why does returning `std::string&` bound to local stack variable fail dangerously?', options: ['Stack frame unwinds on return leaving dangling reference (UB)', 'Strings disallow `&`', 'Copies twice', 'Memory aligns wrongly'], correctIndex: 0, explanation: 'Local storage frees immediately when returning.' },
            ],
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
        id: 'cpp-m2',
        title: 'STL Algorithms, Lambdas & Interval Merging',
        summary: 'Using `<algorithm>`, strict weak ordering lambdas, and avoiding vector reallocation UB.',
        items: [
          { id: 'cpp-m2-notes', type: 'notes', title: 'STL Sorting, Strict Weak Ordering & Iterator Safety', readMins: 10, markdown: CPP_M2_MD.trim() },
          {
            id: 'cpp-m2-quiz',
            type: 'quiz',
            title: 'STL Algorithms & UB Defense Check',
            passScore: 75,
            questions: [
              { id: 'cpp-q-m2-1', prompt: 'Why does returning `a.start <= b.start` in a `std::sort` comparator invoke UB?', options: ['Violates strict weak ordering irreflexivity (`comp(x,x)` must be `false`)', 'C++ forbids lambdas inside sort', 'Always reverses arrays', 'Requires global pointer'], correctIndex: 0, explanation: 'Always write strict `<`.' },
              { id: 'cpp-q-m2-2', prompt: 'What happens to `&vec[0]` if `vec.push_back(x)` triggers capacity growth?', options: ['Stays untouched', 'Becomes dangling reference pointing to freed heap memory (UB)', 'Updates automatically', 'Compiles cleanly cleanly safe'], correctIndex: 1, explanation: 'Reallocation frees old vector storage.' },
              { id: 'cpp-q-m2-3', prompt: 'How skip multiple reallocations when pushing `n` known elements?', options: ['Call `vec.reserve(n)` beforehand', 'Call `vec.shrink_to_fit()` each iteration', 'Use `new` raw pointers', 'Pass by value'], correctIndex: 0, explanation: '`reserve(n)` allocates needed heap capacity upfront.' },
              { id: 'cpp-q-m2-4', prompt: 'When merging sorted intervals `[a,b]` and `[c,d]` with `c <= b`, new end becomes?', options: ['`b` always', '`std::max(b, d)` (handles `[1,10]` containing `[2,4]`)', '`d` always', '`a + d`'], correctIndex: 1, explanation: 'Inner enclosed intervals must not shrink prior end `b`!' },
              { id: 'cpp-q-m2-5', prompt: 'Complexities of sorting `n` pairs + merging overlapping pass?', options: ['O(n^2)', 'O(n log n)', 'O(log n)', 'O(1)'], correctIndex: 1, explanation: '`std::sort` dominates at O(n log n) plus O(n) linear scan.' },
            ],
          },
          {
            id: 'cpp-m2-lab',
            type: 'lab',
            title: 'Lab 3: Sort & Merge Overlapping Intervals',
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
        id: 'cpp-m3',
        title: 'Quick C++ Systems Revision & Final Exam',
        summary: 'RAII & UB checklist, parameter passing table, flashcards, and timed Final Exam.',
        items: [
          {
            id: 'cpp-m3-rev',
            type: 'revision',
            title: 'Quick Revision: Modern C++ Safety & STL Sheet',
            estimatedMins: 9,
            summaryPoints: [
              'Use `const T&` for read-only container borrows; `std::unique_ptr` + `std::move` for exclusive heap ownership.',
              'Break `shared_ptr` cycles using `weak_ptr`.',
              'Enforce strict `<` in `std::sort` comparators and never return references to local stack variables.',
            ],
            referenceTables: [
              {
                id: 'cpp-ub-tbl',
                title: 'Undefined Behavior Traps & C++20 Replacements',
                headers: ['Trap', 'Result', 'Safe Fix'],
                rows: [
                  ['Manual `new`/`delete`', 'Leaks on exception', '`std::make_unique` / `std::vector`'],
                  ['Dangling local ref', 'Reads freed stack frame', 'Return by value'],
                  ['Comparator `<=`', 'Sort crashes / OOB reads', 'Strict `<`'],
                ],
              },
            ],
            commonMistakes: [
              { mistake: 'Copying `std::unique_ptr<T> b = a;`', whyItFails: 'Copy constructor intentionally deleted.', fix: 'Use `std::move(a)` explicitly.' },
            ],
            flashcards: [
              { id: 'cpp-fc-1', topicTag: 'Overhead', front: 'Extra RAM/CPU cost of default `std::unique_ptr<T>` over raw `T*`?', back: 'Zero extra bytes and zero extra runtime cost.' },
              { id: 'cpp-fc-2', topicTag: 'Lifetimes', front: 'Destructor order for stack locals?', back: 'Exact reverse order of declaration (LIFO).' },
              { id: 'cpp-fc-3', topicTag: 'Sort', front: 'What property MUST `std::sort` comparators satisfy?', back: 'Strict Weak Ordering (`comp(x, x)` must be `false`).' },
              { id: 'cpp-fc-4', topicTag: 'Graphs', front: 'How prevent parent-child `shared_ptr` leaks?', back: 'Store child->parent back-link as `std::weak_ptr`.' },
            ],
          },
          {
            id: 'cpp-m3-exam',
            type: 'exam',
            title: 'Final Certification Exam: Modern C++20 Systems',
            durationMins: 22,
            passScore: 75,
            questions: [
              { id: 'cpp-fe-1', prompt: 'Zero-copy read-only parameter for `std::vector<int>`?', options: ['`vector<int> v`', '`const vector<int>& v`', '`unique_ptr<vector<int>>`', '`vector<int>&&`'], correctIndex: 1, explanation: 'Borrows without heap copy.' },
              { id: 'cpp-fe-2', prompt: 'State of `p` after `auto q = std::move(p);`?', options: ['`p == nullptr`, `q` owns resource', 'Both own resource', 'Freed immediately', 'Compile error'], correctIndex: 0, explanation: 'Exclusive ownership moves cleanly.' },
              { id: 'cpp-fe-3', prompt: 'Why avoid `best = 0` initializing running max?', options: ['Wrong answer on all-negative inputs', '32-bit overflow', 'Illegal in C++20', 'Slower loop'], correctIndex: 0, explanation: 'Seed from `nums[0]`.' },
              { id: 'cpp-fe-4', prompt: 'Risk holding `&vec[0]` across `vec.push_back(x)`?', options: ['Auto-updated', 'Reallocation creates dangling UB reference', 'Throws cleanly', 'No risk'], correctIndex: 1, explanation: 'Realloc frees old buffer.' },
              { id: 'cpp-fe-5', prompt: 'Why use `std::make_unique<T>()` rather than raw `new T()`?', options: ['Exception-safe and concise ownership from construction', 'Runs on GPU', 'Disables destructors', 'Bypasses alignment'], correctIndex: 0, explanation: 'Eliminates naked `new` leak windows.' },
              { id: 'cpp-fe-6', prompt: 'Effect of comparator `<=` in `std::sort`?', options: ['Valid', 'Violates strict weak ordering (UB)', 'Faster sort', 'Sorts descending'], correctIndex: 1, explanation: 'Strict `<` is mandatory.' },
              { id: 'cpp-fe-7', prompt: 'Role of `std::weak_ptr::lock()`?', options: ['Allocates copy', 'Safely produces temporary `shared_ptr` if resource still alive', 'Deletes object immediately', 'Locks CPU thread'], correctIndex: 1, explanation: 'Prevents use-after-free checks cleanly.' },
              { id: 'cpp-fe-8', prompt: 'How prevent vector heap reallocations across `n` pushes?', options: ['`vec.reserve(n)`', '`vec.clear()`', '`vec.shrink_to_fit()`', '`std::move(vec)`'], correctIndex: 0, explanation: 'Pre-reserves contiguous storage upfront.' },
              { id: 'cpp-fe-9', prompt: 'Lifetime of local `Resource r;` inside scope `{ ... }` when an exception is thrown?', options: ['Leaked', '`~Resource()` runs cleanly during stack unwinding', 'Deferred to OS shutdown', 'Copied globally'], correctIndex: 1, explanation: 'C++ unwinds stack objects invoking destructors deterministically.' },
              { id: 'cpp-fe-10', prompt: 'Safe return pattern for building a new string inside helper function?', options: ['`const std::string&` to local', '`std::string` by value (NRVO/move)', '`char*` stack buffer', '`void*`'], correctIndex: 1, explanation: 'Return-value optimization moves ownership zero-cost cleanly.' },
            ],
          },
        ],
      },
    ],
  };
}

for (const [fn, data] of [
  ['sql-relational-design.json', buildSqlCourse()],
  ['modern-cpp-systems.json', buildCppCourse()],
]) {
  const out = path.join(OUT_DIR, fn);
  fs.writeFileSync(out, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Built public/courses/${fn}: ${data.modules.length} modules, ${data.modules.flatMap((m) => m.items).length} items`);
}
