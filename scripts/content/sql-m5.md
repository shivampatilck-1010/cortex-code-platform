## 1. ACID Properties, Write-Ahead Logging (WAL) & ARIES Recovery Theory

Database transactions convert multi-statement financial, inventory, and workflow edits into reliable **all-or-nothing** transitions:
1. **Atomicity**: Every write inside `BEGIN ... COMMIT` persists together or rolls back completely (`ROLLBACK` or power loss leaves zero partial artifacts!).
2. **Consistency**: Database storage invariants (`PRIMARY KEY`, `FOREIGN KEY`, `CHECK`, `UNIQUE`, `EXCLUDE`) hold before transaction entry and immediately upon commit.
3. **Isolation**: Defines how concurrent in-flight reads and writes interfere (or stay invisible) across active parallel sessions.
4. **Durability**: Once `COMMIT` returns OK to client applications, modifications survive sudden server crashes and kernel panics.

### How Storage Engines Deliver Speed + Crash Durability: WAL & ARIES (`Steal / No-Force`)
Flushing every scattered random 8 KB heap data page to NVMe disk on every transaction commit would cripple OLTP throughput. Instead engines append small modification records **sequentially** into the **Write-Ahead Log (WAL)** and call `fsync` strictly on WAL segments BEFORE acknowledging `COMMIT`!
- **`Steal` Policy**: Buffer pool may evict dirty uncommitted heap pages under RAM pressure (requiring WAL Undo records to reverse loser crashes).
- **`No-Force` Policy**: Committed dirty heap pages stay cached asynchronously in RAM without synchronous random page flushes at commit (requiring WAL Redo records to replay missing commits cleanly!).
- **Three ARIES Crash Recovery Passes**:
  1. **Analysis**: Scans WAL forward from last checkpoint to reconstruct active loser transactions and the Dirty Page Table (`RedoLSN`).
  2. **Redo ("Repeating History")**: Replays logged updates forward sequentially (`LSN` idempotence guarantees applying a page record with `pageLSN >= record.LSN` safely skips already-flushed disk pages!).
  3. **Undo**: Walks backward through loser transaction records reversing incomplete changes while logging **Compensation Log Records (CLRs)** so crashing *even mid-recovery* never corrupts restarts!

## 2. Concurrency Anomalies & ANSI / PostgreSQL Isolation Levels

Why shouldn't every query simply run completely serialized? Understanding all four concurrency anomalies exposes exact performance-correctness trade-offs:

| Isolation Level | Dirty Read (`uncommitted`) | Non-Repeatable Read (`changed row`) | Phantom Read (`new range row`) | Write Skew (`disjoint invariant break`) | Runtime Cost / Retry Needs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`READ UNCOMMITTED`** | Possible in theory (**PG blocks cleanly!**) | Allowed | Allowed | Allowed | Weakest (rarely useful) |
| **`READ COMMITTED`** (PG Default) | **Prevented** | Allowed (`fresh snapshot per statement!`) | Allowed | Allowed | Fast; watch statement-to-statement drift! |
| **`REPEATABLE READ`** (Snapshot Isolation) | **Prevented** | **Prevented** (`txn-start frozen snapshot!`) | **Prevented in PostgreSQL!** | **STILL POSSIBLE!** | Must handle `40001 serialization_failure` on concurrent row conflict! |
| **`SERIALIZABLE`** (PG SSI) | **Prevented** | **Prevented** | **Prevented** | **Prevented cleanly!** | Tracks `SIRead` predicate locks; app MUST implement clean retry loop! |

### Conflict Serializability & Strict 2PL Theory (University DBMS Exam Favorite!)
- **Precedence (Serialization) Graph Test**: Given interleaved schedule `S` across `{T1, T2, ...}`, draw directed conflict edge **`Ti -> Tj`** whenever `Ti` accesses row `X` before `Tj` accesses `X` and **at least one access is a WRITE** (`WR`, `RW`, or `WW`). Schedule `S` is **Conflict-Serializable** **if and only if its precedence graph has ZERO cycles (is a DAG)**!
- **Strict Two-Phase Locking (`Strict 2PL`)**: Acquires read/write locks dynamically during execution (**Growing Phase**) and holds **ALL exclusive (`X`) write locks strictly UNTIL `COMMIT` or `ROLLBACK`**! Releasing write locks earlier causes **Cascading Aborts & Dirty Writes** when an earlier writer subsequently fails!

### The Famous Write Skew Anomaly (Why `REPEATABLE READ` Is Not `SERIALIZABLE`!)
Suppose clinic invariant mandates **`>= 1` on-call doctor per shift**, and currently both `Ada` (`on_call=true`) and `Linus` (`on_call=true`) sit on call:
- Session T1 (`REPEATABLE READ`) checks `COUNT(*) = 2`, deletes/toggles **`Ada` (`on_call=false`)**.
- Simultaneously Session T2 (`REPEATABLE READ`) checks its frozen snapshot `COUNT(*) = 2`, and toggles **`Linus` (`on_call=false`)**!
- Because T1 and T2 mutated **completely DISJOINT rows**, snapshot first-committer-wins passes both cleanly -> committing **0 on-call doctors!**
- Only PostgreSQL **`SERIALIZABLE` (Serializable Snapshot Isolation / SSI)** monitors predicate `SIRead` read-write dependency anti-dependencies across ranges, aborting T2 cleanly with `SQLSTATE 40001`!

## 3. PostgreSQL MVCC Tuple Versioning (`xmin`/`xmax`), `VACUUM` & Bloat Traps

Under PostgreSQL **MVCC (Multi-Version Concurrency Control)**, writers (`UPDATE` / `DELETE`) **never overwrite heap tuples in-place** — `UPDATE` marks the existing version's `xmax = current_xid` and inserts a brand-new row version stamped `xmin = current_xid`!
- **Non-Blocking Symmetry**: **`SELECT` readers NEVER block writers, and writers NEVER block `SELECT` readers!** Each snapshot skips versions not yet committed cleanly or invalidated before snapshot creation.
- **Why `VACUUM` & Preventing `idle in transaction` Matters**:
  1. Dead `xmax` row tuples linger inside heap pages until **`autovacuum`** sweeps pages once no active snapshot needs old versions — advancing **`frozenxid`** to avoid catastrophic 32-bit transaction-ID (2-billion wraparound) write shutdowns!
  2. Never leave interactive sessions stalled **`idle in transaction`**: an open snapshot pins the cluster's global `xmin` horizon backward, halting dead-tuple cleanup globally and ballooning bloated tables + indexes! Configure **`idle_in_transaction_session_timeout`** immediately in production!
  3. Prefer routine online `VACUUM` / `pg_repack` over **`VACUUM FULL`**, which acquires **`ACCESS EXCLUSIVE`** blocking ALL table reads AND writes during full table copy rewrites!

## 4. Production Concurrency Patterns: Deadlocks, Lock Queues, Queues & Migrations

1. **Eliminating Lost Updates Atomically**:
   NEVER compute `SELECT stock ...` -> `stock - qty` inside Python/Node -> `UPDATE SET stock = new_val`! Concurrent checkouts race cleanly into overselling! Either run single-statement atomic checks (**`UPDATE inventory SET qty = qty - $1 WHERE id = $2 AND qty >= $1 RETURNING qty;`**) OR compare optimistic **`version`** columns (`WHERE id = $1 AND version = $expected`)!
2. **Deadlock Prevention via Canonical Lock Ordering**:
   Deadlocks happen strictly via circular waits (`T1` locks row `5` waits on `2`, while `T2` locks `2` waits on `5`). Enforce strict global ordering (**always lock/update smaller primary key `min(a, b)` BEFORE `max(a, b)`**) inside multi-row transfers to eradicate lock cycles structurally!
3. **Zero-Contention Job Queues (`FOR UPDATE SKIP LOCKED`)**:
   Multiple background workers grabbing tasks cleanly via `SELECT id FROM jobs WHERE status = 'queued' ORDER BY run_at LIMIT 1 FOR UPDATE SKIP LOCKED;` bypass rows locked by peer workers cleanly instead of stalling serialized behind row locks!
4. **Preventing Zero-Downtime Migration Lock Outages (`lock_timeout` + `CONCURRENTLY`)**:
   PostgreSQL lock queues obey strict FIFO ordering! If `ALTER TABLE` requests **`ACCESS EXCLUSIVE`** while one slow reporting query holds **`ACCESS SHARE`**, the `ALTER` waits cleanly behind that report — **AND EVERY NEW INCOMING WEB `SELECT`/`INSERT` QUEUES DEAD BEHIND THE WAITING `ALTER`, TAKING DOWN PRODUCTION IN SECONDS!** Always set **`SET lock_timeout = '2s';`** on DDL migrations and build indexes strictly via **`CREATE INDEX CONCURRENTLY`**!
5. **Keep Transactions Short & Parameterized**: Never invoke remote REST APIs or LLMs inside open `BEGIN ... COMMIT` blocks, and **ALWAYS parameterize SQL bindings (`?`, `$1`)** separating SQL AST structure permanently from untrusted literals against SQL Injection!

```sql
-- Safe transactional bank transfer honoring atomic balance check + zero-lost-update invariant!
DROP TABLE IF EXISTS ledger_accounts;
CREATE TABLE ledger_accounts (
  id INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  balance_cents INTEGER NOT NULL CHECK (balance_cents >= 0)
) STRICT;

INSERT INTO ledger_accounts VALUES (1, 'Alice', 5000), (2, 'Bob', 2500);

BEGIN;
  -- Conditional guard inside UPDATE guarantees balance >= transfer atomically!
  UPDATE ledger_accounts SET balance_cents = balance_cents - 1200 WHERE id = 1 AND balance_cents >= 1200;
  UPDATE ledger_accounts SET balance_cents = balance_cents + 1200 WHERE id = 2;
COMMIT;

SELECT id, owner, balance_cents FROM ledger_accounts ORDER BY id ASC;
```


### Worked University DBMS Check: Precedence Graph Trace & Deadlock Cycle Detection
Test whether interleaved schedule `S = R1(X), R2(Y), W1(Y), W2(X), Commit1, Commit2` is Conflict-Serializable:
1. Check every conflicting access (`same row item`, `at least one WRITE`) across distinct transactions:
   - On `Y`: `R2(Y)` executes strictly BEFORE `W1(Y)` (`RW` conflict) -> add directed dependency edge **`T2 -> T1`**!
   - On `X`: `R1(X)` executes strictly BEFORE `W2(X)` (`RW` conflict) -> add directed dependency edge **`T1 -> T2`**!
2. Inspect graph edges: **`T1 -> T2 -> T1` forms a directed 2-cycle!**
3. **Conclusion**: Schedule `S` is **NOT Conflict-Serializable** (neither `T1; T2` nor `T2; T1` reproduces identical read states simultaneously!), AND under naive row locking, `T1` acquiring shared-then-exclusive on `Y` vs `T2` on `X` creates a classic mutual **Deadlock** aborting one victim automatically! Enforce canonical resource ordering cleanly to guarantee safety!
