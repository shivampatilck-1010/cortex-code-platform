## 1. Architecting Testable Python: Pure Core & Parameterized `unittest`

Code mixed heavily with `print()`, `input()`, `datetime.now()`, and live HTTP sockets breaks fast deterministic unit testing cleanly. Adhere to **Functional Core, Imperative Shell**:
- Extract pure validation, state calculation, and serialization logic into side-effect-free functions accepting explicit inputs (`records`, `now_utc`) and returning explicit structured outputs (`Result` dataclasses/lists).
- Wrap only the outermost entrypoint (`if __name__ == "__main__": main()`) around terminal/network I/O — which simultaneously guarantees importing helper modules inside `pytest` or sibling services **never triggers accidental CLI side effects!**

### Mastering `unittest`: `subTest()`, Exception Checks & Mocking Correctly
1. **Parameterized Cases With `with self.subTest(case=label):`**:
   Evaluating 20 table-driven inputs in an ordinary `for` loop stops dead at the very first failure, hiding failures #2..#20! Wrapping each iteration inside `with self.subTest(raw=raw): self.assertEqual(...)` records every single failing input case independently in one clean report!
2. **Checking Exceptions Cleanly**: Use `with self.assertRaises(ValueError) as ctx:` verifying BOTH exception type AND diagnostic message (`self.assertIn("negative", str(ctx.exception))`).
3. **The Golden Rule of `unittest.mock.patch` (Most Frequent Mock Bug!)**:
   Suppose `orders/service.py` executes **`from billing.api import charge_card`**, copying reference `charge_card` straight onto module namespace `orders.service`. If a test runs `@patch("billing.api.charge_card")`, **`orders.service.charge_card` STILL points at the real unmocked network function!**
   **Rule**: *ALWAYS patch where an identifier is LOOKED UP (`"orders.service.charge_card"`), NEVER where it was originally defined!*

## 2. Python Concurrency Architecture: GIL, `threading`, `asyncio` & `multiprocessing`

CPython executes Python bytecode inside each interpreter process under the **Global Interpreter Lock (GIL)**: at most ONE OS thread runs pure-Python bytecode instructions per process at any microsecond. Crucial nuance: **C extensions (NumPy, sqlite3, zlib) AND all blocking OS kernel system calls (sockets, HTTP reads, file writes, `sleep`) cleanly RELEASE the GIL!**

| Workload Characteristic | True Bottleneck | Optimal Concurrency Engine | Why Alternative Models Struggle |
| :--- | :--- | :--- | :--- |
| **1,000+ Concurrent HTTP / DB / Socket Connections** | Waiting on remote network bytes | **`asyncio` (`async`/`await` Event Loop)** | Spawning 10,000 OS threads burns multi-GB thread stacks + kernel scheduler overhead |
| **10–100 Blocking Sync SDK Calls (`sqlite3`, legacy C/file I/O)** | Blocking C/disk drivers lacking `async` APIs | **`ThreadPoolExecutor` / `asyncio.to_thread`** | Releases GIL during kernel I/O while keeping shared memory simple |
| **Pure-Python Crypto Hashing / Ast Parsing / Prime Loops** | 100% CPU-bound bytecode execution | **`ProcessPoolExecutor` (`multiprocessing`)** | Separate OS processes each hold an independent GIL running truly parallel across all CPU cores! |

## 3. Cooperative `asyncio` Internals, Blocking-Loop Bugs & `TaskGroup`

Asyncio runs hundreds or thousands of tasks concurrently on **ONE single thread** via an **Event Loop** switching tasks cooperatively ONLY when encountering an explicit **`await`** point! Three critical rules make async services rock-solid:
1. **Calling `async def f()` Does NOT Execute Anything!** Calling an `async` function returns a lazy dormant **coroutine object**. Neglecting `await f()` or `asyncio.create_task(f())` drops work completely and emits `RuntimeWarning: coroutine 'f' was never awaited`!
2. **Calling Synchronous Blocking Functions Freezes EVERY Task!** Executing blocking **`time.sleep(2)`**, `requests.get(url)`, or giant un-chunked CPU loops inside `async def` starves the single event loop completely for 2 full seconds across ALL concurrent users! Always `await asyncio.sleep(2)`, use async network clients (`httpx.AsyncClient` / `aiohttp`), or offload synchronous helpers safely via **`await asyncio.to_thread(sync_helper, arg)`**.
3. **Structured Concurrency (`async with asyncio.TaskGroup():`, Python 3.11+)**:
   Legacy `asyncio.gather()` left sibling tasks running silently orphaned or canceled unpredictably when an error fired mid-flight. Inside **`async with asyncio.TaskGroup() as tg:`**, creating tasks guarantees **automatic cancellation cleanup of all siblings** on any exception, surfacing failures cleanly as an **`ExceptionGroup`** catchable per type via **`except* ValueError as eg:`**!

## 4. Packaging Resolution, Caching (`lru_cache`) Traps & Diagnostics

- **Running Packages via `python -m pkg.worker` Over Direct Script Paths**: Running `python pkg/worker.py` puts `pkg/` onto `sys.path[0]`, failing relative package imports (`from . import utils` throws `ImportError: attempted relative import with no known parent package`)! Launching via **`python -m pkg.worker`** sets clean package context reliably.
- **`@functools.lru_cache` Method Leak Trap**: Decorating standalone pure functions (`@lru_cache(maxsize=1024)`) memoizes clean hashable inputs rapidly, YET decorating an instance method binds `self` strongly inside the class-level cache — preventing garbage collection of every instance ever called unless bounded or migrated to `@functools.cached_property` (per-instance storage dying cleanly when `self` dies)!
- **Measuring Real Performance (`cProfile` & `tracemalloc`) Before Optimizing**: Never guess bottlenecks blindly! Run CPU profiling via **`cProfile.Profile()`** + `pstats.Stats(...).sort_stats("cumtime")`, pinpoint exact memory retention line numbers across snapshots via **`tracemalloc.start()`**, and remember `sys.getsizeof(obj)` measures ONLY shallow top-level container bytes rather than deep referenced objects!

```python
import asyncio
from functools import lru_cache
import tracemalloc
import unittest

@lru_cache(maxsize=256)
def fib_cached(n: int) -> int:
    if n <= 1:
        return n
    return fib_cached(n - 1) + fib_cached(n - 2)

async def worker_task(idx: int) -> tuple[int, int]:
    await asyncio.sleep(0.005)  # Cooperative non-blocking yield point!
    return idx, fib_cached(idx * 5)

async def run_batch_structured() -> list[tuple[int, int]]:
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(worker_task(i)) for i in range(1, 5)]
    return [t.result() for t in tasks]

class MathLogicTests(unittest.TestCase):
    def test_fib_cases_via_subtest(self) -> None:
        cases = [(0, 0), (1, 1), (10, 55), (15, 610)]
        for n, expected in cases:
            with self.subTest(n=n):
                self.assertEqual(fib_cached(n), expected)

tracemalloc.start()
async_res = asyncio.run(run_batch_structured())
cur_bytes, peak_bytes = tracemalloc.get_traced_memory()
tracemalloc.stop()

test_res = unittest.TextTestRunner(verbosity=0).run(
    unittest.defaultTestLoader.loadTestsFromTestCase(MathLogicTests)
)
print("TaskGroup output:", async_res)
print("Unit tests run:", test_res.testsRun, "Failures:", len(test_res.failures), "| Peak KB:", round(peak_bytes / 1024, 1))
```


## 5. Type Hints Deep Dive (`Union |`, `Protocol`, `Generics`, Runtime Limits) & Pitfalls

Python 3.10+ modernized static typing readability dramatically:
- Write union types concisely via **`int | None`**, built-in generic collections cleanly via **`list[str]`, `dict[str, int]`, `tuple[int, ...]`** (no noisy `from typing import List, Dict, Optional` needed on Python 3.9+/3.10+!).
- **CPython Does NOT Enforce Type Hints at Runtime!** Writing `def charge(cents: int) -> None:` populates metadata cleanly inside `charge.__annotations__` for IDEs, linters (`mypy`, `pyright`), and validation frameworks (FastAPI/Pydantic), yet CPython runtime STILL happily accepts `charge("hello")` unless you explicitly validate (`if not isinstance(cents, int) or isinstance(cents, bool): raise TypeError(...)`)!
- **Forward References Inside Recursive Classes**: Annotating `next: Node | None` inside `class Node:` fails `NameError` at class body evaluation unless enabling **`from __future__ import annotations`** at line 1 of the module (turning all annotations lazily into deferred strings!).

### Async Concurrency Pitfalls & Backpressure Control Checklist
When scaling async Python microservices beyond trivial examples:
1. **Always Bound Concurrency With `asyncio.Semaphore(max_concurrent)`**: Firing `asyncio.gather(*(fetch(u) for u in 10000_urls))` simultaneously exhausts OS socket descriptors (`Too many open files`) and overwhelms remote servers! Wrapping network fetches with `async with sem:` caps active concurrent connections cleanly to e.g. `20–50`.
2. **Respect timeouts With `async with asyncio.timeout(5.0):` (Python 3.11+)**: Never `await` external TCP/RPC operations without deterministic cancellation bounds!
3. **Never Share Non-Threadsafe Objects Blindly Across Threads**: Although CPython dict mutations keep basic interpreter memory safe via the GIL, compound sequences like `if key not in cache: cache[key] = compute()` suffer **TOCTOU check-then-act race conditions across OS threads** unless protected explicitly by `threading.Lock()`!
4. **Preventing Reference Cycles & Weak Caches (`weakref`)**: When building observer registries or caches indexed by short-lived live objects without leaking uncollected instances permanently in strong dictionaries, inspect `weakref.WeakValueDictionary` or `WeakKeyDictionary` so unreferenced targets clean up automatically!

### Final Pre-Release Engineering Checklist for Modern Python Code
- Pure core helpers decoupled cleanly from CLI/network I/O under `if __name__ == "__main__":` and tested via `unittest` (`subTest`, EAFP error paths, proper lookup-site `mock.patch`)?
- File handles managed cleanly via `with` (`ExitStack` for dynamic paths), explicit `encoding="utf-8"`, safe `pathlib.Path` joins, and `newline=""` on CSV streams?
- Container complexities audited (`set`/`dict` `O(1)` vs `list` `O(n)`), `deque` for queues/sliding logs, zero mutable default args, and `@dataclass(frozen=True, slots=True)` for clean value objects?
- Structured `logging` with lazy `%s` formatting + `secrets` CSPRNG tokens + explicit socket/subprocess timeouts + bounded `Semaphore`/`asyncio.timeout`?


### Inspecting Live Object References, Weak Caches & Exit-Time Deterministic Cleanup
When production Python daemons show subtle unbounded RSS RAM growth across hours:
1. Check module-level **`@lru_cache`** registries holding bound `self` objects or growing request keys unboundedly without `maxsize`! Remember `@functools.lru_cache(maxsize=None)` (`@cache`) NEVER evicts ANY entry for process lifetime!
2. Check background **`asyncio.create_task(bg_job())`** fire-and-forget spawns: Python's event loop holds **ONLY a weak reference** to running tasks — if your code does NOT keep `background_tasks.add(task); task.add_done_callback(background_tasks.discard)` (or wrap in **`TaskGroup`**!), CPython garbage collection can silently destroy the unreferenced coroutine mid-execution!!
3. Use **`atexit.register`** only for best-effort process shutdown hooks (it does NOT fire on `SIGKILL` / `os._exit()`), preferring explicit scoped `with` / `async with` resource lifespans for durable flush guarantees!
