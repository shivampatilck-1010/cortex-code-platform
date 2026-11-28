## 1. Exception Philosophy: EAFP vs LBYL & Eliminating Race Conditions

Python favors **EAFP ("Easier to Ask for Forgiveness than Permission")** over **LBYL ("Look Before You Leap")**:
- **Why Checking First Breaks Under Concurrency (`TOCTOU` Bugs)**: Writing `if path.exists(): text = path.read_text()` checks status at time `T_1` and reads at `T_2`. Another worker or OS process deleting/renaming `path` between checks triggers an unhandled `FileNotFoundError` crash anyway — AND doubles syscalls on every happy read!
- **Atomic EAFP Dispatch**: Wrap the atomic action directly inside **`try: ... except FileNotFoundError:`** so happy paths avoid redundant checks cleanly while failure paths degrade explicitly!

### Mastering the Complete 4-Part `try / except / else / finally` Statement
1. **Minimize Code Inside `try:`**: Put strictly the operation expected to fail inside `try:` (`raw_val = int(token)`), placing downstream work that shouldn't get falsely caught into **`else:`**! That prevents an unrelated bug inside post-processing from accidentally triggering the input-error handler!
2. **Exact Tuple Exceptions & Modern Syntax (`as exc`)**: Always group multiple exception types inside parentheses (`except (ValueError, KeyError) as exc:`). Old Python 2 comma syntax `except ValueError, e:` either fails syntax checks or catches silently wrong types!
3. **Never Catch Bare `except:` or Silently Pass `except Exception: pass`**:
   - Bare `except:` even traps **`KeyboardInterrupt`** and **`SystemExit`**, preventing Ctrl-C shutdowns and test runner exits!
   - Swallowing `Exception` silently turns typos (`NameError`, `AttributeError`) and corrupt invariants into silent data loss! Always catch **narrow domain exceptions** (`ValueError`, `OSError`), re-raise via bare `raise` after logging (`logger.exception(...)`) to preserve the original stack traceback intact, OR derive crisp domain exceptions chaining original cause via **`raise AppConfigError("bad port") from exc`**!
4. **Never Write `return` Inside `finally:`**: Any `return` statement inside `finally:` **SILENTLY SUPPRESSES** both an active raising exception AND any preceding `return` inside `try`/`except`! Keep `finally:` strictly for idempotent cleanup!

## 2. Context Managers: Deterministic Resource Teardown & `contextlib` Power Tools

OS file handles, network sockets, database cursors, and thread locks are scarce finite kernel resources. Depending on garbage collection or manual `f.close()` after long code blocks leaks handles immediately whenever an early `return` or `ValueError` skips tail cleanup!

- **Deterministic `with` Protocol**: Entering `with expr as var:` invokes `__enter__()`, and exiting the block for **ANY** reason (normal flow, `return`, `break`, or raised exception) guarantees `__exit__(exc_type, exc_val, exc_tb)` executes deterministically right at scope exit!
- **Custom Generator Context Managers (`@contextmanager`)**: Turn 10 lines into full RAII guards without boilerplate classes by wrapping `yield` cleanly in `try ... finally:`:
  ```python
  from contextlib import contextmanager

  @contextmanager
  def timed_stage(name: str):
      start = time.perf_counter()
      try:
          yield
      finally:  # Mandatory! Guarantees teardown runs even if caller raises!
          elapsed_ms = (time.perf_counter() - start) * 1000
          print(f"{name}: {elapsed_ms:.2f}ms")
  ```
- **Dynamic Counts Without Nesting (`contextlib.ExitStack`)**: Need to open 1 to `N` runtime paths atomically (`[p1, p2, ..., pN]`)? Allocate **`with ExitStack() as stack:`**, looping `files = [stack.enter_context(open(p, encoding="utf-8")) for p in paths]`. Even if opening path #5 fails with `PermissionError`, `ExitStack` closes files #4..#1 automatically in LIFO order!
- **Intentional Explicit Suppression (`contextlib.suppress`)**: Replace ugly silent catches cleanly with **`with suppress(FileNotFoundError): target.unlink()`**.

## 3. Modern Filesystem Hygiene (`pathlib`), CSV, JSON & Security Practices

1. **`pathlib.Path` Over Fragile String Paths**:
   Join subdirectories cleanly across Windows `\` and POSIX `/` using the `/` operator: `out_path = data_dir / "2026" / "summary.json"`. Inspect `.suffix`, `.stem`, `.resolve()`, create parent trees safely via `.parent.mkdir(parents=True, exist_ok=True)`, and guard against path-traversal attacks from user uploads by verifying `resolved.is_relative_to(workspace_root)`!
2. **Mandatory `encoding="utf-8"` & Windows CSV `newline=""` Guard**:
   Omitting `encoding` breaks cross-platform text files on legacy locales (`cp1252`). Additionally, when reading or writing RFC-4180 CSV streams via stdlib `csv.reader`/`csv.writer`, **ALWAYS pass `newline=""`** (`open(path, "w", newline="", encoding="utf-8")`) so Windows text translation never inserts double blank `\r\r\n` rows!
3. **JSON Type Boundaries & Determinism**:
   JSON strictly encodes `dict` (string keys ONLY!), `list`, `str`, `int`/`float` (`bool`), and `null` (`None`). Passing Python `set`, `Path`, `datetime`, or `bytes` throws `TypeError` unless converted or customized cleanly (`default=...`). For golden snapshots and deterministic diffs, format with **`json.dumps(obj, indent=2, sort_keys=True, ensure_ascii=False)`** (and pass `allow_nan=False` where strict RFC-8259 forbids Python `NaN`).
4. **Operational Security Hygiene (`secrets` + Timeouts + CLI `stderr`)**:
   - **Never call `random` for API keys, CSRF nonces, or session tokens** — Mersenne Twister PRNG state can be reconstructed by attackers observing consecutive outputs! Generate tokens cleanly via **`secrets.token_urlsafe(32)`** and verify digests in constant time using **`secrets.compare_digest(a, b)`** preventing timing side-channels!
   - **Never leave HTTP/socket/subprocess calls missing `timeout=`** (`timeout=None` hangs services permanently when remote endpoints drop packets!).
   - Write error diagnostics strictly to **`sys.stderr`** and return explicit non-zero exit codes (`sys.exit(1)`) so shell `if` / CI pipelines notice failures!

```python
from contextlib import ExitStack, suppress
import csv
import io
import json
from pathlib import Path
import secrets

def summarize_csv_text(csv_payload: str) -> str:
    """Validates numeric ledger rows strictly via EAFP and emits sorted JSON."""
    reader = csv.DictReader(io.StringIO(csv_payload.strip()))
    totals: dict[str, int] = {}
    skipped = 0
    for row in reader:
        acct = (row.get("account") or "").strip()
        try:
            cents = int((row.get("cents") or "").strip())
        except ValueError:
            skipped += 1
        else:
            if acct and not isinstance(cents, bool):
                totals[acct] = totals.get(acct, 0) + cents
            else:
                skipped += 1
    return json.dumps({"totals": totals, "skipped": skipped}, sort_keys=True)

sample_csv = "account,cents\neng,1250\neng,250\nops,bad_num\nops,400\n"
print("CSV JSON:", summarize_csv_text(sample_csv))
nonce = secrets.token_urlsafe(16)
print("CSPRNG digest verified:", secrets.compare_digest(nonce, nonce))
```


## 4. Logging Architecture vs Scattered `print()`, CLI Design & Process Safety

Transitioning from student toy scripts to production Python services requires clean diagnostics, structured error exit statuses, and modular package discipline:

### 1. Why Structured `logging` Replaces `print()` Debugging
- **`print()` Problems**: No timestamps, no severity tags (`DEBUG`/`INFO`/`WARNING`/`ERROR`/`CRITICAL`), no dynamic log-level silencing without editing source files, and prints straight to buffered `stdout` mixing data streams with diagnostics!
- **Library Best Practice**: Inside helper modules, fetch a module-named logger **`logger = logging.getLogger(__name__)`** (respecting package dots `app.db.pool` for granular filtering!) and **NEVER call `logging.basicConfig()` inside libraries** (only top-level application CLI `main()` configures handlers; reusable libraries attach at most `NullHandler()`).
- **Zero-Cost Lazy Formatting**: Write **`logger.debug("Query %s returned %d rows", sql_name, count)`** passing `%s` arguments rather than eager f-strings `logger.debug(f"... {expensive(data)}")`, so disabled debug logs skip string formatting completely!
- **Capturing Tracebacks With `logger.exception`**: Inside error handlers (`except OSError:`), calling **`logger.exception("Failed opening config %s", path)`** emits ERROR logs paired automatically with the complete stack traceback!

### 2. Clean Standard Stream Discipline (`stdout` vs `stderr`) & Exit Codes
Unix/Windows pipelines pipe program output (`python export.py | jq .`):
- Emit structured payload results (`JSON`, `CSV`, clean rows) exclusively to **`stdout`** (`print(...)`).
- Emit progress banners, warnings, and failure messages strictly to **`stderr`** (`print("Invalid flag", file=sys.stderr)` or `logging.StreamHandler(sys.stderr)`), and abort invalid CLI invocations with non-zero **`sys.exit(1)`** (note `argparse` handles flag validation, `--help`, type coercion, and exit code `2` cleanly out of the box!).

### 3. Safe Subprocesses & Path Traversal Checks
- **Never assemble shell command strings (`subprocess.run(f"cat {user_file}", shell=True)`)**! Passing untrusted input with `shell=True` enables instant Shell Command Injection (`foo.txt; rm -rf /`)! Pass argument lists directly (`subprocess.run(["cat", str(safe_path)], shell=False, check=True, timeout=30)`).
- **Guard Uploaded Filenames Against `../` Traversal**: Resolving `target = (base_dir / user_rel).resolve()` and asserting **`target.is_relative_to(base_dir.resolve())`** blocks `../../etc/passwd` escapes cleanly across OS path variations!
- **Always Double-Check Resource Cleanup Tests**: Pair temporary sandbox folders in unit tests via **`tempfile.TemporaryDirectory()`** context managers so test artifacts vanish reliably even on failed assertions!


### Complete Exception Hierarchy Map & Clean Custom Hierarchies
Never treat exceptions vaguely — knowing Python's built-in hierarchy determines exact catch order and custom base classes:
- **`BaseException`** sits at root above `SystemExit`, `KeyboardInterrupt`, and `GeneratorExit` (**never inherit app errors from `BaseException` directly!**).
- **`Exception`** underpins all normal application/library errors: custom app hierarchies MUST derive from `class AppError(Exception): pass` cleanly so specific errors (`class ValidationError(AppError): pass`) support both narrow handling and clean framework recovery!
- **Clause Order Invariant**: Place **narrow subclasses (`FileNotFoundError`, `IsADirectoryError`) strictly ABOVE broader parents (`OSError`)**, because Python enters strictly the **first matching `except`** block!
- **Atomic Temp-File Write Pattern**: When persisting JSON configs safely without risking half-written corrupted files on crash, write to `.tmp` in the **same directory**, call `f.flush(); os.fsync(f.fileno())`, and swap atomically via `os.replace(tmp_path, target_path)`!
