## 1. Why Relational Schemas Exist: Beyond Spreadsheets & Ad-Hoc JSON

When building a small application prototype, dumping nested objects into unordered text or JSON arrays looks effortless until data grows beyond one user screen:
1. A single misspelled key (`"dept": "Engg"` vs `"Engineering"`) corrupts group totals silently without any storage validation.
2. Updating a manager's email requires scanning and patching 400 duplicated employee records (**Update Anomaly**).
3. Deleting the sole employee enrolled in a legacy department accidentally erases the last remaining metadata about that department (**Deletion Anomaly**).
4. You cannot record a newly chartered department inside an employees-only spreadsheet until at least one employee is hired (**Insertion Anomaly**).

**Relational Databases** solve all four anomalies by decomposing entities into normalized tables tied together declaratively by **Keys** and enforced atomically by storage-level **Constraints**.

## 2. Keys, Functional Dependencies, Armstrong's Axioms & Attribute Closure

Formal database normalization rests on **Functional Dependencies (`X -> Y`)**: attribute set `X` uniquely determines `Y` iff any two rows agreeing on all columns in `X` MUST agree on all columns in `Y`.

### Computing Attribute Closure `X+` via Armstrong's Axioms
Three sound and complete **Armstrong Axioms** (plus Union, Decomposition, and Pseudotransitivity corollaries) derive all logically implied dependencies:
1. **Reflexivity**: If `Y` is a subset of `X`, then `X -> Y` trivially.
2. **Augmentation**: If `X -> Y`, then `XZ -> YZ` for any attribute set `Z`.
3. **Transitivity**: If `X -> Y` and `Y -> Z`, then `X -> Z`.

### Worked University Exam Problem: Finding Candidate Keys Step-by-Step
Suppose relation **`R(A, B, C, D, E)`** satisfies dependencies **`F = {AB -> C, C -> D, D -> B, D -> E}`**:
- **Step 1 — Check Must-Include Attributes**: Notice `A` appears ONLY on the left side (never on any RHS!), so **`A` MUST appear in EVERY candidate key**! Start computing `A+`: `A+ = {A}` (insufficient).
- **Step 2 — Try Minimal Extensions With `A`**:
  - Compute `(AB)+`: `{A, B}` -> adds `C` (`AB -> C`) -> adds `D` (`C -> D`) -> adds `E` (`D -> E`) = **`{A, B, C, D, E}`!** -> **`AB`** is a Candidate Key!
  - Compute `(AC)+`: `{A, C}` -> adds `D` -> adds `B, E` = **`{A, B, C, D, E}`!** -> **`AC`** is a Candidate Key!
  - Compute `(AD)+`: `{A, D}` -> adds `B, E` -> (`AB -> C` adds `C`!) = **`{A, B, C, D, E}`!** -> **`AD`** is ALSO a Candidate Key!
- Notice how circular dependencies (`B -> C -> D -> B`) routinely spawn multiple minimal candidate keys! Checking `X+` systematically catches ALL candidate keys instead of guessing just one!

## 3. Normal Forms Matrix (1NF -> 2NF -> 3NF -> BCNF -> 4NF)

| Normal Form | Structural Requirement / Elimination Rule | Real-World Violation Example & Decomposition Fix |
| :--- | :--- | :--- |
| **1NF** | Every cell holds a single **atomic scalar** (zero comma lists, repeating array groups, or nested JSON bundles in OLTP keys) | Table `users(id, tags="sql,py")` -> decompose `user_tags(user_id FK, tag, PK(user_id, tag))`! |
| **2NF** | Satisfies 1NF AND zero **Partial Dependencies** (every non-prime attribute depends on the **ENTIRE composite key**, not strictly part of it) | `enrollments(student_id, course_id, course_title)`: `course_title` depends on `course_id` alone -> move `course_title` to `courses`! |
| **3NF** | Satisfies 2NF AND zero **Transitive Dependencies** (`PK -> X -> Y` where non-prime `Y` follows non-key `X` — formally: for all `X -> A`, either `X` is superkey OR `A` is prime) | `employees(emp_id, dept_id, dept_floor)`: `emp_id -> dept_id -> dept_floor` -> extract `departments(dept_id, dept_floor)`! |
| **BCNF** | Strict rule: for EVERY non-trivial FD **`X -> Y`**, left-hand determinant **`X` MUST BE A SUPERKEY!** | Overlapping composite keys `(Student, Subject) -> Tutor` with `Tutor -> Subject`: `Tutor` isn't superkey -> split `(Tutor, Subject)` + `(Student, Tutor)`! |
| **4NF** | Eliminates independent **Multi-Valued Dependencies (`X ->> Y | Z`)** causing Cartesian row duplication | Storing `(emp, skill, language)` crosses M skills × N langs per person -> split into `emp_skills` & `emp_langs`! |

### Lossless Joins & Why 3NF Preserves Dependencies Where BCNF Occasionally Cannot
Decomposing table `R` into `R1` and `R2` is **Lossless-Join** iff `(R1 ∩ R2)` is a **superkey of `R1` OR a superkey of `R2`** (`so joining back on PK-FK NEVER creates fake spurious cross-rows`!). Remember the famous DBMS theorem:
- **3NF Synthesis guarantees BOTH Lossless-Join AND Dependency-Preserving** decompositions for *every* FD schema.
- **BCNF** guarantees zero FD redundancy, yet rare tangled overlapping keys (`(S, C) -> T` and `T -> C`) force breaking cross-table FD checks unless enforced cleanly via triggers or keeping 3NF!

## 4. Keys Taxonomy, Deferrable Foreign Keys, Exclusions & Identity Columns

- **Surrogate (`BIGINT GENERATED ALWAYS AS IDENTITY` / `UUIDv7`) vs Natural PK**: Avoid raw mutable email/phone Natural Primary Keys! If a user updates their email, cascading PK updates touch millions of child rows and leak PII into logs/URLs. Use immutable opaque **`BIGINT` identity PKs** (`32-bit SERIAL` saturates at 2.14B rows!) while adding strict **`UNIQUE(email)`** separately. *(Watch PostgreSQL 15+ `UNIQUE NULLS NOT DISTINCT` when at most ONE null entry is allowed instead of default multiple nulls!)*
- **Foreign Key Referential Actions (`RESTRICT` vs `CASCADE` vs `SET NULL`)**: Never tack **`ON DELETE CASCADE`** onto financial invoice/ledger tables (accidental user delete erases legal payment history!); choose `RESTRICT` or `SET NULL`. And enable **`PRAGMA foreign_keys = ON;`** per SQLite connection because SQLite historically keeps FK checks OFF by default!
- **Advanced Postgres Storage Guarantees**:
  - **`DEFERRABLE INITIALLY DEFERRED`**: Delays unique/FK checking until `COMMIT` so multi-step circular parent swaps don't fail intermediate rows.
  - **`EXCLUDE USING gist (room_id WITH =, during WITH &&)`**: Storage-engine prevention of overlapping calendar bookings under high concurrency — eliminating race-condition double bookings atomically!
  - **Stored Generated Columns (`GENERATED ALWAYS AS (qty * unit_cents) STORED`)**: Eliminates stale derived totals cleanly without triggers!

## 5. Three-Valued Logic (`TRUE`, `FALSE`, `UNKNOWN`), Aggregates & Deterministic Sort

In SQL, `NULL` represents **unknown / missing state**, NOT zero and NOT empty string `""`:
1. **Comparison Operators With `NULL` Yield `UNKNOWN`, NOT `TRUE`/`FALSE`**:
   Writing `WHERE category != 'Books'` evaluates **`UNKNOWN` whenever `category IS NULL`**, silently excluding NULL rows because `WHERE` accepts strictly `TRUE`! Always write **`WHERE category != 'Books' OR category IS NULL`**, OR PostgreSQL's crisp null-safe operator **`WHERE category IS DISTINCT FROM 'Books'`** (`TRUE` even comparing `'x'` vs `NULL`, `FALSE` on `NULL vs NULL`)!
2. **`COALESCE` vs `NULLIF`**: `COALESCE(discount, 0)` picks the first non-NULL fallback; **`total / NULLIF(denom, 0)`** safely transforms divisor `0` into `NULL` instead of crashing with Division-by-Zero!
3. **Aggregates Ignore `NULL` Cells (Except `COUNT(*)`)**: On 4 rows `[5, 3, NULL, NULL]`, `COUNT(*) == 4`, `COUNT(rating) == 2`, and `AVG(rating) == 4.0` (divides by `2`, NOT `4`!).
4. **Never Assume Table Ordering Without `ORDER BY` + Tie-Breaker**: Tables are unordered multisets! Parallel scans, `VACUUM`, and index updates rearrange rows constantly — always include unique PK tie-breaker `, id ASC` alongside `ORDER BY price DESC` cleanly!

```sql
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS enrollments_demo;
DROP TABLE IF EXISTS courses_demo;
DROP TABLE IF EXISTS students_demo;

CREATE TABLE students_demo (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL
) STRICT;

CREATE TABLE courses_demo (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  credits INTEGER NOT NULL CHECK (credits BETWEEN 1 AND 6)
) STRICT;

-- Junction / Bridge table resolving M:N relationship cleanly into BCNF!
CREATE TABLE enrollments_demo (
  student_id INTEGER NOT NULL REFERENCES students_demo(id) ON DELETE RESTRICT,
  course_id INTEGER NOT NULL REFERENCES courses_demo(id) ON DELETE RESTRICT,
  grade TEXT,
  PRIMARY KEY (student_id, course_id)
) STRICT;

INSERT INTO students_demo VALUES (1, 'ada@uni.edu', 'Ada'), (2, 'linus@uni.edu', 'Linus');
INSERT INTO courses_demo VALUES (10, 'DB301', 4), (20, 'SYS401', 3);
INSERT INTO enrollments_demo VALUES (1, 10, 'A'), (1, 20, NULL), (2, 10, 'B');

-- Safe Three-Valued Logic query preserving NULL grade rows cleanly:
SELECT s.full_name, c.code, COALESCE(e.grade, 'IN_PROGRESS') AS status
FROM enrollments_demo e
JOIN students_demo s ON s.id = e.student_id
JOIN courses_demo c ON c.id = e.course_id
WHERE e.grade IS DISTINCT FROM 'F'
ORDER BY s.full_name ASC, c.code ASC;
```


### Worked Exam Exercise: Minimal Cover (`Canonical Cover F_c`) Verification
When normalizing real schemas from raw business requirements (`F = {A -> BC, B -> C, A -> B, AB -> C}`), compute the minimal non-redundant **Canonical Cover `F_c`** before synthesizing 3NF tables:
1. Split right sides into singletons: `{A -> B, A -> C, B -> C, A -> B, AB -> C}`.
2. Eliminate redundant attributes on left-hand sides: inside `AB -> C`, notice `A+` (computing closure from remaining deps) ALREADY contains `{A, B, C}`, so `B` is extraneous (`AB -> C` simplifies to `A -> C`)!
3. Drop redundant implied rules: because `A -> B` and `B -> C` hold, `A -> C` follows by Transitivity cleanly (`A -> B` and `B -> C` stay as crisp non-redundant minimal dependencies)!
