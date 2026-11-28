## 1. The Actual Logical Execution Order vs Written SQL Syntax

SQL reads top-to-bottom starting with `SELECT ...`, **YET the SQL engine NEVER executes `SELECT` first!** Understanding true **Logical Evaluation Pipeline** turns dozens of baffling syntax errors and silent join bugs into obvious logic:

| Stage | Clause | Relational Input -> Output Transformation | Crucial Visibility & Optimization Rule |
| :--- | :--- | :--- | :--- |
| **1** | **`FROM` / `JOIN`** | Combines relations via Cartesian + `ON` match filters | Filters placed on optional right table belong here inside `LEFT JOIN ... ON`! |
| **2** | **`WHERE`** | Filters individual rows before grouping | **CANNOT reference `SELECT` aliases, aggregates, or window functions!** Shrinking rows early here cuts Stage 3–4 cost drastically! |
| **3** | **`GROUP BY` + Aggregates** | Collapses rows per grouping key (`COUNT`, `SUM`, `AVG`) | All non-aggregated projected cols MUST appear in `GROUP BY` or depend functionally on grouped PK! |
| **4** | **`HAVING`** | Filters collapsed groups by aggregate values (`SUM > 1000`) | Put row-level filters inside `WHERE` (Stage 2!), reserving `HAVING` strictly for group-level predicates! |
| **5** | **`WINDOW` (`OVER (...)`) & `SELECT`** | Evaluates partition/frame analytics WITHOUT collapsing rows, then computes projection expressions | Cannot filter window results in Stage 2 `WHERE`! Wrap inside a CTE (`WITH`) to filter computed ranks! |
| **6** | **`DISTINCT`** | Deduplicates projected tuples | Runs AFTER expressions compute |
| **7** | **`ORDER BY`** | Sorts surviving rows (**aliases created in Stage 5 ARE visible here!**) | In PostgreSQL, **`DESC` places `NULL` values FIRST unless `NULLS LAST` is specified!** |
| **8** | **`LIMIT` / `OFFSET` / `FETCH`** | Slices final paginated window (`WITH TIES` optional) | Use **Keyset Pagination** `(created_at, id) < ($ts, $id)` instead of slow deep `OFFSET`! |

## 2. Subtle Join Pitfalls: LEFT JOIN Traps, Self-Joins & Join Fan-Out

### Trap 1: Filtering Right Table Inside `WHERE` Silences `LEFT JOIN` Into `INNER JOIN`!
Suppose `departments LEFT JOIN employees ON e.dept_id = d.id` preserves `Research` (which currently has `0` employees). Writing **`WHERE e.active = 1`** afterward rejects `Research` because for unmatched left rows, `e.active` is **`NULL`** and `NULL = 1` evaluates to `UNKNOWN`!
- **Exact Fix**: Move optional child filters straight inside the `JOIN` predicate:
  `LEFT JOIN employees e ON e.dept_id = d.id AND e.active = 1`!
  Notice also why `COUNT(e.id)` returns **`0`** for empty `Research` while `COUNT(*)` falsely returns **`1`** (counting the NULL-padded unmatched row)!

### Trap 2: Missing Join Predicates (`CROSS JOIN`) & Two-Child Join Fan-Out (Chasm Trap)
Suppose an order `orders(id=1)` has **3 `order_items`** and **2 `order_payments`**. Joining `orders` straight to *both* child tables simultaneously creates `3 * 2 = 6` Cartesian combinations per order — **multiplying `SUM(payments.amount)` by `3x` and `SUM(items.price)` by `2x`!**
- **Canonical Fix**: Pre-aggregate each parallel `1:N` child table cleanly inside separate **CTEs** BEFORE joining back onto parent `orders`!

### Trap 3: Integer Division Truncation & Safe Ratios (`1.0 *` + `NULLIF`)
In SQLite and PostgreSQL, dividing two `INTEGER` columns (`SELECT SUM(hits) / COUNT(*)`) truncates decimals (**`5 / 2 == 2`**!). Always promote explicitly (`SUM(hits) * 1.0 / NULLIF(COUNT(*), 0)`) and protect denominators against `0` with `NULLIF(..., 0)`.

## 3. Window Functions Deep Mechanics: `OVER`, Frames & Tie Semantics

Unlike `GROUP BY` (which collapses 100 employee rows down into 3 summary rows), a **Window Function** evaluates over matching partition subsets **preserving EVERY detail row untouched**!

### Ranking Functions (`ROW_NUMBER`, `RANK`, `DENSE_RANK`, `NTILE`)
Given partition scores `[260, 260, 95]` sorted descending:
- **`ROW_NUMBER()`** -> `1, 2, 3` (always add a unique tie-breaker `, id ASC` inside `ORDER BY` so tie numbers never flip unpredictably across runs!)
- **`RANK()`** -> `1, 1, 3` (leaves rank gap `2` skipped after tie)
- **`DENSE_RANK()`** -> `1, 1, 2` (contiguous rank ladder without gaps)
- **`NTILE(4)`** -> evenly buckets partition rows into quartiles (`sizes differ by at most 1`).

### The Classic Exam Trap: Window Frames (`ROWS` vs `RANGE` vs `UNBOUNDED FOLLOWING`)
When you omit a frame clause inside `SUM(val) OVER (ORDER BY day)` or `LAST_VALUE(val) OVER (ORDER BY day)`, ANSI SQL silently defaults to **`RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`**! That causes two notorious production bugs:
1. **`LAST_VALUE` Appearing Broken**: Because default frame stops at **CURRENT ROW**, `LAST_VALUE(salary) OVER (ORDER BY salary)` frustratingly echoes the **current row** instead of the partition's true final value! Always write **`ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING`** explicitly!
2. **Duplicate Tie Jumps Under Running Sums**: Because default `RANGE` merges equal peer values (`ORDER BY day`) simultaneously, duplicate timestamps sum *together* in jumps! For true row-by-row cumulative balances or **7-day sliding moving averages**, ALWAYS write physical offsets **`ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW`** (or **`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW`**) plus deterministic unique ordering!

### Time-Series `LAG`/`LEAD` & One-Query Pagination Total Counts
- Compare each row against previous/next peer directly via **`LAG(amount, 1, 0) OVER (PARTITION BY acct ORDER BY day, id)`** cleanly replacing quadratic `O(n^2)` self-joins!
- Adding **`COUNT(*) OVER () AS total_matched`** inside a paginated `SELECT ... WHERE ... LIMIT 20` computes the full matching row count *before* `LIMIT` executes — cutting dashboard API queries in half cleanly!

## 4. Relational Division ("All Required Items") & Conditional Aggregation (`FILTER`)

How do you answer `"Find students who completed EVERY required core course"` cleanly in SQL without fragile counts on duplicates?
- **Relational Division Pattern**: Either use Double Negation (`WHERE NOT EXISTS (SELECT 1 FROM core_courses c WHERE NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = s.id AND e.course_id = c.id))`), OR count distinct matching core enrollments (`HAVING COUNT(DISTINCT CASE WHEN ... THEN e.course_id END) = (SELECT COUNT(*) FROM core_courses)`).
- **Single-Scan Pivot Reports (`FILTER (WHERE ...)`)**: Computing status breakdowns via **`COUNT(*) FILTER (WHERE status = 'paid')`** (or `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`) sweeps the table cleanly ONCE instead of running 4 separate round-trip counts! *(Also note PostgreSQL's ultra-handy **`DISTINCT ON (user_id)`** grabbing the latest event row per user without nested `ROW_NUMBER()` CTEs!)*

```sql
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

-- Note: LEFT JOIN preserves Research (0 headcount) cleanly; COALESCE zeroes missing sums!
SELECT
  d.dept_name,
  COUNT(e.id) AS headcount,
  COALESCE(SUM(e.salary), 0) AS total_salary,
  RANK() OVER (ORDER BY COALESCE(SUM(e.salary), 0) DESC) AS payroll_rank
FROM dept_demo d
LEFT JOIN emp_demo e ON e.dept_id = d.id
GROUP BY d.id, d.dept_name
ORDER BY payroll_rank ASC, d.dept_name ASC;
```


### Worked Numerical Trace: Window Frames `ROWS` vs `RANGE` & Running Balances
Suppose `transactions` stores ordered ledger rows `(id=1, amt=100), (id=2, amt=50), (id=3, amt=50)` shares identical timestamp `day='2026-11-01'`:
- Querying `SUM(amt) OVER (ORDER BY day)` WITHOUT explicit `ROWS` invokes default `RANGE` mode: SQL merges BOTH tied rows `id=2` and `id=3` as identical logical peers -> outputting **`200, 200, 200`** instead of accumulating `100, 150, 200`!!
- Rewriting cleanly with unique tie-breaker AND explicit physical framing **`SUM(amt) OVER (ORDER BY day ASC, id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`** deterministically produces **`100, 150, 200`** every single run!
- Remember also when computing sliding 7-day moving averages via **`AVG(rev) OVER (ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW)`**, early days `#1..#6` average existing 1..6 rows rather than padding zero denominators cleanly!
