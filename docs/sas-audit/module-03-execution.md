# Module 3: Code Execution and Compilation Infrastructure — Audit Findings (Read-Only)

Status: Completed (static read-only inspection; zero application code modified; tests not executed; no secret literals disclosed).

## 1. Subsystem Implementation Status Matrix

| Subsystem | Primary Files | Status | Summary Evidence |
| :--- | :--- | :--- | :--- |
| Judge0 CE Integration | `src/lib/execution/cloud-runner.ts:8-32,43-88,433-568`, `config.ts:88-110` | Partially implemented | 23/23 language ID match with `ALLOWED_LANGUAGES`; reads `JUDGE0_API_URL`/`KEY`/`HOST` from `process.env` only (not `globalThis.env`). Hardcoded 5s deadline; plain UTF-8 JSON (only `additional_files` uses base64 zip); never emits `memory_limit_exceeded`; unknown IDs silently default to Python `113`. |
| Piston Fallback | `src/lib/execution/cloud-runner.ts:131-228` | Partially implemented | Reads `process.env.PISTON_URL` only; returns `null` when unset (ignores `src/config/env.ts:60` default). No auth header; 8s timeout; hardcodes `memoryUsageMb: 16`. |
| Wandbox Fallback | `src/lib/execution/cloud-runner.ts:116-126,235-377` | Partially implemented | Covers only 9/23 languages; hardcoded compiler tags (`go-1.27.4`, `rust-1.100.0`, etc.); no CPU/memory limits; 6s timeout; hardcodes `memoryUsageMb: 16`. |
| Client JS/TS Web Worker | `src/lib/execution/wasm-runner.ts:23-185,2806-2828` | Partially implemented | True Worker isolation with 8s `worker.terminate()`; no main-thread fallback; same-origin Blob Worker can still issue credentialed `fetch('/api/...')`; no output/memory cap. `parseStringLiteralValue` (`line 2192`) uses `new Function` on host main thread. |
| Client Pyodide WASM | `src/lib/execution/wasm-runner.ts:2852-3049` | Broken or potentially insecure | Loads `pyodide.js` v0.27.0 directly into `document.head` with **no SRI `integrity`** (`line 2882`), runs on **main browser thread** (no Worker, infinite loops freeze tab, full `js.window`/`js.document`/`fetch` cookie access), shared singleton state across runs, `pip` hits `pypi.org` without allowlist. |
| Server `local-sandbox.ts` | `src/lib/execution/local-sandbox.ts` | Broken or potentially insecure | Dev-only host execution; uses `spawn(..., { shell: false })` and 9-var `ALLOWED_ENV_VARS` scrub. No RAM/CPU/PID/FS isolation; user-supplied `sitecustomize.py` skips socket audit-hook injection (`lines 142-158`). |
| Server `docker-sandbox.ts` | `src/lib/execution/docker-sandbox.ts` | Partially implemented | Good flags (`--network none`, `--cap-drop ALL`, `--read-only`, `--user 1000:1000`, `--pids-limit 30`, `--memory 256m`, `no-new-privileges`, `/workspace:ro`). Only supports 5/23 languages; never classifies `compilation_error`; breaks typed TS and multi-file C/C++; no custom seccomp or `--ulimit`; root `Dockerfile` lacks Docker CLI/socket and runs as root. |
| `/api/v1/execute` & Rate Limiter | `src/app/api/v1/execute/route.ts`, `src/lib/execution/rate-limiter.ts` | Broken or potentially insecure | Guest execution allowed with `bodyFiles`. Wildcard CORS (`*`), no CSRF, no JSON byte cap. Rate limiter is isolate-local `Map` (45/min, 6 concurrent), keyed on unverified `cortex_session` cookie slice `(0,16)` and spoofable `x-forwarded-for` before `cf-connecting-ip`. Fail-closed 503 checks `NODE_ENV` rather than `APP_ENV`. |
| `/api/v1/terminal` Execution Path | `src/app/api/v1/terminal/route.ts:43,399-449` | Broken or potentially insecure | Unauthenticated, no CSRF, no concurrency slot, no body cap, forces `local-sandbox.ts` whenever `NODE_ENV !== 'production'` even if `EXECUTION_MODE=cloud`, omits 503 fail-closed. |
| `path-sanitizer.ts` | `src/lib/execution/path-sanitizer.ts` | Partially implemented | Blocks `\0`, `..`, shell metachars, start-anchored drive letters, `-` flag segments, `.env*`/`.git`/`node_modules`, OS prefixes, 512 KB/2 MB/20 file limits. Gaps: no symlink `realpathSync` check, no extension allowlist, does not block `sitecustomize.py`, misses mid-path `C:` and Windows reserved names (`CON`, `NUL`), no duplicate-path check. |
| `benchmark/run` & `worker.ts` `queue()` | `src/app/api/v1/benchmark/run/route.ts`, `src/worker.ts:61-107` | Partially implemented / Missing | Auth+IDOR checked on `/benchmark/run`, but missing `validateProjectFiles`, `ALLOWED_LANGUAGES`, and rate limiting. Calls `executeInCloudRunner` directly. `CORTEX_QUEUE` is NOT bound in `wrangler.jsonc`, and `queue()` drops `stdin`. |
| Static `[compiler]` SEO Pages | `src/app/[compiler]/**` | Fully implemented (static inspection) | SSG pages calling `executeInCloudSandbox` anonymously with stdin/Ctrl+Enter; JSON-LD serializes static config only. |

## 2. Execution Routing & Language Drift Summary

- Client routing (`src/lib/execution/engine.ts:50-329`): `html`/`css` -> Preview; `sql` (IDE) -> `/api/v1/sql/execute`; non-challenge `js`/`ts` -> Web Worker; everything else -> `POST /api/v1/execute` (15s timeout, up to 4 retries on 429) with browser fallback on 502/503/504/`system_error` (JS/TS Worker, Python Pyodide, C/C++ `traceCppProgram`, SQL `traceSqlProgramSync`).
- Server routing (`config.ts:65-82`): `docker` -> `docker-sandbox`; `development` (non-prod only) -> `local-sandbox`; default/prod/CF Workers -> `cloud-runner` (Judge0 -> Piston -> Wandbox). Worst-case sequential timeout = 5s + 8s + 6s = **19s** (exceeds 15s client abort timeout!).
- **Missing rate limiting** on `/api/v1/arena/run`, `/api/v1/arena/submit`, `/api/v1/benchmark/run`, `/api/v1/classrooms/[id]/arena/run`, and `/api/v1/sql/execute`.
- **No circuit breaker / server retries / health tracking** on third-party providers; student source code & stdin are transmitted to public Judge0 CE / Wandbox without disclosure or opt-out.
- **Version drift**: `ruby`, `csharp`, `swift`, `dart`, `lua`, `perl`, `fsharp`, `sql`, `haskell` show major version discrepancies across `src/config/languages.ts`, Judge0 IDs, and Piston runtime metadata.
- **Deployment gap**: `wrangler.jsonc` defines zero `JUDGE0_*`, `PISTON_URL`, `WANDBOX_URL`, `EXECUTION_MODE`, or `CORTEX_QUEUE` bindings; `cloud-runner.ts`/`config.ts` read `process.env` rather than `globalThis.env`.

## 3. Verified Critical/High Security Findings

1. **[CRITICAL] Pyodide on main thread without Worker or SRI** (`src/lib/execution/wasm-runner.ts:2880-2900`, verified directly): full DOM/cookie/`fetch` access, tab-freezing infinite loops, unverified CDN load, permissive CSP (`'unsafe-eval' 'wasm-unsafe-eval' 'unsafe-inline' blob: https://cdn.jsdelivr.net`, `connect-src https:`).
2. **[CRITICAL] Unauthenticated `/api/v1/terminal` bypasses mode/limits/fail-closed checks** (`src/app/api/v1/terminal/route.ts:43,399-449`).
3. **[HIGH] Isolate-local, cookie-bypassable, header-spoofable rate limiter** (`src/app/api/v1/execute/route.ts:16-30`, verified directly; `src/lib/execution/rate-limiter.ts:12,39,92`); absent on 5 execution routes.
4. **[HIGH] `local-sandbox.ts` `sitecustomize.py` bypass** (`src/lib/execution/local-sandbox.ts:142-158`, verified directly) + full host FS/RAM/CPU/PID exposure.
5. **[HIGH] Third-party student code exfiltration & `PISTON_URL` drift** (`src/lib/execution/cloud-runner.ts:137-140`, verified directly); missing `memory_limit_exceeded` mapping; 19s fallback > 15s client timeout.
6. **[HIGH] Missing validation/rate limits on `/benchmark/run` & `/classrooms/[id]/arena/run`**; `CORTEX_QUEUE` unbound and drops `stdin`.

## 4. Test Coverage & Blind Spots

- `tests/tier5-adversarial-hardening.ts` (in `npm test`) runs only static checks and inline regex tests — zero live execution, Judge0 mock, Docker, WASM, or API security tests.
- `scripts/test-execution-security.ts` has stale/weak assertions (Test 10 ignores `CONNECTED` on exit 0; Test 15 asserts `true`; Test 20 hits 25 requests against a 45/min limiter).
- Blind spots: `cloud-runner.ts` fallback/status mapping, `docker-sandbox.ts`, `wasm-runner.ts` Worker/Pyodide, `/api/v1/execute` auth/CORS/rate-limit/503 fail-closed, `sitecustomize.py` bypass, `terminal/route.ts` non-prod host fallback.
