# Module 8: Complete System Architecture — Audit Findings (Read-Only)

Status: Completed (static read-only inspection; zero application code modified; tests not executed; all secret literals redacted).

## 1. Tech Stack & Runtime Architecture

- **Frontend**: Next.js `^15.2.0`, React `^19.0.0`, Vinext `^1.0.0-beta.9` + `@vinext/cloudflare` `^1.0.0-beta.7`, Vite `^8.2.2`, `@vitejs/plugin-rsc` `^0.5.34`, Tailwind CSS `^3.4.4`, Monaco Editor `^0.49.0`, Yjs `^13.6.32`, PeerJS `^1.5.5`, `@huggingface/transformers` `^4.3.2` (aliased to `transformers.web.js`).
- **State**: Zero Zustand/Redux. Three React Contexts (`ThemeContext`, `ClassroomContext` [4,026 lines], `FollowTeacherContext`) plus hooks and local state. Surface: 36 App Router `page.tsx` routes and 146 API `route.ts` handlers (down from 152 after removing the 6 `/api/v1/ai/*` cloud Gemini routes on 2027-01-01).
- **Compiler/Build flags**: `reactStrictMode: false`, `eslint.ignoreDuringBuilds: true` (`next.config.mjs:6-10`); `tsconfig.json` `strict: false`, `noImplicitAny: false`, `strictNullChecks: true`; `vite.config.ts:47` **`minify: false`**.
- **Backend**: Cloudflare Workers entry `src/worker.ts` wrapping Vinext fetch handler, exporting `ClassroomRoomDO` and `queue()` consumer. Local/Node fallback uses `node:sqlite` (`DatabaseSync`, WAL) + `node-ws-server.ts` (2,189 lines) + `Dockerfile`/`docker-compose.yml`.

## 2. Cloudflare Bindings Matrix (`wrangler.jsonc` & build scripts)

- `ASSETS`: `dist/client`, `not_found_handling: "none"`.
- `DB` (D1): `cortex-db` (prod) / `cortex-staging-db` (staging).
- `CLASSROOM_ROOM_DO`: SQLite-backed Durable Object (`new_sqlite_classes` v1), though `durable-object.ts` exclusively uses KV API (`state.storage.get/put`), never `state.storage.sql`.
- `ASSETS_BUCKET` (R2): **Missing in prod**, present only in `env.staging` (`cortex-staging-assets`), and **explicitly deleted** by both `prepare-production-wrangler.mjs:66` and `prepare-staging-wrangler.mjs:33` — silent fallback to ephemeral isolate-local `Map`.
- `CORTEX_QUEUE`: **Missing in prod and staging**, though `worker.ts:66` implements `queue()` and `benchmark/run/route.ts` attempts to enqueue.
- `CF_VERSION_METADATA`: bound in prod and staging.
- Compatibility: `compatibility_date: "2026-09-05"`, `compatibility_flags: ["nodejs_compat"]`, `keep_vars: true`, `cache.enabled: true`.
- Plaintext `vars`: `wrangler.jsonc:56` stores staging `CORTEX_SESSION_SECRET` (redacted); `prepare-production-wrangler.mjs:40-53` injects 7 hardcoded fallback secret/key literals (redacted) into `dist/server/wrangler.json`.

## 3. Database & Migration Summary

- **60 unique platform tables** (42 in `migrations/` + 18 runtime-only drift) + 3 SQL sandbox fixture tables (`students`, `courses`, `enrollments`).
- **16 migration files (`0001`–`0015`)**: `0003_fix_classrooms.sql` is an exact duplicate of `0001_initial_schema.sql` (11,756B); duplicate prefix `0012_` (`0012_email_verification_otps.sql` and `0012_project_file_versions.sql`); `preflight-deployment-check.mjs` only validates `0001`–`0009`.
- **18 runtime-only tables** (skipped on D1 because `ClassroomDatabase.init()` returns early on D1): `platform_feedback`, `classroom_whiteboards`, `classroom_presentations`, all 9 `lockdown_*` tables, `sql_query_history`, `benchmark_collab_rooms`, all 3 `learning_*` tables, and `rate_limits`. Also runtime-only ALTER columns (`classroom_members.suspended_at/*`, `submissions.project_id/snapshot_json`, `exam_sessions.submission_receipt/answer_digest`, `lockdown_audit_checkpoints.key_id`).
- **Fragmented local SQLite files**: `data/cortex_classroom.db` (+ 4.1 MB WAL), `.cortex/data/arena.db`, `.cortex/data/learning.db`, `.cortex-data/benchmark-collab.db`, and 573 `data/practice/sql_*.db` files.
- **Backup & DR**: No automated backup cron, D1 Time Travel config, or RPO/RTO policy; manual CLI scripts `scripts/cortex-d1-backup.ts` and `scripts/cortex-db-backup.ts` only.

## 4. Security Headers & CSP (`next.config.mjs:29-73`)

- Present: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, deprecated `X-XSS-Protection`, and CSP.
- Weaknesses: `'unsafe-eval'`, `'unsafe-inline'`, `connect-src ... https: wss: ws:` (broad exfiltration surface), `form-action 'self' https://accounts.google.com` (omits `github.com`).
- Missing: **No `Strict-Transport-Security` (HSTS)**, **no `COOP`/`COEP`** (so `crossOriginIsolated` is `false`, forcing ONNX/Qwen WASM single-threaded mode).

## 5. CI/CD, Observability, Scalability & Cost

- **CI/CD**: Single workflow `.github/workflows/classroom-ci.yml` runs `npx tsc --noEmit`, `npm run test:classroom`, and `npm run build` — **omits** `npm test` (all 10 E2E tiers), `npm run build:vinext`, secret scanning, migration drift checks, and CDP browser tests. Default deploy path (`AGENTS.md`): push to `main` -> Cloudflare Git auto-sync.
- **Observability**: `CortexLogger` (`src/lib/classroom/logger.ts`) with recursive secret redaction + `apiHandler` error wrapper. Zero Sentry, OpenTelemetry, Analytics Engine, Logpush, or alerting. `health` and `health/internal` read `process.env` only and carry hardcoded monitoring secret fallback (redacted).
- **Performance & SPOFs**: Single D1 writer across 60 tables; unminified bundles (`dist/client` 211 files / 42.35 MB; `ort-wasm-*.wasm` 25.62 MB pruned from Workers static assets); P2P WebRTC mesh (`meshMaxPeers = 6`) without mandatory TURN/SFU; isolate-local rate limiters/caches/memory R2 fallback; single-threaded WASM AI + jsDelivr CDN SPOF; free public Judge0 CE/Piston/Wandbox rate limits; email delivery fails closed if Resend/SMTP unset.
- **Cost**: Designed for INR 0 / low-cost Cloudflare Free/Paid tier ($5/mo Workers Paid recommended for DO/CPU limits) + client-side WebGPU/Pyodide/MediaRecorder/P2P compute offloading.

## 6. Test Orchestration

- `npm run lint`: `tsc --noEmit` (4 GB heap).
- `npm test` (`tests/run-e2e.ts`): 10 opaque-box tiers (Tiers 1–5 + Local AI, Qwen3.5, Visualizer sync, Benchmark, SEO).
- `npm run test:classroom` (`scripts/run-classroom-tests.mjs`): 9 suites.
- Standalone: 16 `scripts/verify-*.{ts,mjs,cjs}` and 8 `scripts/audit-*.ts` scripts.
