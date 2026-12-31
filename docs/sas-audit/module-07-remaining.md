# Module 7: Remaining Platform Modules — Audit Findings (Read-Only)

Status: Completed (static read-only inspection; zero application code modified; tests not executed; all secret literals redacted).

## 1. Subsystem Implementation Status Matrix

| Module | Status | Key Storage / Runtime | Highest Risk |
| :--- | :--- | :--- | :--- |
| Auth, Profiles & Redis Cache | Implemented but not fully verified | D1/SQLite (`users`, `sessions`, `password_reset_tokens`, `email_verification_otps`, `user_private_data`, `rate_limits`) + Upstash Redis REST / Map | CRITICAL: Hardcoded Turnstile secret fallback; HIGH: no session revocation on password reset, GitHub unverified-email linking, OTP race/email bombing |
| Practice Hub & Challenges | Broken or potentially insecure (leak) | Client bundle (`src/lib/challenges/*`, 299 challenges) + isolated React state in `/ide` | CRITICAL: All 241 hidden test cases leaked in client JS / RSC payload |
| Arena & Competitive Coding | Broken or potentially insecure | `.cortex/data/arena.db` / D1 (`arena_workspaces`, `arena_submissions`) + `projectDb` | HIGH: Unauthenticated guest execution on `/run`, leaderboard `MIN(time)` spoofing across failed runs, zero rate limits |
| Benchmark & Compare + DO Collab | Broken or potentially insecure | `CLASSROOM_ROOM_DO` (`BENCHMARK:<roomId>`), fallback `.cortex-data/benchmark-collab.db` (`benchmark_collab_rooms`), `benchmark_workspaces`, `benchmark_runs` | CRITICAL: Zero auth, impersonation/eviction, unbounded WS sockets, arbitrary DO instantiation, no `Origin`/CSWSH or body caps |
| CortexLearn (Courses & Labs) | Partially implemented (catalog split) | `learning_courses`, `learning_lessons`, `learning_progress` (3 DB courses/4 lessons) vs `public/courses/*.json` (9 courses/324 items) | MEDIUM: Dual-catalog FK mismatch risk in D1; `lessonsCount` metadata drift |
| Visualization / Step Tracer | Broken or potentially insecure | Server runner (Py/JS/TS) + deterministic TS engines (C/C++/SQL); 6 active / 10 planned langs | HIGH: Cross-user mutable globals in `sql-adapter.ts`; unauth `bodyFiles` exec, wildcard CORS |
| Admin / Feedback / Notifications / Health / Version / Video | Broken or potentially insecure | D1 (`platform_feedback`, `notifications`) + `public/videos/finalcortex.mp4` | CRITICAL: Cross-user notification injection (`POST /api/v1/notifications`); HIGH: hardcoded monitoring secret fallback |
| Landing / Legal / Suites / SEO | Fully implemented (static inspection) | Server Components, `robots.ts`, `sitemap.ts`, `src/config/seo.ts`, `src/lib/seo/site-manifest.ts` | LOW: Unescaped `<` in JSON-LD `JSON.stringify` |

## 2. Verified Critical & High Security Findings (All Secret Literals Redacted)

1. **[CRITICAL] Cross-user notification injection IDOR** (`src/app/api/v1/notifications/route.ts:82-110`, verified directly): `POST` allows any authenticated user to inject arbitrary notifications targeting any `targetUserId` and `classroomId` without role or membership check.
2. **[CRITICAL] Hardcoded Turnstile secret fallback** (`src/lib/auth/turnstile.ts:14-16,30-34`): hardcoded production secret literal aliased to test constant (redacted).
3. **[CRITICAL] Hidden test cases leaked to client** (`src/app/challenges/page.tsx:1,15`, `src/app/challenges/[id]/page.tsx:63`): `'use client'` page bundles all 299 challenges including 241 hidden test cases; `[id]/page.tsx` passes unsanitized `ssrChallenge` into RSC payload, bypassing server redaction.
4. **[CRITICAL] Benchmark DO Collab unauthenticated access, impersonation & DoS** (`src/worker.ts:187-191`, `src/lib/benchmark/benchmark-do-handler.ts:170-215`, verified directly): routed before Classroom auth; zero auth, zero `Origin`/CSWSH check, no `roomId` charset/length cap (unlimited DO creation), spoofable `clientId`, unbounded `fallbackSockets`, no HTTP/code/field caps.
5. **[HIGH] Hardcoded monitoring secret fallback & timing leak** (`src/app/api/v1/health/internal/route.ts:25-33`, verified directly; `health/route.ts:69-76`): reads `process.env` only, reuses session/internal secrets, hardcoded fallback literal (redacted), non-constant-time `===`.
6. **[HIGH] GitHub OAuth unverified-email account linking** (`src/app/api/v1/auth/github/callback/route.ts:165-179`, verified directly): falls back to unverified email to match/link existing accounts (Google callback properly checks `email_verified === true`).
7. **[HIGH] Password reset & OTP abuse gaps**: `reset-password/route.ts:55-60` skips revoking existing sessions, lacks rate limit, non-atomic token use; `forgot-password/route.ts` lacks rate limit/Turnstile, interpolates unescaped `user.name` in HTML email, leaks existence via 500 vs 200; `send-verification-otp/route.ts` & `register/route.ts` lack IP rate limit/Turnstile, non-atomic OTP attempt check.
8. **[HIGH] Plaintext staging session secret in `wrangler.jsonc:56`** (redacted); `validateStartupSecrets` omits `CORTEX_SESSION_SECRET`, `TURNSTILE_SECRET_KEY`, and `CORTEX_MONITORING_SECRET`.
9. **[HIGH] Cross-user race in SQL visualizer adapter** (`src/lib/visualization/adapters/sql-adapter.ts:20-22,40,98`): module-level mutable globals `lastPreparedSql`/`lastPreparedFile`.
10. **[HIGH] Arena leaderboard spoofing & unauth exec** (`src/lib/arena/db/index.ts:224-237`, `arena/run/route.ts`): `MAX(score)` + `MIN(execution_time_ms)` computed across separate submissions; exposes raw `user_id`; unauthenticated guest execution and zero rate limits on `/run` and `/submit`.

## 3. Notable Medium/Low Findings

- Hardcoded fallback `TEACHER_INVITE_CODES` array in `src/lib/auth/email-otp.ts:12-18` (literals redacted).
- PBKDF2 = 100k iterations (OWASP 2023 recommends 600k; Workers CPU budget constrains); `constantTimeCompare` returns early on length mismatch; `login`/`register` return `sessionId` in JSON body alongside `HttpOnly` cookie; login/OAuth do not delete prior session row; `login` skips Turnstile if `Host` contains `localhost`/`127.0.0.1`; `logout` lacks CSRF check.
- `src/lib/cache/redis.ts`: sends value inside URL path (`/set/{key}/{value}/EX/{ttl}`), always populates isolate-local `memoryCache` (stale reads on Redis errors).
- `benchmark/run/route.ts`: missing `validateProjectFiles`, body cap, `runType` enum check, rate limit; `worker.ts` `queue()` drops `stdin` and `CORTEX_QUEUE` is unbound.
- `feedback/route.ts`: unauth/unrate-limited POST; Discord/Slack webhook injection (`@everyone`); leaks `FEEDBACK_RECIPIENT_EMAIL`/`SMTP_USER`.
- `welcome-email.ts`: sets `welcomeEmailSent: true` before sending.
- `private-data.ts`: reuses `getLiveSessionSigningSecret()` via SHA-256 for AES-256-GCM BYOK encryption; returns decrypted `geminiApiKey` on GET.
- `src/app/api/video/route.ts`: sync `fs.openSync` without `try/finally`, unvalidated `Range` bounds (unused on CF Workers where `env.ASSETS` serves `/videos/*`).
- `src/app/api/v1/version/route.ts`: publicly discloses `sqlite3-wal`, `samlFederationStatus: 'BLOCKED'`, `codeSigningStatus: 'UNSIGNED'`, `budgetConstraint: 'INR 0'`.
- `JSON.stringify` inside `dangerouslySetInnerHTML` JSON-LD does not escape `<` as `\u003c`.

## 4. Test Coverage & Blind Spots

- Existing tests: `practice-hub.test.ts`, `benchmark-workspace.test.ts`, `learn-data.test.ts`, `learn-e2e.test.ts`, `learn-browser-e2e.ts`, `seo-audit.test.ts`, `visualizer-engines.test.ts`, `visualizer-active-file-sync.test.ts`, `teacher-account-preservation.test.ts`.
- Blind spots: `POST /api/v1/notifications` IDOR, `benchmark-do-handler.ts` auth/CSWSH/DoS, GitHub unverified email linking, `reset-password` session revocation, OTP race/abuse, `sql-adapter.ts` concurrency, `health` secret fallback.
