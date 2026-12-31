# CORTEX UNIVERSAL CODE PLATFORM

**Complete Software Architecture Specification & Technical Assessment**

*Consolidated Enterprise Architectural Audit, Security Evaluation, Database & API Reference, and Institutional Readiness Report*

- **Document ID**: `CORTEX-SAS-MASTER-2027-V1.1`
- **Classification**: Institutional Technical Specification — For College Higher Authorities, Technical Faculty & Engineering Leadership
- **Repository Baseline**: Git commit `bf1b592` (`7db7454` + `bf1b592` atop `3a0de1f`) + uncommitted 2027-01-01 Gemini removal (`146` API routes)
- **Last Updated Date**: 2027-01-01 (initial read-only audit 2026-12-31)
- **Audit Mode**: Strictly Read-Only Static Source, Migration, Config, Native Client & Documentation Analysis
- **Source Reports Consolidated**: 247 discovered repository reports (9 Tier 1 primary audits, 10 Tier 2 baseline docs, 228 Tier 3 historical phase/lockdown/release/pilot archives; 22 course-lesson markdown files excluded)
- **Prepared By**: Principal Software Architect & Enterprise Security Audit Role

---

## 2. Document Control and Version Information

### 2.1 Document Metadata

| Attribute | Value |
| :--- | :--- |
| Document Title | Cortex Universal Code Platform — Complete Software Architecture Specification & Technical Assessment |
| Document Identifier | `CORTEX-SAS-MASTER-2027-V1.1` |
| Version | `1.1` (Local-Only AI & Post-Gemini-Removal Update) |
| Release Date | 2027-01-01 |
| Authoritative Code Baseline | Commit `bf1b592` + uncommitted Gemini removal (branch `main`) |
| Workspace Scope | `D:/Lpu lecture ppt/Sem 3/CSE 276/Project/Codex` |
| Target Audience | College Management, HODs, Technical Faculty, Security Reviewers, Platform Engineers |
| Redaction Policy | All hardcoded secrets, staging fixtures, fallback keys, static OTPs, and magic bypass strings redacted as `[REDACTED]` |
| Emoji Governance | Strict zero-emoji compliance per `AGENTS.md` and `TC4.1`/`TC4.2` |
| Companion Index | `documentation/final/CORTEX_REPORT_SOURCE_INDEX.md` |

### 2.2 Revision History

| Version | Date | Baseline | Description |
| :--- | :--- | :--- | :--- |
| `0.1` | 2026-09-12 | `710982e` | Historical Phase 10 Production Security Audit (`reports/platform-milestones/CORTEX_PRODUCTION_SECURITY_AUDIT.md`) |
| `0.2` | 2026-10-31 | Staging RC | Historical Phase 4.8 benchmarks, Phase 4 test summary, and RC1/RC3 Lockdown closure archive |
| `0.3` | 2026-11-12 to 2026-11-20 | Pre-`bf1b592` | `docs/classroom-architecture-audit.md`, `CORTEX_CLASSROOM_FUNCTIONALITY_REPORT.md`, and `ARCHITECTURE.md` |
| `0.9` | 2026-12-31 | `bf1b592` | Complete 8-module read-only SAS audit (`docs/sas-audit/module-01..08.md` and `CORTEX_COMPLETE_ARCHITECTURAL_ANALYSIS.md`) |
| `1.0` | 2026-12-31 | `bf1b592` | Consolidated 30-section Master Software Architecture Specification & Enterprise A4 PDF |
| `1.1` | 2027-01-01 | `bf1b592` (uncommitted) | Complete removal of Google Gemini REST integration, all 6 `/api/v1/ai/*` routes (152 -> 146 API routes), BYOK UI/vault wiring, and obsolete scripts; migrated Compare AI eval to local Qwen3.5; re-verified `npm run lint` and `npm test` (61/61 tests, 3,691/3,691 assertions) |

### 2.3 Evidence Authority & Conflict-Resolution Rules

1. **Primary Authority (Tier 1)**: Direct static inspection of source code, SQL migrations, infrastructure configuration, build scripts, and native kiosk clients at commit `bf1b592` (2026-12-31).
2. **Baseline Context (Tier 2)**: Core repository docs (`ARCHITECTURE.md`, `PROJECT.md`, `README.md`, `docs/COLOR_SYSTEM.md`, `docs/classroom-architecture-audit.md`, `CORTEX_CLASSROOM_FUNCTIONALITY_REPORT.md`, `TEST_INFRA.md`, `AGENTS.md`). Where these describe superseded designs (e.g., Prisma/Postgres or 17 languages), Section 29.1 records the discrepancy explicitly.
3. **Historical Archive (Tier 3)**: 228 dated phase, lockdown, SEB, release, pilot, and milestone reports from September-November 2026. Historical test metrics are preserved with their original environment and dates, never represented as re-executed at `bf1b592`.
4. **Verification Honesty**: Because this consolidation and its underlying Tier 1 audit are strictly read-only, no live production probes, exploit scripts, or new runtime test runs were executed in this cycle. Encrypted Cloudflare Worker secrets, dashboard R2 provisioning, and live HTTP response headers remain explicitly marked unverified from the local repository alone.

---

## 3. Table of Contents

<!-- AUTO_TOC -->

---

## 4. Executive Summary

**Cortex Universal Code Platform** is a unified, edge-first computer science education platform that integrates five institutional capabilities inside one browser-accessible architecture: (1) a multi-language Cloud IDE with SQL and visualization tooling, (2) real-time Live Classrooms with WebRTC audio/video, collaborative Monaco CRDT editing, whiteboards, presentations, and project teams, (3) structured interactive learning (`CortexLearn`) alongside 299 algorithmic/SQL challenges (`Practice Hub` and `Arena`) and split-pane `Benchmark`/`Compare` workspaces, (4) **100% local AI assistance** combining zero-cost in-browser **Qwen3.5-0.8B / 2B** (WebGPU/WASM) with deterministic offline heuristics (cloud Google Gemini and `/api/v1/ai/*` removed on 2027-01-01), and (5) an online examination engine with Safe Exam Browser (SEB) and experimental native Lockdown client integration.

Built on **Next.js 15.2 / React 19 / Vinext** targeting **Cloudflare Workers**, **Cloudflare D1 (SQLite)**, and **Durable Objects (`ClassroomRoomDO`)**, the repository spans **36 App Router pages**, **146 API route handlers** (down from 152 after removing the 6 `/api/v1/ai/*` routes), **60 unique platform database tables**, **30 configured languages (23 executable)**, **299 challenges**, **9 JSON-backed courses (324 items)**, and **16 SQL migration files**.

### 4.1 Key Architectural Strengths

- **Edge-First Cost Efficiency**: Offloads LLM inference (Qwen3.5), JS/TS execution, Pyodide Python, `MediaRecorder` lecture capture, `fflate` ZIP bundling, and P2P WebRTC media to student devices, targeting a near-zero / low-cost Cloudflare operating footprint.
- **Solid Real-Time Primitives**: `ClassroomRoomDO` uses WebSocket Hibernation tagging, serialized auth attachments, unicast WebRTC signaling (preventing room-wide ICE/SDP leakage), bounded in-memory maps, debounced storage flush, and `alarm()` recovery.
- **Strong Selected Security Controls**: PBKDF2-SHA256 (`100,000` iterations) with constant-time compare (commit `7db7454`), domain-separated HMAC-SHA256 internal subkeys (`live_session`, `team_preview`, `internal_rpc`), magic-byte upload checks (25 MB cap, `nosniff`, `sandbox` CSP), D1 `seb_consumed_tokens` UNIQUE replay table, CAS updates on `/classrooms/.../submit`, salted+peppered emergency-exit OTP redemption, and `CortexLogger` recursive secret redaction.
- **Broad Functional Maturity**: Rich classroom, team studio, practice, learning, visualization, and SEO surfaces with a documented uniform color system (`docs/COLOR_SYSTEM.md`) and zero-emoji repository governance (`AGENTS.md`).

### 4.2 Summary of Critical Risks & Readiness Blockers

Despite strong individual subsystems, **as of commit `bf1b592`, Cortex is NOT production-ready for high-stakes institutional examinations or strict multi-tenant isolation without completing Phase 0 (P0) and Phase 1 (P1) remediation**:

- **P0 Critical Security Exposure**: Unauthenticated/spoofed-RBAC Lockdown admin routes (`retention`, `policy`, `telemetry`); auto-provisioned `exam_sessions` in `/lockdown/submit` and `/lockdown/sync-answers` bypassing timers, attempt caps, and ACLs; hardcoded secret/key/OTP fallbacks across build scripts and runtime files (`prepare-production-wrangler.mjs`, `turnstile.ts`, `db/index.ts`, `health/internal`, `wrangler.jsonc`, `security.ts`, `seb-security.ts`, `email-otp.ts`, `config/env.ts`, `ipc-bridge.ts` — all `[REDACTED]`); SEB bypass via plaintext `.seb` `browserExamKey` and raw `x-seb-client-*` headers; unauthenticated legacy `/api/v1/classroom/**` routes and PeerJS cloud signaling; unauthenticated `/api/v1/terminal`; cross-user notification injection IDOR (`POST /api/v1/notifications`); unauthenticated Benchmark DO WebSocket relay (`BENCHMARK:<roomId>`); all 241 hidden challenge test cases shipped in client JS / RSC payloads; cross-teacher Question Bank duplication IDOR; and main-thread Pyodide execution without Worker or SRI.
- **Major Operational & Functional Defects**: Production R2 binding (`ASSETS_BUCKET`) is missing and explicitly stripped by `prepare-production-wrangler.mjs:66` (ephemeral isolate-local `Map` fallback); 18 of 60 database tables exist only in runtime DDL skipped on D1; `QuestionBankModal` writes JSON keys that `exam-grader.ts` ignores (silently misgrading bank-created objective questions); `extend-time` always returns HTTP 403; Classroom/Exam `aiPolicy` remains unenforced on local Qwen3.5; IDE Convert mode discards user code and sends HTTP `PUT` (405) on overwrite; and Windows native Lockdown (`MainWindow.cs:12`) uses legacy WinForms IE/Trident `WebBrowser` rather than WebView2 as claimed in older documentation.

### 4.3 Institutional Readiness Verdict at a Glance

| Deployment Context | Verdict at `bf1b592` | Primary Conditions / Blockers |
| :--- | :--- | :--- |
| Internal Demos & Sandboxed Self-Study | Suitable with caveats | Public Judge0/Wandbox rate limits, CDN dependency (cloud Gemini & `verify-key` removed 2027-01-01) |
| Live Classroom Teaching & Formative Practice | Conditional after P0 fixes | Production R2 binding, disable legacy `/api/v1/classroom/**`, WS `Origin` check, hidden test redaction |
| Graded University Assignments | Not ready (P0 + P1 required) | SEB raw-header bypass, hidden test leaks in `GET /submissions` and WS broadcasts, `aiPolicy` bypass, single-isolate attempt mutex |
| High-Stakes / Proctored Institutional Exams | Not ready (major remediation) | Lockdown admin auth bypass, session auto-provision, hardcoded audit keyring, legacy IE WinForms kiosk, doc-vs-code drift |

---

## 5. Platform Vision, Objectives and Scope

### 5.1 Institutional Problem Statement

Higher-education computer science departments typically operate disconnected toolchains: local desktop compilers (environment mismatch across lab and personal devices), general-purpose video conferencing (poor code legibility and zero shared AST/editor state), external competitive coding portals (disconnected from course rosters and gradebooks), cloud AI chatbots (unbounded policy bypass and external data exposure), and commercial lockdown browsers (recurring per-student licensing fees).

### 5.2 Platform Vision & Strategic Objectives

Cortex consolidates these workflows into a single browser-first institutional platform designed around five objectives (synthesized from `PROJECT.md`, `README.md`, and verified code):

1. **Zero-Install Multi-Language Access**: Deliver instant browser coding, SQL querying, step visualization, and algorithm practice across 30 configured languages without forcing students to configure local compilers.
2. **Synchronous Active Learning**: Combine low-latency WebRTC audio/video with CRDT-synchronized Monaco editors, teacher-followed surfaces, interactive whiteboards, presentations, Q&A polls, and team studios.
3. **Structured Curriculum & Formative Mastery**: Pair self-paced courses (`CortexLearn`) with isolated `Practice Hub` problem solving, competitive `Arena` scoring, and side-by-side `Benchmark`/`Compare` analysis.
4. **Low-Cost Edge Sustainability**: Leverage Cloudflare Workers, D1, Durable Objects with WebSocket Hibernation, and client-side WebGPU/WASM offloading to sustain student cohorts at near-zero recurring cost.
5. **Auditable Assessment Integrity**: Provide sectioned, randomized, adaptively branched examinations with server-side grading, hash-chained audit logs, SEB integration, and supervised desktop kiosk options — honestly bounded by browser security limits.

### 5.3 Scope of This Specification

This specification covers: (a) the complete active codebase across all 8 audited architectural domains at commit `bf1b592`; (b) cross-referencing of all 247 discovered repository reports; (c) reconciliation of historical documentation claims against current source code; (d) defensive security assessment across client, API, real-time, execution, AI, and desktop kiosk layers; and (e) a phased remediation roadmap. Out-of-scope items include active penetration testing against live production hosts, modification of application code, disclosure of secret literals, and audit of curriculum lesson prose (`scripts/content/*.md`).

---

## 6. Complete Platform Module Inventory

Status taxonomy applied uniformly across this document:

- **Fully implemented and verified**: Complete in source and corroborated by static/contract evidence (runtime tests not re-executed in this read-only audit).
- **Implemented but not fully verified**: Substantively built in source, lacking full multi-isolate/edge/E2E verification or having minor defects.
- **Partially implemented**: Core path exists, but major features, UI wiring, or edge parity are missing.
- **UI-only or placeholder**: Interface or local stub exists without durable backend integration.
- **Planned or missing**: Referenced by types, docs, or config, but absent from code.
- **Broken or potentially insecure**: Exhibits verified functional breakage or Critical/High security vulnerabilities.

| # | Module / Subsystem | Primary Paths | Storage / Runtime | Implementation Status | Key Evidence / Highest Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Classroom Core (CRUD, Roles, Join, Teams) | `src/app/classroom/**`, `src/app/api/v1/classrooms/**` | D1/SQLite (`classrooms`, `classroom_members`, `project_teams`) | Implemented but not fully verified | CSRF missing on 5 team routes; `teams/studio` raw email leak; `Math.random()` codes |
| 2 | Classroom Live Transport (DO / WS / SSE) | `durable-object.ts`, `node-ws-server.ts`, `stream/route.ts` | `CLASSROOM_ROOM_DO`, `live_sessions`, `classroom_events` | Broken or potentially insecure | Unfiltered SSE replay; DO `POST` auth & ACL gaps; no WS `Origin` check |
| 3 | Classroom Legacy Routes & PeerJS | `src/app/api/v1/classroom/**`, `collab-sync.ts` | In-memory manager + DB writes + PeerJS Cloud | Broken or potentially insecure | Unauth room create & `existingId` teacher impersonation; unauth WS/SSE |
| 4 | Classroom File Storage | `src/lib/classroom/storage.ts`, `announcements/upload`, `resources/upload` | R2 staging only; prod falls back to `Map` | Partially implemented | `prepare-production-wrangler.mjs:66` deletes `r2_buckets` |
| 5 | Classroom Attendance / Roll Call | `migrations/0015_*.sql`, `ClassroomContext.tsx:486` | Schema only; client memory + CSV | UI-only or placeholder | Zero API routes and zero DB CRUD methods |
| 6 | Live Class SFU Video Relay | `src/lib/classroom/sfu-adapter.ts`, `live/sfu-token/route.ts` | Local HMAC stub | Planned or missing | No Cloudflare Calls/LiveKit integration; reuses `'internal_rpc'` |
| 7 | IDE Editor & Workbench | `src/app/ide/page.tsx`, `CortexIdeShell.tsx`, `MonacoCodeEditor.tsx` | CDN Monaco v0.49, React state/hooks | Implemented but not fully verified | 4,146-line monolith; `haskell`/`elixir` plaintext; hidden `saveStatus` |
| 8 | IDE Projects, Files, Import/Export & Versions | `src/app/api/v1/projects/**`, `src/lib/project/db/index.ts` | D1/SQLite (`projects`, `project_files`, `project_file_versions`) | Broken or potentially insecure | ZIP import traversal/wipe; zero CSRF; version/export/download UI missing |
| 9 | IDE GitHub Integration | `api/v1/projects/[id]/github/**`, `auth/github/**` | D1/SQLite (`github_connections`, `project_github_links`) | Broken or potentially insecure | Plaintext OAuth tokens; URL path injection; zero frontend UI |
| 10 | IDE Terminal (PowerShell + Fallback) | `TerminalPanel.tsx`, `powershell-engine.ts`, `api/v1/terminal/route.ts` | Client virtual shell + Pyodide + server fallback | Broken or potentially insecure | Unauthenticated `/api/v1/terminal`, unwhitelisted `gcc`/`g++` flags |
| 11 | IDE SQL Editor & Engine | `src/lib/sql/database-engine.ts`, `api/v1/sql/**` | Node `node:sqlite` child / stateless cloud fallback | Implemented but not fully verified | Child inherits `process.env`; missing `sql_query_history` migration |
| 12 | IDE Debugger, Preview, Collab & Modals | `DebuggerPanel.tsx`, `WebPreviewPanel.tsx`, `broker.ts`, `SettingsModal.tsx` | Trace/regex stepper; `blob:` URL; `BroadcastChannel` | Broken or potentially insecure | `WebPreviewPanel` same-origin `blob:` XSS; `SettingsModal` unrendered |
| 13 | Cloud Code Execution (`cloud-runner.ts`) | `src/lib/execution/cloud-runner.ts`, `api/v1/execute/route.ts` | Judge0 CE -> Piston -> Wandbox | Broken or potentially insecure | Cookie/IP rate-limit bypass; 19s chain > 15s abort; third-party code send |
| 14 | Local & Docker Sandboxes | `src/lib/execution/{local,docker}-sandbox.ts` | Host spawn (dev) / Docker CLI (5/23 langs) | Broken or potentially insecure | `sitecustomize.py` bypass; `docker-sandbox` lacks seccomp & TS/multi-file |
| 15 | Client WASM Runners (Worker / Pyodide) | `src/lib/execution/wasm-runner.ts` | Blob Worker (JS/TS) / Main-thread Pyodide v0.27.0 | Broken or potentially insecure | Pyodide runs on main thread w/o Worker or SRI; full DOM/cookie access |
| 16 | Local In-Browser AI (Qwen3.5-0.8B / 2B) | `src/lib/ai/**`, `AIAssistantPanel.tsx` | `@huggingface/transformers`, WebGPU/WASM, IDB v2 | Implemented but not fully verified | Single-threaded WASM (no COOP/COEP); no mobile/RAM checks |
| 17 | Cloud AI (Gemini) & `/api/v1/ai/*` | Removed (`src/app/api/v1/ai/**`, `env.ts`) | 6 routes + Gemini REST + BYOK removed 2027-01-01 | Removed (2027-01-01) | Local Qwen3.5 only; `aiPolicy` still open on client |
| 18 | Examinations & Question Bank | `components/classroom/exams/**`, `exams/**`, `question-bank/**` | D1/SQLite (`exams`, `exam_*`, `question_bank`) | Broken or potentially insecure | `duplicate` IDOR; Bank-to-grader key mismatch; `extend-time` 403 |
| 19 | Lockdown API, SEB & Audit Ledger | `api/v1/lockdown/**`, `src/lib/lockdown/**`, `seb-*.ts` | D1/SQLite (`lockdown_*`, `seb_consumed_tokens`) + Maps | Broken or potentially insecure | Unauth `retention`/`policy`/`telemetry`; auto-provisioned sessions; SEB bypass |
| 20 | Native Kiosk Clients (Win/Electron/macOS) | `apps/cortex-lockdown-{windows,desktop,macos}/` | WinForms IE `WebBrowser` / Electron / Swift stub | Broken or potentially insecure | Unsigned Windows binary w/ legacy IE; Electron exit backdoor; macOS stub |
| 21 | Auth, Users, Profiles & Redis Cache | `src/app/api/v1/auth/**`, `src/lib/auth/**`, `cache/redis.ts` | D1/SQLite + Upstash Redis REST / `Map` | Implemented but not fully verified | Hardcoded Turnstile secret; GitHub unverified email; reset skips revoke |
| 22 | Practice Hub & Challenges | `components/practice/**`, `app/challenges/**`, `lib/challenges/**` | Client bundle (299 challenges) + isolated IDE state | Broken or potentially insecure | All 241 hidden test cases leaked in client JS / RSC payload |
| 23 | Arena & Competitive Coding | `api/v1/arena/**`, `src/lib/arena/**` | `.cortex/data/arena.db` / D1 (`arena_*`) | Broken or potentially insecure | Leaderboard `MIN(time)` spoofing; guest exec; zero rate limits |
| 24 | Benchmark, Compare & DO Collab | `components/benchmark/**`, `compare/**`, `benchmark-do-handler.ts` | `CLASSROOM_ROOM_DO` (`BENCHMARK:*`), `benchmark_*` | Broken or potentially insecure | Zero auth, CSWSH, spoofable `clientId`, unbounded sockets/DO creation |
| 25 | CortexLearn (Courses & Labs) | `components/learn/**`, `app/learn/**`, `public/courses/*.json` | 3 DB courses vs 9 JSON courses (324 items) | Partially implemented | Dual-catalog FK drift; stale `lessonsCount` metadata |
| 26 | Code Visualization / Step Tracer | `components/visualization/**`, `lib/visualization/**` | 6 active adapters (Py/JS/TS/C/C++/SQL), 10 planned | Broken or potentially insecure | `sql-adapter.ts` mutable global race; unauth exec; wildcard CORS |
| 27 | Admin, Feedback, Notifications, Health, Video | `app/admin/**`, `api/v1/{admin,feedback,notifications,health,version}`, `api/video` | D1/SQLite (`platform_feedback`, `notifications`) | Broken or potentially insecure | `POST /notifications` IDOR; hardcoded monitoring fallback secret |
| 28 | Landing, Legal, Suites & SEO | `src/app/{page,privacy,terms,security,suites}/**`, `sitemap.ts`, `robots.ts` | Next.js Server Components + edge cache headers | Fully implemented and verified | Minor: escape `<` as `\u003c` in JSON-LD `JSON.stringify` |

---

## 7. Classroom Ecosystem — Complete Architecture

*Primary Source Evidence*: `docs/sas-audit/module-01-classroom.md` (with historical contrast against `docs/classroom-architecture-audit.md` and `CORTEX_CLASSROOM_FUNCTIONALITY_REPORT.md`).

### 7.1 Functional Architecture & Core Subsystems

Cortex Classroom integrates an LMS management hub (`src/app/classroom/page.tsx`, ~4,029 lines) with a synchronous multi-module Live Class workspace (`src/app/classroom/[roomId]/live/[sessionId]/page.tsx` and `LiveClassroomClient.tsx`). Deep links via `/classroom/[roomId]` and `/room/[roomId]` redirect into `/classroom?classroomId=...`, assignment solve views, exams, or teams.

- **Classroom CRUD, Join, Archive & Restore** (`src/app/api/v1/classrooms/**`): Authenticated REST routes enforcing role checks (`teacher`/`admin` creation), CSRF (`verifySameOriginRequest`), `application/json` content types, `sanitizeClassroomSettings`, UUID-backed `classroomId`, 8-character `joinCode`, and student-side `joincode` redaction. Minor gaps: `POST /classrooms` sets lowercase `coursecode` whereas `PATCH [id]` sets camelCase `courseCode`; `PATCH action=restore` skips join-code rotation (unlike `POST /restore`); `restore/route.ts:40` and `code/route.ts:12` use `Math.random()`; join routes lack rate limiting; `DELETE ?permanent=true` omits cleaning up R2/fallback storage blobs.
- **Membership, History, Analytics & Leaderboard**: `members/route.ts:32-47` queries `ClassroomRoomDO /presence` for authoritative online status, and `DELETE`/`PATCH /members/[userId]` log to `lockdown_audit_log` (swallowed `.catch(() => {})`) with bounded suspension up to 365 days. Defects: `members/route.ts:52` ignores `memberVisibility: 'teachers_only'`; removing/suspending a member does not kick active DO WebSockets; expired-suspension mismatch exists between `verifyClassroomMembership` (`auth.ts:487`) and `verifyAccess` (`auth.ts:535`); `leaderboard/route.ts:14` returns 403 instead of 401 when unauthenticated.
- **Announcements, Messages & Resources**: Magic-byte signature checks (`validateUploadedFileSignature`), 25 MB upload cap, MIME allowlists, sanitized filenames, `X-Content-Type-Options: nosniff`, and `sandbox` CSP download headers. However, `messages/route.ts:103` permits students to set `recipientType: 'announcement'`, skips verifying `recipientId` membership on DMs, and omits `x-cortex-internal-auth` when dispatching to DO (lines 121-137, ignoring `!res.ok`, breaking live message broadcasts in production). Crucially, production `r2_buckets` is deleted by `prepare-production-wrangler.mjs:66`, causing uploads to vanish on isolate recycle.
- **Assignments, Submissions & Grades**: Hidden test cases are stripped in `tester.ts:213`, `GET /assignments`, `GET /assignments/[asgId]`, and `GET /submissions/[subId]`. Distributed submission rate limiting enforces 1 req / 5s per student+assignment, with 512 KB code caps and mass-assignment `allowedFields` guards. Defects: `GET /submissions` (`submissions/route.ts:53-65`) fails to strip hidden test cases from `testResults`; `POST /assignments` (`line 229`) and `PATCH /assignments/[asgId]` (`line 221`) broadcast full unredacted objects including hidden tests and `sebQuitPasswordHash` over WS; `AssignmentsModule.tsx:961` emits `ASSIGNMENT_SUBMITTED` with full submission code to all peers; `POST /submit` leaks `similarStudentName` to the submitting student (`line 236`); `reserveAssignmentAttempt` (`db/index.ts:2227-2263`) relies on a single-isolate JS mutex; and `void finalizeSubmission()` lacks `ctx.waitUntil`.
- **Project Teams** (`[id]/teams/**`): Domain-separated HMAC `team_preview` token (1h TTL) backs auto-assign preview/publish. Defects: 5 mutating team routes lack `verifySameOriginRequest`; `teams/studio/route.ts:50` exposes raw `userEmail` to students and guests; `auto-assign/publish` is non-transactional and skips lock/membership re-checks; `[teamId]/members/[userId]/route.ts:90` skips checking target membership in `teamId`.
- **Attendance / Roll Call**: Migration `0015_classroom_teams_and_attendance.sql` and `classroom/db/index.ts:842-862` define `attendance_sessions` and `attendance_records`, yet zero API routes and zero DB CRUD methods exist. Tracking runs strictly in client memory (`ClassroomContext.tsx:486`) with formula-safe CSV export (`src/lib/classroom/csv.ts`). *(Reconciliation note: `CORTEX_CLASSROOM_FUNCTIONALITY_REPORT.md` from 2026-11-18 stated attendance tables were removed; `0015` subsequently re-introduced the unused schema.)*

### 7.2 Live Class UI Modules & Client Collaboration

Twelve modular Live Class UI components run inside `LiveModuleErrorBoundary` wrappers under `ClassroomProvider` and `FollowTeacherContext`: `PreJoinLobby`, `MeetingStageModule` (active-speaker sorting, 12 tiles/page, Data Saver, Push-to-Talk), `ChatSidebar` (Q&A upvoting, polls up to 6 options, transcript `.txt` — capped at 50 messages in DO storage, NOT persisted to SQL `messages`), `ParticipantsSidebar` (host mute/lock/block/remove, formula-safe CSV export), `CodeStudioModule` (broadcast/observe/visualize), `WhiteboardModule` (16ms point batching, optimistic concurrency `VERSION_CONFLICT` 409, `localStorage` fallback), `PresentationModule` (JSZip PPTX XML importer, laser pointer), `AssignmentsModule` (Web Worker JS/TS evaluator with 1s watchdog; regex heuristics for partial C++/Python snippets), `ResourcesModule`, `useLectureRecorder` (zero-cost client `MediaRecorder`), and `lectureExport` (JSZip lecture bundle).

### 7.3 Classroom Transport & Storage Topology

<!-- svg:classroom-transport -->
```mermaid
flowchart TB
    Browser["Browser Client (ClassroomContext + WebSocketClient)"]
    Worker["Cloudflare Worker (src/worker.ts)"]
    Auth["ClassroomAuth (Session Cookie / live_session Token / Guest Opt-In)"]
    DO["ClassroomRoomDO (Hibernation + KV Storage + Alarm)"]
    NodeWS["node-ws-server.ts (Port 3002, Dev/Node Fallback)"]
    SSE["SSE Stream (/api/v1/classrooms/[id]/stream)"]
    D1["Cloudflare D1 / node:sqlite"]
    R2["R2 ASSETS_BUCKET (Staging Only; Prod = Memory Map)"]

    Browser -->|"WSS /api/v1/classrooms/[id]/ws"| Worker
    Worker -->|"Pre-upgrade Auth + Membership Check"| Auth
    Auth -->|"x-cortex-internal-auth (internal_rpc)"| DO
    DO -->|"Debounced Flush / Alarm / Last-Socket Close"| D1
    Browser -.->|"Dev / Node Fallback"| NodeWS
    Browser -.->|"Catchup ?sinceSequence=N"| SSE
    SSE -->|"getMissedEvents()"| D1
    Worker -.->|"Attachments / Resources"| R2
```

### 7.4 Legacy Routes, WebRTC Media & Classroom Risks

- **Legacy `/api/v1/classroom/**` & `collab-sync.ts`**: Broken and insecure — unauthenticated room creation inserts real DB `teacher` rows; unauthenticated `action=join` accepts spoofable `existingId` (impersonating teachers — still relied upon by `tests/teacher-account-preservation.test.ts:105-120`); `GET [roomId]` leaks DB roster and code via `?requesterRole=admin`; `GET [roomId]/events` runs unauthenticated WS/SSE with zero ACL or byte caps; `collab-sync.ts:232-275` connects to public PeerJS cloud signaling using predictable unauthenticated IDs.
- **WebRTC Mesh & SFU Stub**: `ice-servers.ts` supports dynamic RFC 5766 HMAC TURN, static TURN, managed JSON, and STUN fallback. `sfu-adapter.ts` does NOT call Cloudflare Calls or LiveKit — it only mints a local HMAC token reusing `'internal_rpc'` purpose (`line 125`). Guests admitted by `/live/session` receive HTTP 403 on `/live/ice-servers` and `/live/sfu-token`.
- **Pre-D1 Doc Contrast**: `docs/classroom-architecture-audit.md` (2026-11-12) reflects an early prototype lacking D1, Durable Objects, exams, and teams; it is retained only as historical origin context.

---

## 8. IDE — Integrated Development Environment

*Primary Source Evidence*: `docs/sas-audit/module-02-ide.md` (reconciled against `ARCHITECTURE.md` and `docs/COLOR_SYSTEM.md`).

### 8.1 Editor Core, Languages, IntelliSense & Formatting

- **Monaco Integration**: `@monaco-editor/react` v4.6.0 / `monaco-editor` v0.49.0 loaded from **jsDelivr CDN** (no `loader.config` self-hosting). Defines 5 custom themes (`cortex-dark`, `practice-dark`, `cs-dark`, `cortex-light`, `practice-light`). Uses `JetBrains Mono` (`Fira Code` is named in font stack but not loaded in `layout.tsx`). No Monaco `DiffEditor` or CodeLens is registered.
- **Language Support (30 Configured)**: Exact config in `src/config/languages.ts` defines **23 executable languages** (`python`, `javascript`, `typescript`, `cpp`, `c`, `java`, `csharp`, `go`, `rust`, `php`, `ruby`, `kotlin`, `swift`, `r`, `dart`, `sql`, `bash`, `lua`, `perl`, `scala`, `haskell`, `elixir`, `fsharp`) matching `ALLOWED_LANGUAGES`, plus **7 non-executable** (`json`, `yaml`, `xml`, `html`, `css`, `markdown`, `plaintext`). Note: **`haskell` and `elixir` map to `monacoLang: 'plaintext'`** (no syntax highlighting). Copy drifts across `16+`, `17`, `20`, and `25+`.
- **IntelliSense & Formatting**: Native CDN web workers (JS/TS/JSON/CSS/HTML), static snippets for **8 languages only** (`cpp`, `c`, `python`, `javascript`, `typescript`, `java`, `rust`, `go`), and opt-in local Qwen3.5-0.8B ghost-text completion. **No LSP client/server exists.** Formatting uses a custom client scanner (`code-formatter.ts`, not Prettier) for JSON, brace languages, Python, and SQL.

### 8.2 Workspace, Files, Terminal, SQL, Preview & Debugger

| Capability | Actual Implementation | Verified Gap / Risk |
| :--- | :--- | :--- |
| Project & File Persistence | D1/SQLite (`projects`, `project_files` with virtual `parentId`, `project_file_versions` pruning to 20); guests volatile in React memory | Missing CSRF on all mutations; `sql_query_history` missing migration; `0012_` collision |
| File Upload / Export / Import | Client ZIP export (`fflate`), server `POST /upload` & `POST /import`; server `/export` & `/download` unwired in UI | `import/route.ts:40-90` lacks path traversal guard, zip-bomb cap, and wipes all files; `uploadResult.uploadedFiles` mismatch (`ide/page.tsx:1554`) |
| GitHub Link & Sync | OAuth (`mode=link`, `repo` scope) + `/github` & `/github/sync` REST routes | Plaintext `github_connections.access_token`; unvalidated `owner`/`repo`/`branch` URL path injection; zero frontend UI |
| Tabs & Split Routing | Decoupled `openFileIds`, `?tab=` deep links (`files`, `practice`, `benchmark`, `learn`), resizable code/viz split | No pin/dirty-dot/drag-reorder/reopen-tab/multi-file split; `PracticeSidebar.tsx` unused |
| Terminal | Client PowerShell 7.4 simulation (`powershell-engine.ts`) + Pyodide/Worker + server `POST /api/v1/terminal` | No PTY; `POST /api/v1/terminal` is unauthenticated, no CSRF, spoofable IP, unwhitelisted `gcc`/`g++` flags |
| SQL Engine | Node 22 `node:sqlite` child process (5s timeout, 5 dialect transpilations, regex sandbox) / stateless cloud fallback on Workers | Child inherits full `{ ...process.env }` (only deletes `NODE_OPTIONS`); cloud fallback returns `col_1, col_2...` & empty schema |
| Web Preview | Inline `<iframe sandbox="allow-scripts allow-modals">` + Desktop/Tablet/Mobile toggles | `handleOpenInNewTab` (`WebPreviewPanel.tsx:79-85`) opens parent-origin `blob:` URL (same-origin XSS); raw `</style>`/`</script>` interpolation |
| Visual Debugger | Trace-playback stepper (`/api/v1/visualize`) or static regex line stepper (`extractVariablesUpToLine`) | Not a real DAP/GDB/PDB debugger; Watch does dict lookup only; `F5`/`F10`/`Shift+F11` unbound (`F11` is fullscreen) |
| Error Diagnostics & Quick Fix | ReDoS-hardened `diagnostics-parser.ts` (64 KB / 200 lines) -> Monaco `deltaDecorations` + 0ms deterministic local regex fix (`Local Engine`) | Does not call `monaco.editor.setModelMarkers` (Problems/F8 misses server errors); Gemini Stage 2 removed |
| Autosave, Collab & Modals | 800ms debounce with `expectedUpdatedAt` (409 conflict API); `IdeGuidedTour` (7 steps); `FeedbackModal` | `CortexIdeShell.tsx:194` hides `saveStatus`; several `PATCH`es skip `expectedUpdatedAt`; `handleConvertActiveFile` sends `PUT` (405); `CollaborationBroker` is local `BroadcastChannel` only; `SettingsModal` (895L) unrendered; `DiffModal` never opened; `ShareModal` emits unsafe `sandbox="allow-scripts allow-same-origin"` |

### 8.3 End-to-End IDE User Journey

<!-- svg:ide-journey -->
```mermaid
flowchart LR
    Open["1. Open /ide (Skeleton + Auth)"] --> Proj["2. Load/Create Default Project"]
    Proj --> File["3. Create/Open File (5-Tier Detect)"]
    File --> Edit["4. CDN Monaco Edit (Snippets + Qwen3.5)"]
    Edit --> Save["5. 800ms PATCH (expectedUpdatedAt)"]
    Save --> Run["6. Run (Preview / SQL / engine.ts)"]
    Run --> Out["7. OutputPanel (Diagnostics + Stdin)"]
    Out --> Fix["8. Quick Fix / Trace Stepper"]
    Fix --> Edit
```

1. **Open `/ide`**: Renders `IdeWorkspaceSkeleton`; authenticated users load or auto-create empty `Default Project`; guests stay volatile (`files: []`). Passing `?projectId=` unauthenticated redirects to `/login`.
2. **Create/Open File**: Empty explorer prompts `"Let's create your first project"`; 5-tier `language-detector.ts` inspects override, extension, shebang, content heuristics, and fallback.
3. **Edit**: Monaco mounts from jsDelivr with custom theme, `JetBrains Mono`, built-in workers, 8-lang snippets, and optional Qwen3.5 ghost text.
4. **Save**: 800ms debounced `PATCH` with `expectedUpdatedAt` (conflict status hidden by `CortexIdeShell`). Guests lose edits on refresh.
5. **Execute & Diagnose**: HTML/CSS -> `WebPreviewPanel`; SQL -> `/api/v1/sql/execute` (or stateless cloud fallback); others -> `engine.ts` (Section 9). Diagnostics render via `deltaDecorations`.
6. **Iterate**: Quick Fix runs 0ms offline regex repair in `InlineQuickFixWidget` (`Local Engine`; Gemini Stage 2 removed 2027-01-01); Debugger replays traces or steps regex lines.

---

## 9. Code Execution and Compilation Infrastructure

*Primary Source Evidence*: `docs/sas-audit/module-03-execution.md`.

### 9.1 Multi-Tier Routing Hierarchy & External Providers

<!-- svg:execution-routing -->
```mermaid
flowchart TD
    Client["Client Run Request (engine.ts)"] -->|"HTML / CSS"| Preview["WebPreviewPanel srcDoc"]
    Client -->|"SQL (IDE)"| Sql["POST /api/v1/sql/execute (node:sqlite / cloud)"]
    Client -->|"JS / TS (non-challenge)"| JsW["Blob Web Worker (8s terminate)"]
    Client -->|"All Other / Challenges"| API["POST /api/v1/execute (15s abort, 4x 429 retry)"]
    API --> Mode{"getExecutionMode()"}
    Mode -->|"docker"| Docker["docker-sandbox.ts (5/23 langs)"]
    Mode -->|"development (non-prod)"| Local["local-sandbox.ts (host spawn)"]
    Mode -->|"default / prod / Workers"| Cloud["cloud-runner.ts"]
    Cloud -->|"1. 5s Deadline"| J0["Judge0 CE (23/23 langs)"]
    J0 -->|"Fail/Queue"| Piston["Piston (8s; unset PISTON_URL skips)"]
    Piston -->|"Fail"| Wandbox["Wandbox (6s; 9/23 langs)"]
    API -.->|"502/503/504 Fallback"| BFB["Browser Fallback: Worker / Pyodide / C++ & SQL Tracers"]
```

- **Judge0 CE** (`cloud-runner.ts:8-32,433-568`): Exact 23/23 language ID mapping matching `ALLOWED_LANGUAGES`. Reads `JUDGE0_API_URL`/`KEY`/`HOST` from `process.env` only (ignoring `globalThis.env`). Uses plain UTF-8 JSON (only `additional_files` uses base64 ZIP), 5,000ms deadline, polling `GET /submissions/{token}?base64_encoded=false` every <=400ms. Never emits `memory_limit_exceeded`; unknown IDs fall back silently to Python `113`.
- **Piston** (`cloud-runner.ts:131-228`): Reads `process.env.PISTON_URL` only; returns `null` when unset (ignoring `src/config/env.ts:60` default). 8,000ms timeout, no auth header, hardcodes `memoryUsageMb: 16`.
- **Wandbox** (`cloud-runner.ts:116-126,235-377`): Covers only 9/23 languages with hardcoded compiler tags (`go-1.27.4`, `rust-1.100.0`, etc.), 6,000ms timeout, no CPU/memory limits.
- **Timing & Drift Defects**: Worst-case sequential timeout is `5s + 8s + 6s = 19s`, exceeding `engine.ts`'s 15s client abort timeout. Major runtime version drift exists across `config/languages.ts`, Judge0 IDs, and Piston metadata for `ruby`, `csharp`, `swift`, `dart`, `lua`, `perl`, `fsharp`, `sql`, and `haskell`. Zero circuit breakers, server retries, or caching exist. Student source code and stdin are sent to public third-party APIs (`ce.judge0.com`, `wandbox.org`) with no user disclosure.
- **Per-Route Divergences**: `/api/v1/terminal` (`terminal/route.ts:438-449`) forces host `local-sandbox.ts` whenever `NODE_ENV !== 'production'` (even if `EXECUTION_MODE=cloud`), omitting concurrency slots and 503 fail-closed checks. `/benchmark/run`, `/classrooms/[id]/arena/run`, and `worker.ts:76-83` invoke `executeInCloudRunner` directly. `CORTEX_QUEUE` is unbound in `wrangler.jsonc`, and `worker.ts:66-107` drops `stdin`.

### 9.2 Isolation, Resource Limits & Security Matrix

Global defaults (`src/lib/execution/config.ts:7-16`): `maxCpuTimeSec=10`, `maxWallTimeSec=15`, `maxMemoryMb=256`, `maxProcesses=30`, `maxFileSizeBytes=512 KB`, `maxProjectSizeBytes=2 MB`, `maxFileCount=20`, `maxOutputSizeBytes=1 MB`.

| Control | `cloud-runner.ts` | `docker-sandbox.ts` | `local-sandbox.ts` (dev only) | `wasm-runner.ts` (Worker / Pyodide) |
| :--- | :--- | :--- | :--- | :--- |
| CPU / Wall Time | Judge0 <=10s/15s (5s HTTP); Wandbox none | `<=10s` wall, `--cpus 1.0` | 1s-15s wall; no CPU quota | JS/TS: 8s terminate; Pyodide: 10s Promise race (cannot stop loop) |
| Memory Cap | Judge0 <=256 MB; others none | `--memory 256m --memory-swap 256m` | None (host RAM) | None (browser heap unbounded) |
| Output Cap | 1 MB post-receipt slice | 1 MB check before append | 1 MB check before append | None (unbounded) |
| PID Limit | Judge0: 30 | `--pids-limit 30` | None (fork bombs unblocked) | Single thread / Worker |
| Network | Provider-side | `--network none` | Bypassable Python `sitecustomize.py` hook | Full same-origin `fetch`/`XHR`/`WS` |
| FS / User / Seccomp | Provider-side | `1000:1000`, `--read-only`, `--cap-drop ALL`, `no-new-privileges`, `/workspace:ro`; no seccomp/`--ulimit` | Host OS user, full host FS; 9-var env scrub | Worker: no DOM; Pyodide: **main thread + full DOM/cookies** |
| Key Defects | Public third-party exposure; `PISTON_URL` drift | Only 5/23 langs; no `compilation_error`; breaks typed TS & multi-file C/C++ | `sitecustomize.py` skips hook (`lines 142-158`); POSIX `setsid` escapes kill | Pyodide v0.27.0 no SRI (`line 2882`), persistent singleton, unrestricted `pypi.org` |

### 9.3 Execution Rate Limiting & `path-sanitizer.ts` Audit

- **Rate Limiter (`src/lib/execution/rate-limiter.ts`)**: Pure isolate-local `Map` (`executionRateLimiter`: 45 req/60s, 6 concurrent; `aiRateLimiter`: 20/60s, 2; `githubRateLimiter`: 10/60s, 3). `execute/route.ts:16-30` keys on unverified `cortex_session` cookie slice `(0, 16)` (trivial bypass via fake cookies) and checks spoofable `x-forwarded-for` before `cf-connecting-ip`. Five routes completely lack rate limiting: `/arena/run`, `/arena/submit`, `/benchmark/run`, `/classrooms/[id]/arena/run`, and `/sql/execute`.
- **Path Sanitizer (`src/lib/execution/path-sanitizer.ts`)**: Blocks `\0`, `..`, shell metachars, start-anchored drive letters, `-`-prefixed flag segments, `.env*`/`.git`/`node_modules`, and OS top-level prefixes. Gaps: no symlink `realpathSync` check, no extension allowlist, does **not** block `sitecustomize.py`, misses mid-path `C:` and Windows reserved names (`CON`, `NUL`), and misses duplicate-path checks.
- **Container Deployment Gap**: Root `Dockerfile` runs Next.js as `root` with `chmod 777 /app/data` and contains no Docker CLI/socket, so `docker-sandbox.ts` cannot run inside it.

---

## 10. AI Ecosystem and Integrations

*Primary Source Evidence*: `docs/sas-audit/module-04-ai.md`.

### 10.1 Local-Only AI Architecture (Cloud Gemini Removed 2027-01-01)

<!-- svg:ai-dual-tier -->
```mermaid
flowchart LR
    UI["AIAssistantPanel / Practice Mentor / Benchmark Optimize / Compare / Ghost Text"]
    Coord["model-coordinator.ts (Transition Queue + Mutual Exclusion)"]
    ChatW["chat.worker.ts (Qwen3.5-2B-ONNX, 1.32-1.47 GB)"]
    InlineW["inline.worker.ts (Qwen3.5-0.8B-ONNX, 558-619 MB)"]
    HF["HuggingFace Hub + IDB v2 Range Resume + Browser Cache"]
    CDN["jsDelivr ONNX Runtime WASM (ort-wasm pruned >25 MiB)"]
    Offline["assistant.ts (0ms Deterministic Regex Quick Fix + Stub Convert)"]
    Removed["REMOVED 2027-01-01: 6 /api/v1/ai/* Routes + Gemini REST + BYOK"]

    UI --> Coord
    Coord --> ChatW
    Coord --> InlineW
    ChatW --> HF
    InlineW --> HF
    ChatW --> CDN
    InlineW --> CDN
    UI --> Offline
```

### 10.2 Feature Inventory: Genuine Local LLM vs. Deterministic Fallback

| AI Feature | Engine | Implementation Status | Key Technical / Risk Notes |
| :--- | :--- | :--- | :--- |
| IDE/Practice Chat, Explain, Optimize, Refactor | Local `Qwen3.5-2B-ONNX` | Implemented but not fully verified | Mocked tests only; `chat.worker.ts` 1024/2048 tokens, `<think>` suppressor, 10m idle dispose |
| Practice Question-Scoped Mentor | Local `Qwen3.5-2B-ONNX` | Implemented but not fully verified | UI prompt scoping only; confirmed no hidden test cases sent |
| Benchmark AI Optimize | Local `Qwen3.5-2B-ONNX` | Implemented but not fully verified | Streams via `modelCoordinator.streamGenerate` |
| Compare Complexity Evaluation | Local `Qwen3.5-2B-ONNX` | Implemented but not fully verified | Migrated off deleted `/api/v1/ai/chat` to `modelCoordinator.generate({ action: 'explain_code' })` |
| Inline Ghost-Text Completions | Local `Qwen3.5-0.8B-ONNX` | Implemented but not fully verified | Off by default, 400ms debounce, 50/20 line FIM; missing OOM fallback guard |
| Quick Fix (`Local Engine`) | Deterministic regex engine | Fully implemented and verified | 0ms local rules via `autoFixOffline` (mislabelled `offline_ast`, not a true AST parser) |
| Local `analyzeCode` & `fetchInlineSuggestion` | Deterministic local heuristics | Fully implemented and verified | Pure local execution; zero network or cloud API calls |
| IDE Language Convert | Deterministic starter template | UI-only / Broken | `ide/page.tsx:967` calls `convertCode()`, discarding source code for `toConfig.starterCode` |
| Cloud Gemini REST & 6 `/api/v1/ai/*` Routes | Google Gemini (removed) | Removed (2027-01-01) | Deleted 2027-01-01 (`analyze`, `autofix`, `chat`, `convert`, `suggest`, `verify-key`) |

### 10.3 Resumable Weights, Hardware Limits & AI Security Risks

- **Local Weight Delivery**: `@huggingface/transformers` v4.3.2 (`dist/transformers.web.js`). `resumable-hf-fetch.ts` uses **IndexedDB** (`cortex_hf_resume_v2`, 4 MB append-only chunks, HTTP `Range`/`206`/`416`) — NOT OPFS — then persists via Browser Cache API with `referrerPolicy: 'no-referrer'`. `prepare-production-wrangler.mjs:73-102` deletes `ort-wasm-*.wasm` > 25 MiB from `dist/client` (Workers asset limit), relying on jsDelivr CDN at runtime.
- **Hardware Detection Gap (`hardware.ts`)**: Probes `navigator.gpu.requestAdapter()` (`canCoHostBothModels` requires `maxBufferSize >= 2 GiB`). Forces `numThreads = 1; simd = true` when `!crossOriginIsolated` (always true because COOP/COEP headers are absent). Lacks Apple/mobile UA sniffing and `navigator.deviceMemory` checks.
- **Cloud Gemini & BYOK Removal (2027-01-01)**: Deleted all 6 `/api/v1/ai/*` route files, removed `GEMINI_API_KEY`/`GOOGLE_API_KEY` from `src/config/env.ts`, removed BYOK UI/props from `InlineQuickFixWidget.tsx`, `MonacoCodeEditor.tsx`, `SettingsModal.tsx`, and `ide/page.tsx`, and updated `seo.ts` and `privacy/page.tsx`. `user-private-store.ts:33` retains `'cortex_gemini_api_key'` strictly inside `STATIC_LOCAL_PRIVATE_KEYS` to purge legacy browser keys; `user_private_data.encrypted_secrets` remains unused for non-destructive schema compatibility (`db/index.ts` passes `null`). Zero user code leaves the browser for third-party cloud LLM APIs.
- **Remaining Local AI Policy Gap**: CRITICAL — Local Qwen3.5 still has zero server-side Classroom/Exam `aiPolicy` enforcement (UI `hideAiToggle` only), and `classroom/db/index.ts:1988` defaults to `'allowed'` (outside the `AIPolicy` union).
- **Local Prompt Injection**: Raw concatenation without XML delimiters; `fim-helpers.ts:76-85` susceptible to `</prefix>` / `<|im_end|>` control token injection. Positive: AI output renders as plain React text nodes (no `dangerouslySetInnerHTML` XSS).

---

## 11. Examination and Assessment Ecosystem

*Primary Source Evidence*: `docs/sas-audit/module-05-exams.md`.

### 11.1 Inventory & Schema Coupling

Comprises **27 exam API routes** (`src/app/api/v1/classrooms/[id]/exams/**`), **3 question-bank routes** (`src/app/api/v1/question-bank/**`), **11 UI components** under `src/components/classroom/exams/`, direct route `src/app/classroom/[roomId]/exam/[examId]/page.tsx` (defaults to `{ id: 'student_direct' }` before `/auth/me` resolves), core libraries (`exam-branching.ts`, `exam-grader.ts`, `exam-sanitizer.ts`), and 9 migration tables (`0004`–`0008`, `0011`, plus runtime-only columns `submission_receipt` and `answer_digest`). Zero coupling exists with `tester.ts`/`assignments` beyond SEB column parity.

### 11.2 End-to-End Examination Lifecycle

<!-- svg:exam-lifecycle -->
```mermaid
sequenceDiagram
    participant F as "Faculty (Builder / Bank / Branching)"
    participant API as "Exam APIs + D1"
    participant S as "Student (ExamRunnerModal)"
    participant L as "Lockdown / SEB Gate"

    F->>API: "POST /exams (draft/published/active)"
    F->>API: "POST /questions, /import-from-bank, /sections, /branching-rules"
    S->>API: "POST /exams/[examId]/start"
    API->>L: "SEB / restricted grant check (gaps in Sec 12)"
    API-->>S: "exam_sessions + shuffled order (branchingRules leaked)"
    loop "Exam Window (15s heartbeat + debounced autosave)"
        S->>API: "PUT /sessions/[sessionId]/responses (branch recomputed)"
        S->>API: "POST /heartbeat (serverTime -> monotonic clock) & /integrity-event"
    end
    alt "Timer Expiry or Manual Submit"
        S->>API: "POST /sessions/[sessionId]/submit (CAS in_progress -> submitted)"
    else "Faculty Action"
        F->>API: "POST /dashboard/candidates/[userId]/terminate"
    end
    API->>API: "gradeQuestionResponse() (programming stays pending)"
    F->>API: "PUT /submissions/[sessionId]/grade (hardcodes isPublished: true)"
```

### 11.3 Critical Defects, Grading Bugs & Lifecycle Manipulation Points

- **Cross-Teacher Question Bank IDOR** (`src/app/api/v1/question-bank/[id]/duplicate/route.ts:1-25`): Zero `teacher_id` ownership check; any teacher can clone another teacher's bank items including `correctAnswer` and hidden test cases.
- **Silent Misgrading of Question Bank UI Items**: `QuestionBankModal.tsx:246-252` writes `{ correctOptionId }`, `{ correctOptionIds, partialCredit: true }`, and `{ correctAnswer: boolean }`, while `exam-grader.ts:46-123` expects `optionId`/`selectedOptionId`, `optionIds`/`selectedOptionIds`, and `value`/boolean. Bank-created objective questions silently score 0 or negative marks.
- **Broken Time Extension (`extend-time`)**: `extend-time/route.ts:75-81` calls `enforceTimeExtension()`, which checks an isolate-local `sessionBindings` Map never populated by `bindSessionToPolicy()` anywhere in `src/` — always returns HTTP 403.
- **Adaptive Branching Rule Leak**: `exam-sanitizer.ts:120-171` strips answers, hidden tests, and SEB secrets, but leaves `exam.branchingRules` (including `conditionValue`) intact for students.
- **Missing Server Auto-Submit & Programming Auto-Grading**: No Worker cron/alarm exists; abandoned sessions stay `in_progress` indefinitely. `exam-grader.ts` accepts `options.trustedExecution`, which is **never passed anywhere in `src/`**, leaving all answered programming questions `pending` (0 pts). No SQL question type or exam rubric exists.
- **Other High/Medium Defects**: `lockdown/submit` and `sync-answers` auto-create missing `exam_sessions` (bypassing start/window/cohort/attempts/SEB); `responses`, `submit`, and `grade` skip verifying `question.examId === examId`; `grade` lacks upper-bound score clamping and hardcodes `isPublished: true`; missing CSRF on `start`, `questions/**`, `sections/**`, `responses`, `submit`, `heartbeat`, `integrity-event`, and all `question-bank/**` routes; **zero rate limiting across all exam/QB endpoints**; `start/route.ts` allows starting `ended`/`results_published` exams and has a stale `sessions` filter bug on expired attempts; `passingMarks: 0` coerces to `40`; `submit/route.ts` writes graded response rows before CAS update; `section.timeLimitMinutes` is unenforced; `ExamRunnerModal` recreates `setInterval` every second and clears `pendingQueueRef` before submit completes; `GET /analytics` CSV route is unused by UI.

---

## 12. Secure Examination Environment and Anti-Cheating Architecture

*Primary Source Evidence*: `docs/sas-audit/module-06-lockdown.md` (cross-referenced against `docs/lockdown/**`, `docs/SEB_DEPLOYMENT_GUIDE.md`, and `apps/`).

### 12.1 Honest Security Assurance Model (Never Cheat-Proof)

**No online examination software can be declared completely cheat-proof.** Institutional governance must distinguish four separate security properties across three deployment tiers:

<!-- svg:lockdown-boundaries -->
```mermaid
flowchart TB
    subgraph L1["Tier 1: Standard Browser Mode (Formative / Low-Stakes Only)"]
        B1["Guarantees: Server answer redaction, CAS submit, server deadline (on /classrooms/.../submit)"]
        B2["Best-Effort Only: 4 listeners (blur, visibilitychange, fullscreenchange, paste)"]
        B3["Cannot Stop: DevTools, extensions, CDP automation, OS multitasking, capture, external AI"]
    end
    subgraph L2["Tier 2: Managed Desktop Kiosk (Required for Medium/High Stakes)"]
        K1["Actual Windows WinForms app: UNSIGNED, legacy IE WebBrowser (NOT WebView2)"]
        K2["Required Rebuild: Code-signed WebView2 + nav allowlist + AppLocker/WDAC + VM/monitor block"]
    end
    subgraph L3["Tier 3: Supervised Physical Exam Room (Required for High-Stakes University Exams)"]
        P1["Controls: Physical ID check, 1 proctor / 30 seats, blocks phones, HDMI splitters, confederates"]
    end
    L1 --> L2 --> L3
```

| Assurance Property | Browser-Only Mode | Managed Kiosk / OS Lockdown | Physical Exam Room |
| :--- | :--- | :--- | :--- |
| **Prevention** | Answer redaction, CAS double-submit, server deadline (on `/classrooms/.../submit`) | OS task-switch, process kill, nav allowlist, VM/display block (when genuinely enforced & signed) | Phones, notes, HDMI splitters, USB macros, confederates |
| **Detection** | Bypassable `blur`, `tab_hidden`, `fullscreen_exit`, `paste_attempt` | Process/window/monitor/injection telemetry (requires attested client) | Human invigilator visual checks |
| **Deterrence** | Warning dialogs, honor notices | Restricted full-screen kiosk UX | Physical supervision & seat logs |
| **Forensic Auditability** | Response history & hash-chained `lockdown_audit_log` (once keyring/hash fixed) | Signed desktop telemetry + binary hash check | Signed attendance & incident reports |

### 12.2 Native Kiosk Clients: Verified Reality vs. Documented Claims

| Platform | Actual Source State | Served in `/lockdown/downloads` | Verified Gaps vs. Docs/UI Claims |
| :--- | :--- | :--- | :--- |
| **Windows (C# WinForms)** `apps/cortex-lockdown-windows/` | Real C# source, **unsigned** `.exe`/`.zip` | Yes (`isDigitallySigned: false`) | Uses legacy IE/Trident **`WebBrowser` (`MainWindow.cs:12`)**, **NOT WebView2**. No nav allowlist; `OnFormClosing` uncanceled; `autoTerminate = false`; VM/hash/monitor checks ignored or OK-bypassable; hardcoded `sess_lockdown_native`; weak `System.Random`; missing `WM_KEYDOWN`/`LLKHF_INJECTED`; invalid `%~dp0` in `.reg`. |
| **Desktop (Electron)** `apps/cortex-lockdown-desktop/` | TS prototype | No | Hardcoded emergency-exit bypass (two magic strings + one static 6-digit OTP, `[REDACTED]`, `ipc-bridge.ts:107-110`); unauthenticated IPC; `--windowed`/`--dev` unlocks kiosk & DevTools; `sandbox: false`, `webviewTag: true`, blanket permission grant. |
| **macOS (Swift)** `apps/cortex-lockdown-macos/` | ~180-line skeleton (5 files) | No (`BLOCKED`, `downloadUrl: null`) | `AppDelegate.swift:56-85` loads arbitrary URLs from `cortex-lockdown://` with zero host/scheme allowlist; no watchdog/telemetry/exit. |
| **Linux / Chromebook** | Does not exist | No | Not implemented. |

Documentation drift: `src/app/lockdown/page.tsx:390,401`, `docs/lockdown/master-release-closure/ADVERSARIAL_SECURITY_REVALIDATION.md`, `SECURITY_LIMITATIONS_DOCUMENT.md`, and `docs/SEB_DEPLOYMENT_GUIDE.md:30` describe WebView2, `EnvironmentValidator.cs`, `LocalBuffer.cs`, QPC timers, `LLKHF_INJECTED` filtering, `"military-grade"`, and `"Zero"` residual risk — none present in actual `apps/cortex-lockdown-windows/src/`.

### 12.3 Attack Vector Summary (Browser, API, Script, External & Server)

- **Browser/client manipulation**: `ExamRunnerModal.tsx:722-776` attaches only 4 listeners; lacks `copy`/`cut`/`contextmenu`/`keydown`/`beforeunload`/`resize`/print CSS/watermark; zero `navigator.webdriver`/CDP/extension detection.
- **Direct API manipulation**: Unauthenticated `retention`/`policy`/`telemetry`, auto-provisioned sessions in `lockdown/submit` & `sync-answers`, pre-exam question reads, downloadable plaintext BEK + raw `x-seb-client-*` header bypass, cross-classroom teacher downgrade in `pilot/route.ts`.
- **Script-based cheating**: Any student HTTP script can extract keys from `.seb`, dump questions pre-start, invent `sessionId`s for unlimited time/attempts, flood `integrity-event`, spoof peer telemetry, and DoS-burn 3-attempt exit OTPs.
- **External assistance & offline store**: Client-side camera/audio heuristics (`proctoring-engine.ts`) lack server stream attestation; offline backup uses unencrypted `localStorage` (`ExamRunnerModal.tsx:347,599`) or predictable metadata PBKDF2 keys (`answer-store.ts`).
- **Server integrity & non-durable registries**: Positive controls include D1 `seb_consumed_tokens` UNIQUE replay protection, CAS submit, `exam-sanitizer.ts`, HMAC receipts, and OTP CAS. Deficiencies include read-then-update TOCTOU in `lockdown_distributed_rate_limits` (`db/index.ts:5553-5583`), audit hash omitting `resource_id`/`target_student_id`/`target_exam_id`/`error_code`/`client_ip`, D1 `BEGIN IMMEDIATE`/JS mutex failing across isolates, hardcoded audit checkpoint keyring (`db/index.ts:5919,6000,6031-6034`, `[REDACTED]`), and isolate-local Maps for token revocation, launch-grant replay, sync sequence, and pilot revocations.

*(Full 20-item, 9-field vulnerability register with remediation layers and safe local/staging test cases is consolidated in Section 26.2.)*

---

## 13. Remaining Platform Modules

*Primary Source Evidence*: `docs/sas-audit/module-07-remaining.md`.

### 13.1 Practice Hub & Challenges (299 Problems)

- **Catalog**: `dsa` (161 problems, 159 hidden tests), `programming` (84 problems, 82 hidden), `sql` (54 problems, 0 hidden) — **299 total challenges, 241 hidden test cases**.
- **IDE Isolation**: Mounted inside `src/app/ide/page.tsx:2968-2985` via separate `activePracticeChallenge`/`practiceFile` state and `hideSidebar`, keeping practice files completely out of Explorer. `PracticeWorkspace.tsx:569,591` gates Run/Submit behind an authentication modal. `solution-harness.ts` wraps user class-only solutions with backend headers/drivers for execution.
- **Critical Leak**: `src/app/challenges/page.tsx` (`'use client'`) imports `CHALLENGES` directly, bundling **all 241 hidden test cases** (`stdin`/`expectedStdout`) into browser JS. `src/app/challenges/[id]/page.tsx:63` also passes unsanitized `ssrChallenge` into RSC/HTML payloads, bypassing server redaction in `/api/v1/arena/submit`.

### 13.2 Arena & Competitive Coding

- Backed by `arena_workspaces` and `arena_submissions` (`.cortex/data/arena.db` locally / D1 prod). `request-validation.ts` enforces 2 MB request / 1 MB total file caps.
- **High Defects**: Leaderboard (`src/lib/arena/db/index.ts:224-237`) computes `MAX(score)` and `MIN(execution_time_ms)` across **separate** submissions (a 0ms syntax error paired with a passing run reports a 0ms win) and exposes raw `user_id`. `/arena/run` permits unauthenticated guest execution with zero rate limits; `/arena/submit` also lacks rate limiting.

### 13.3 Benchmark, Compare & DO Collaboration

- Combines `CompareWorkspaceClient.tsx` (static Big-O heuristics via `complexity-analyzer.ts` + local Qwen3.5 comparison via `modelCoordinator.generate`), `BenchmarkWorkspace.tsx` (split multi-pane collaboration), `benchmark_workspaces`, `benchmark_runs`, and `benchmark_collab_rooms`.
- **Critical Auth Bypass**: `src/worker.ts:187-191` routes `/api/v1/benchmark/collab/:roomId/*` directly to `CLASSROOM_ROOM_DO.idFromName('BENCHMARK:' + roomId)` **before Classroom auth**. `benchmark-do-handler.ts:170-215` enforces **zero authentication**, **zero `Origin`/CSWSH check**, **no `roomId` charset/length cap** (unlimited DO creation), spoofable `clientId` impersonation/eviction, unbounded `fallbackSockets`, and no HTTP/code/field size caps. Fallback collab uses inconsistent DB path `.cortex-data/benchmark-collab.db`. `/benchmark/run` omits `validateProjectFiles`, body caps, `runType` enum validation, and rate limits.

### 13.4 CortexLearn (Courses & Labs)

- **Dual-Catalog Split**: DB-seeded `courses-data.ts` defines **3 courses / 4 lessons** (`cpp-fundamentals` [2, stale `lessonsCount: 3`], `python-dsa` [1, stale `lessonsCount: 2`], `rust-systems` [1]), while client `catalog.ts`/`loader.ts` loads **9 JSON courses / 324 items** from `public/courses/*.json` (`ai-agents` 29, `cyber-security-basics` 26, `ml-foundations` 41, `cpp-systems` 41, `web-js-architecture` 37, `python-dsa` 36, `python-programming-core` 47, `sql-design` 36, `data-science-pipelines` 31). `learning_progress` has foreign keys to `learning_courses`/`learning_lessons`, risking FK failures in D1 for JSON-only courses.
- **Security**: `NotesLessonView.tsx:354` uses `react-markdown ^10.1.0` without `rehype-raw` (safe against raw HTML XSS); `inlineMarkdown.tsx:41` allowlists `http(s)://`, `#`, `/`. `/api/v1/learn/progress` is auth-gated (1 MB cap, `user.id`-scoped).

### 13.5 Code Visualization / Step Tracer

- Registers **6 active adapters**: `python` (`sys.settrace`), `javascript` (Node `vm`), `typescript` (transpile + `vm`), `c`/`cpp` (deterministic TS `cpp-tracer.ts`), `sql` (deterministic TS `sql-visualizer.ts`). Ten languages (`java`, `csharp`, `go`, `rust`, `php`, `ruby`, `kotlin`, `swift`, `r`, `dart`) are marked `planned`.
- **High Defect**: `src/lib/visualization/adapters/sql-adapter.ts:20-22,40,98` uses module-level mutable globals (`lastPreparedSql`, `lastPreparedFile`), creating a cross-user race. `POST /api/v1/visualize` allows unauthenticated `bodyFiles` exec with wildcard CORS.

### 13.6 Admin, Feedback, Notifications, Health, Version, Video & SEO

- **Notifications IDOR (Critical)**: `POST /api/v1/notifications` (`notifications/route.ts:82-110`) lets any authenticated user insert arbitrary notifications for any `targetUserId` and `classroomId` without role or membership check (`GET`/`PATCH`/`PUT`/`DELETE` scope properly by `user.id`).
- **Health Probes (High)**: `health/route.ts:69-76` and `health/internal/route.ts:25-33` read `process.env` only (ignoring `globalThis.env`), reuse session/internal secrets, fall back to a hardcoded literal (`[REDACTED]`), and compare with non-constant-time `===`.
- **Admin & Feedback**: `GET /api/v1/admin/analytics` and `GET /api/v1/feedback` are properly admin-gated. `POST /api/v1/feedback` is unauthenticated/unrate-limited, permits Discord/Slack webhook injection (`@everyone`), swallows DB errors, and leaks `FEEDBACK_RECIPIENT_EMAIL`/`SMTP_USER`.
- **Version & Video**: `GET /api/v1/version` publicly exposes `sqlite3-wal`, `samlFederationStatus: 'BLOCKED'`, `codeSigningStatus: 'UNSIGNED'`, and `budgetConstraint: 'INR 0'`. `src/app/api/video/route.ts` uses sync `fs.openSync` without `try/finally` and unvalidated `Range` bounds (unused on Workers, where `env.ASSETS` streams `/videos/*`).
- **Landing, Legal, Suites & SEO**: All Server Components (`/`, `/privacy`, `/terms`, `/security`, `/suites/{ide,classroom,lockdown}`, `robots.ts`, `sitemap.ts`) with `X-Robots-Tag: noindex, nofollow` on private routes and `s-maxage=3600` on public SEO assets. Minor hardening: escape `<` as `\u003c` inside JSON-LD `JSON.stringify`.

---

## 14. Complete System Architecture

*Primary Source Evidence*: `docs/sas-audit/module-08-system.md`.

### 14.1 Cross-Module Edge & External Integration Architecture

<!-- svg:system-overview -->
```mermaid
flowchart TB
    subgraph Client["User Devices (Browser + Optional Desktop Clients)"]
        Web["Next.js 15 / React 19 UI (36 Pages, 3 Contexts)"]
        WASM["WebGPU/WASM: Qwen3.5 (0.8B/2B) + JS Worker + Pyodide"]
        Kiosk["WinForms IE WebBrowser (unsigned) / Electron / macOS Stub"]
    end

    subgraph Edge["Cloudflare Edge (src/worker.ts + Vinext)"]
        Worker["Worker fetch() + queue() Entrypoint"]
        DO["ClassroomRoomDO (Hibernation + KV Storage + Alarm)"]
        Assets["ASSETS (dist/client, 211 files, 42.35 MB)"]
        D1["Cloudflare D1 (cortex-db, 60 tables)"]
        R2["R2 ASSETS_BUCKET (Staging Only; Prod = Map)"]
        Q["CORTEX_QUEUE (Unbound in Prod & Staging)"]
    end

    subgraph External["External Services & CDNs"]
        Runners["Judge0 CE / Piston / Wandbox"]
        HF["HuggingFace Hub + jsDelivr CDN + PyPI"]
        OAuth["Google / GitHub OAuth & GitHub API"]
        Mail["Resend / SMTP + Turnstile + Upstash Redis"]
        RTC["Public STUN / Optional TURN / PeerJS Cloud"]
    end

    Web -->|"HTTPS / 146 API Routes"| Worker
    Web -->|"WSS (Classroom & Benchmark)"| Worker
    Kiosk -->|"cortex-lockdown:// & HTTPS"| Worker
    Web --> WASM
    WASM --> HF
    Worker --> Assets
    Worker --> DO
    Worker --> D1
    Worker -.->|"Prod falls back to memory Map"| R2
    Worker -.->|"Unbound - runs inline"| Q
    Worker --> Runners
    Worker --> OAuth
    Worker --> Mail
    Web --> RTC
```

### 14.2 External Services Dependency Matrix

| Service / Host | Purpose | Primary References | Availability / Risk |
| :--- | :--- | :--- | :--- |
| Judge0 CE (`ce.judge0.com`) | Primary remote execution | `config.ts:88-89`, `cloud-runner.ts` | Public rate limits, no SLA, code egress |
| Piston (`emkc.org/api/v2/piston`) | Fallback runner #1 | `src/config/env.ts:60`, `cloud-runner.ts:131` | Ignored unless `PISTON_URL` set |
| Wandbox (`wandbox.org/api/compile.json`) | Fallback runner #2 (9/23 langs) | `cloud-runner.ts:240-252` | Hardcoded compiler tags |
| Google Gemini REST API | Removed 2027-01-01 | Former `src/app/api/v1/ai/*/route.ts` | Eliminated (zero cloud LLM egress) |
| jsDelivr & Cloudflare CDNs | Monaco, Pyodide v0.27.0, ONNX WASM | `wasm-runner.ts:2881`, `hardware.ts:189` | Single external SPOF for browser tools |
| HuggingFace Hub & PyPI | Qwen3.5 weights; Pyodide `pip` | `hardware.ts:201`, `wasm-runner.ts:3125` | Blocked on restricted campus networks |
| Google & GitHub OAuth / API | SSO & repository sync | `api/v1/auth/{google,github}/**` | GitHub unverified email link bug |
| Resend & Nodemailer SMTP | OTP, password reset, welcome, feedback | `email-otp.ts`, `forgot-password/route.ts` | Fail-closed if unconfigured |
| Cloudflare Turnstile | Login bot protection | `turnstile.ts`, `login/route.ts` | Hardcoded fallback secret (`[REDACTED]`) |
| Upstash Redis (REST) | Optional username cache | `src/lib/cache/redis.ts` | Falls back to isolate-local `Map` |
| Discord / Slack Webhook | Feedback notifications | `feedback-service.ts:168-178` | Raw `@everyone` webhook injection |
| STUN / TURN / PeerJS Cloud | WebRTC NAT traversal / legacy sync | `ice-servers.ts`, `collab-sync.ts` | Mesh fails symmetric NAT w/o TURN |
| Google Fonts | Instrument Sans, Outfit, Inter, JetBrains Mono | `src/app/layout.tsx:122-125` | External font load |
| LMS / SEB Specs | LTI 1.3 & SEB XML DTD | `institutional-integration.ts`, `seb-security.ts` | LTI lib unused by routes |

---
## 15. Frontend Architecture

### 15.1 Framework, Build Stack & State Management

- **Core Stack** (`package.json:19-74`, `next.config.mjs:4-28`): Next.js `^15.2.0`, React `^19.0.0`, Vinext `^1.0.0-beta.9`, `@vinext/cloudflare` `^1.0.0-beta.7`, Vite `^8.2.2`, `@vitejs/plugin-rsc` `^0.5.34`, Tailwind CSS `^3.4.4`, Framer Motion `^14.13.0`, Lucide React `^0.400.0`, Three.js/OGL, KaTeX, `react-markdown ^10.1.0`, `jsPDF`, `jszip`, `fflate`, and `qrcode`.
- **Editor & AI Libraries**: `monaco-editor ^0.49.0` (loaded via CDN), `@monaco-editor/react ^4.6.0`, `yjs ^13.6.32` (`y-monaco`, `y-protocols`), `peerjs ^1.5.5`, and `@huggingface/transformers ^4.3.2` (aliased to `dist/transformers.web.js`; `sharp` and `onnxruntime-node` disabled).
- **State Architecture**: **Zero Zustand or Redux** exists in `src/`. Global state relies on **3 React Contexts** (`ThemeContext.tsx:27`, `ClassroomContext.tsx:292` [4,026 lines, 40 `Map`/`Set` refs], `FollowTeacherContext.tsx:23`), domain hooks (`useIdeLayout`, `useIdeDebugger`, `useCortexTheme`, `useLearnProgress`), and local state inside large page orchestrators (`src/app/ide/page.tsx` [4,146 lines] duplicates `useIdeFiles` and `useIdeExecution`).
- **Route Surface**: **36 App Router `page.tsx` routes** spanning landing/legal/SEO (`/`, `/[compiler]`, `/privacy`, `/terms`, `/security`, `/suites/*`), workspaces (`/ide`, `/files`, `/compare`, `/challenges`, `/challenges/[id]`, `/learn`, `/learn/[courseId]`), authenticated portals (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`, `/admin`), classroom (`/classroom`, `/classroom/[roomId]`, `/room/[roomId]`, `/classroom/[roomId]/live/[sessionId]`, `/classroom/[roomId]/exam/[examId]`), and lockdown (`/lockdown/**`).
- **Compiler & Build Flags**: `reactStrictMode: false`, `eslint.ignoreDuringBuilds: true` (`next.config.mjs:6-10`); `tsconfig.json:12-43` sets `strict: false`, `noImplicitAny: false`, `useUnknownInCatchVariables: false`, `strictNullChecks: true`; `vite.config.ts:44-48` sets **`minify: false`**, `sourcemap: false`, `reportCompressedSize: false`.

### 15.2 Uniform Visual Design System (`docs/COLOR_SYSTEM.md`)

Cortex standardizes across dark obsidian/slate surfaces with brand orange/amber accents and semantic peer colors (documented in `docs/COLOR_SYSTEM.md`, harmonized across IDE, Live Class, Benchmark, CortexLearn, and Classroom Portal):

| Token Role | Hex Code | Tailwind / CSS Key | Primary Application Surface |
| :--- | :--- | :--- | :--- |
| Void Bar Chrome | `#070708` | `ClassroomHeader` / `MeetingBottomBar` | Live Class header, Meet dock, Pre-Join shell |
| IDE Root Frame & Rail | `#0A0A0C` | Dark mode (`#F4F4F6` light) | 58px `GlobalSidebar` icon rail |
| Global Obsidian Canvas | `#0B0C0E` | `bg-main` / `html.dark` | App body canvas, SQL navbar, device inputs |
| Active Editor & Tab | `#0C0C0E` | `cortex-dark` (`#FFFFFF` light) | Monaco editor surface & active tab |
| Explorer / Tab Strip | `#0F0F12` | Sidebar (`#F8F8FA` light) | File Explorer & inactive tab strip |
| Elevated Primary Surface | `#111216` | `bg-surface` / `.surface-glass` | Cards, Benchmark top bar, Pre-Join preview |
| Secondary Card / Banner | `#15161C` | `bg-secondary` | Nested tiles, Follow-Teacher banner |
| Subtle Borders | `#20222A` / `#282A36` | `border-subtle` | Structural dividers & modal hairlines |
| Primary Brand Orange | `#FF9100` | `accent-primary` / `cortex` | Primary CTAs, Teacher indicator, focus ring |
| IDE Chrome Amber | `#F59E0B` | `accent-warning` | Active rail/tab bar, dark cursor, Peer #2 |
| Course Lab Orange | `#F3912E` | `cs.accent` | CortexLearn dark accent (`#C2410C` light ink) |
| Sync / Whiteboard Cyan | `#06B6D4` | `accent-whiteboard` | Whiteboard pen, student view, Peer #1 |
| Emerald Live / Success | `#10B981` | `accent-success` | Healthy sync dots, Peer #3, verify badges |
| Purple Workspace | `#A855F7` | `accent-workspace` | Whiteboard purple, Peer #4 |
| Danger / Breakpoints | `#F43F5E` / `#EF4444` | `accent-danger` | Breakpoints (`#F43F5E`), mute/delete (`#EF4444`) |

Typography (`src/app/layout.tsx:122-125`) loads `Instrument Sans`, `Outfit`, `Inter`, and `JetBrains Mono` from Google Fonts (`Fira Code` is referenced in Monaco options without being loaded).

### 15.3 Responsive, Accessibility & Loading UX

- **Skeleton Screens**: `src/app/ide/loading.tsx` renders `IdeWorkspaceSkeleton`; `MonacoCodeEditor` renders `EditorSkeleton`; `OutputPanel` renders `OutputPanelSkeleton`.
- **Responsive Constraints**: Classroom/Learn/Exam views adapt across desktop/tablet/mobile viewports (historical Phase 4.5 notes WCAG 2.1 AA review on classroom flows). By contrast, `/ide` enforces a desktop-oriented `h-screen w-screen overflow-hidden flex` layout with fixed 58px rail and 200px minimum sidebars without mobile drawer/stacked pane layout.

---

## 16. Backend Architecture

### 16.1 Dual-Runtime Edge & Node Architecture

- **Primary Production Runtime (`src/worker.ts`)**: Cloudflare Workers module exporting `default { fetch(), queue() }` and `ClassroomRoomDO`. Request pipeline inside `fetch()`:
  1. `validateStartupSecrets(env)` — fails closed in production if `LOCKDOWN_POLICY_SECRET`, `LTI_HMAC_SECRET`, or `LOCKDOWN_SERVER_PEPPER` is absent (skipped in staging; omits several critical secrets — Section 21.3).
  2. `setEnv(env)` — injects D1/DO/asset bindings into runtime helper context (`src/lib/env.ts`).
  3. Legacy `/?projectId=` 307 redirect to `/ide?projectId=`.
  4. Edge cookie guard on `/classroom`, `/dashboard`, `/admin` (checks cookie **presence** only, bypassed by `?token`, `?launchToken`, `?sebToken`, or `/live/`).
  5. Direct edge caching/Range streaming for `/videos/*` (immutable, `Accept-Ranges: bytes`), `/brand/*`, and `/fonts/*`.
  6. **Benchmark DO Bypass (`src/worker.ts:187-191`)**: Intercepts `/api/v1/benchmark/collab/:roomId/*` and forwards directly to `CLASSROOM_ROOM_DO.idFromName('BENCHMARK:' + roomId)` before Classroom auth.
  7. **Classroom WSS Upgrade (`src/worker.ts:192-315`)**: Strips spoofed `x-cortex-internal-auth`, authenticates session/token/public-guest, verifies membership, signs `internal_rpc` HMAC handoff token, and routes to `ClassroomRoomDO`.
  8. **Vinext HTTP Delegation**: Normalizes duplicate slashes on `/sitemap.xml` and `/robots.txt`, attaches `X-Robots-Tag: noindex, nofollow` on private/auth/API routes, and normalizes public SEO `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400`.
- **Node / Container Fallback**: Uses `node:sqlite` (`DatabaseSync`, WAL, `foreign_keys = ON`, `busy_timeout = 5000`), `node-ws-server.ts` (2,189 lines, port 3002), `Dockerfile` (`node:20-bookworm-slim` with `python3`, `g++`, `gcc`, `make`), and `docker-compose.yml`. Several behavioral asymmetries exist vs. Cloudflare Workers (Table in Section 20.3).
- **API Error Wrapper (`src/lib/api/handler.ts`)**: `apiHandler()` catches `AppError` and `SyntaxError`, hiding stack traces when `NODE_ENV === 'production'`. Not universally applied across all 146 routes.
- **Structured Logger (`src/lib/classroom/logger.ts`)**: JSON stdout/stderr logger with `correlationId`, `isoTime`, `latencyMs`, `track()`, and recursive `redactSensitiveData()` masking passwords, tokens, cookies, SEB keys, answers, and API keys. Many routes still bypass `CortexLogger` with raw `console.log/warn/error`.

### 16.2 Domain Service Decomposition

Core domain logic resides in `src/lib/`: `classroom/` (auth, db, DO, Node WS, realtime, tester, exam-branching/grader/sanitizer, seb-*, ice-servers, sfu-adapter, storage, rate-limiter, csv, logger, security), `project/` (db), `arena/` (db, execute-test, request-validation), `benchmark/` (benchmark-do-handler, benchmark-collab, complexity-analyzer), `learning/` (db, courses-data), `execution/` (engine, cloud-runner, docker-sandbox, local-sandbox, wasm-runner, lab-runner, path-sanitizer, diagnostics-parser, rate-limiter, config), `ai/` (model-registry, model-coordinator, local-*-client, workers/*, fim-helpers, assistant, chat-store), `lockdown/` (security-policy, institutional-policy, privacy-governance, answer-store, pilot-config, institutional-integration, proctoring-engine), `auth/` (email-otp, password-strength, private-data, turnstile, welcome-email, email-sender), `cache/redis.ts`, `sql/` (database-engine, formatter, guest-session), `terminal/powershell-engine.ts`, `visualization/` (registry, adapters/*, cpp-tracer, sql-visualizer), `challenges/` (299 problems, solution-harness), and `feedback/feedback-service.ts`.

---

## 17. API Architecture

Total surface: **146 Next.js App Router `route.ts` handlers** under `src/app/api/**` (down from 152 after removing the 6 `/api/v1/ai/*` routes on 2027-01-01). *(Reconciliation note: `ARCHITECTURE.md` describes a universal `ApiSuccessResponse<T>` / `ApiErrorResponse` envelope; in practice, only wrapped routes like `/execute` follow it, while Classroom, Exam, Auth, Project, and Lockdown routes return ad-hoc JSON objects.)*

| API Namespace | Route Count / Scope | Auth Enforcement | CSRF (`verifySameOriginRequest`) | Rate Limiting | Critical / High Exposure |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/v1/auth/**` | 14 routes (login, register, OTP, check-username, OAuth, reset, me, private-data) | Public / session / OAuth `state` | Partial (missing on `logout`) | D1 on `check-username`; raw XFF on OAuth; none on OTP/register/forgot/reset | Unverified GitHub email link, no session revoke on reset, OTP race |
| `/api/v1/classrooms/**` (core + teams) | CRUD, join, archive, restore, members, messages, announcements, resources, assignments, submissions, grades, teams | `ClassroomAuth.verifyAccess` / `verifyClassroomMembership` | Core yes; **missing on 5 team routes** | Submit only (1/5s); none on join | `GET /submissions` & WS leaks; `messages` DO auth omission; `teams/studio` email leak |
| `/api/v1/classrooms/[id]/exams/**` & `/question-bank/**` | 27 exam + 3 question-bank routes | `ClassroomAuth` | **Missing** on `start`, `questions/**`, `sections/**`, `responses`, `submit`, `heartbeat`, `integrity-event`, all `question-bank/**` | **None** | `duplicate` IDOR, `branchingRules` leak, `extend-time` 403, pre-exam question read |
| `/api/v1/classroom/**` | 3 legacy routes (`route.ts`, `[roomId]`, `events`, `file-download`) | **None** | **None** | **None** | Teacher impersonation (`existingId`), code/roster leak, unauth WS/SSE |
| `/api/v1/lockdown/**` | 10 routes (`authorize-launch`, `devices/enroll`, `downloads`, `emergency-exit`, `pilot`, `policy`, `retention`, `submit`, `sync-answers`, `telemetry`) | **Broken/missing** on `retention`, `policy`, `telemetry`, `emergency-exit` | Partial | TOCTOU-raced D1 limiter | Session auto-provision, SEB raw-header bypass, cross-room `pilot` |
| `/api/v1/projects/**` & `/files` | 12 routes (CRUD, files, upload, download, export, import, versions, github, sync) | Auth + owner check | **None** | `github/sync` only (spoofable IP) | ZIP import traversal/wipe, plaintext GitHub token, GitHub URL injection |
| `/api/v1/sql/**` | 3 routes (`execute`, `reset`, `schema`) | Auth + owner check | **None** | **None** | Child inherits `process.env`; stateless Workers fallback |
| `/api/v1/execute`, `/terminal`, `/visualize` | 3 execution/trace routes | Guest on `/execute`/`/visualize`; **`/terminal` zero auth** | **None** | Isolate-local `Map` (cookie/IP bypass); no slot in `/terminal` | Wildcard CORS on `/execute`/`/visualize`; `sql-adapter` race |
| `/api/v1/ai/**` | **0 routes** (`analyze`, `autofix`, `chat`, `convert`, `suggest`, `verify-key` removed 2027-01-01) | Removed | Removed | Removed | Local Qwen3.5 only; no cloud Gemini surface |
| `/api/v1/arena/**` | 5 routes (`workspace`, `run`, `submit`, `submissions`, `leaderboard`) | Guest on `/run`; auth on `/submit` | **None** | **None** | Leaderboard `MIN(time)` spoofing; guest exec |
| `/api/v1/benchmark/**` | 4 routes (`workspace`, `run`, `history`, `collab/[roomId]`) | Auth on `/run`/`/workspace`; **none on `/collab`** | **None** | **None** | Unauth DO collab, impersonation, unbounded sockets |
| `/api/v1/notifications`, `/feedback`, `/admin/analytics`, `/learn/progress` | 4 platform routes | Auth / admin (anon POST on `feedback`) | **None** | **None** | `POST /notifications` IDOR; feedback webhook injection |
| `/api/v1/health`, `/health/internal`, `/version`, `/languages`, `/api/video` | 5 ops/public routes | Monitoring secret (fallback!) / public | N/A | **None** | Fallback monitoring secret; `version` leaks posture |

---

## 18. Database Architecture

### 18.1 Complete Platform Table Inventory (60 Unique Tables + 3 SQL Fixture Tables)

*(Production unifies all tables onto a single Cloudflare D1 SQLite database `cortex-db`; local development fragments across multiple SQLite files.)*

| Domain | Count | Tables in `migrations/` (42 Total) | Runtime-Only Drift — Skipped on D1 `init()` (18 Total) |
| :--- | :---: | :--- | :--- |
| Auth, Core & Classroom | 20 | `users`, `sessions`, `password_reset_tokens`, `email_verification_otps`, `classrooms`, `classroom_members`, `announcements`, `messages`, `assignments`, `submissions`, `grades`, `feedback`, `live_sessions`, `classroom_invites`, `resources`, `notifications`, `classroom_events` | `platform_feedback`, `classroom_whiteboards`, `classroom_presentations` (`classroom/db/index.ts:441,514,528`) |
| Exams & Question Bank | 9 | `exams`, `exam_sections`, `exam_questions`, `exam_sessions`, `exam_question_responses`, `exam_integrity_events`, `question_bank`, `exam_branching_rules`, `seb_consumed_tokens` | Columns only: `exam_sessions.submission_receipt`, `exam_sessions.answer_digest` |
| Lockdown & Audit | 9 | *(None in `migrations/`)* | `lockdown_emergency_authorizations`, `lockdown_distributed_rate_limits`, `lockdown_institutional_policies`, `lockdown_session_policy_bindings`, `lockdown_audit_log`, `lockdown_audit_checkpoints`, `lockdown_revoked_tokens`, `lockdown_replay_cache`, `lockdown_revoked_sessions` |
| Teams & Attendance | 6 | `attendance_sessions`, `attendance_records`, `classroom_team_settings`, `project_teams`, `project_team_members`, `project_activity_records` (`0015`) | None (attendance tables unused by API/CRUD) |
| User Private Data | 1 | `user_private_data` (`0014`) | None |
| Projects & GitHub | 6 | `projects`, `project_files`, `github_connections`, `project_github_links`, `project_file_versions` | `sql_query_history` (`project/db/index.ts:160`) |
| Arena & Benchmark | 5 | `arena_workspaces`, `arena_submissions`, `benchmark_workspaces`, `benchmark_runs` | `benchmark_collab_rooms` (`benchmark/collab/[roomId]/route.ts:23`) |
| CortexLearn | 3 | *(None in `migrations/`)* | `learning_courses`, `learning_lessons`, `learning_progress` (`learning/db/index.ts:60-93`) |
| Rate Limiter | 1 | *(None in `migrations/`)* | `rate_limits` (`classroom/rate-limiter.ts:133`) |

*(Plus 3 per-project SQL sandbox fixture tables: `students`, `courses`, `enrollments` in `src/lib/sql/database-engine.ts:130-150`.)*

### 18.2 Core Relational Entity-Relationship Diagram

<!-- svg:database-er -->
```mermaid
erDiagram
    users ||--o{ sessions : "authenticates"
    users ||--o| user_private_data : "prefs (encrypted_secrets unused)"
    users ||--o{ projects : "owns"
    projects ||--o{ project_files : "contains"
    project_files ||--o{ project_file_versions : "snapshots (max 20)"
    users ||--o{ classroom_members : "enrolls"
    classrooms ||--o{ classroom_members : "has"
    classrooms ||--o{ assignments : "publishes"
    assignments ||--o{ submissions : "collects"
    submissions ||--o{ grades : "scores"
    classrooms ||--o{ exams : "schedules"
    exams ||--o{ exam_sections : "organizes"
    exams ||--o{ exam_questions : "asks"
    exams ||--o{ exam_branching_rules : "routes"
    exams ||--o{ exam_sessions : "tracks attempts"
    exam_sessions ||--o{ exam_question_responses : "saves answers"
    exam_sessions ||--o{ exam_integrity_events : "logs"
    users ||--o{ question_bank : "authors"
    classrooms ||--o{ project_teams : "groups"
    project_teams ||--o{ project_team_members : "includes"
```

### 18.3 Schema Drift, Local Fragmentation & Backup/DR Posture

- **Critical Schema Drift**: `ClassroomDatabase.init()` returns early on D1 (`src/lib/classroom/db/index.ts:189-192`), skipping `createTables()` and all `safeAlterTable()` calls. Fresh D1 environments therefore miss 18 tables plus runtime-only columns (`classroom_members.suspended_at/suspension_expires_at/removed_at`, `submissions.project_id/snapshot_json`, `exam_sessions.submission_receipt/answer_digest`, `lockdown_audit_checkpoints.key_id`) unless DDL is applied manually out-of-band.
- **Migration Anomalies**: `0003_fix_classrooms.sql` duplicates `0001_initial_schema.sql` (exact 11,756B); duplicate sequence prefix `0012_` (`0012_email_verification_otps.sql` and `0012_project_file_versions.sql`); `0002_github_integration.sql` uses `DATETIME` vs `INTEGER NOT NULL` in runtime code; `preflight-deployment-check.mjs:27-37` validates only `0001`–`0009`.
- **Fragmented Local SQLite Files**: `data/cortex_classroom.db` (+ 4.1 MB WAL), `.cortex/data/arena.db`, `.cortex/data/learning.db`, `.cortex-data/benchmark-collab.db`, and **573 files** under `data/practice/sql_*.db`.
- **Backup & Disaster Recovery**: No automated Cloudflare D1 backup cron, no D1 Time Travel configuration, and no documented RPO/RTO SLA exist in repository config. Only manual CLI utilities exist (`scripts/cortex-d1-backup.ts` exporting via `wrangler d1 export --remote` with SHA-256 manifest, retaining 10 backups, verifying via isolated `node:sqlite`; plus `scripts/cortex-db-backup.ts`).

---

## 19. Authentication and Authorization

| Mechanism | Implementation Details | Verified Gaps / Hardening Needs |
| :--- | :--- | :--- |
| Password Hashing | PBKDF2-SHA256 (`100,000` iterations, random salt) + `constantTimeCompare()` (`src/lib/classroom/auth.ts`, commit `7db7454`) | `constantTimeCompare` returns early on length mismatch; OWASP 2023 recommends 600k (Workers CPU constrains) |
| Password Policy | `evaluatePasswordStrength()` (`src/lib/auth/password-strength.ts`): >=10 chars, upper, lower, number or symbol (score 0–4) | Enforced on register/reset APIs & UI meter |
| Sessions & Cookies | DB-backed `sessions`; `cortex_session` cookie (`HttpOnly`, `SameSite=Lax`, 7d TTL, `Secure` via `isSecureRequest`) | Accepts `x-session-id` & `?token=` query param; `login`/`register` expose `sessionId` in JSON; prior session not deleted on login; **password reset skips revoking sessions** |
| OAuth (Google / GitHub) | CSRF `state` cookie compared via `timingSafeEqual` on SHA-256; Google verifies `email_verified === true` | **GitHub (`github/callback/route.ts:165-179`) falls back to unverified email** for account linking; `mode=link` skips `githubUserId` conflict check |
| Email OTP & Teacher Role | 6-digit OTP via Resend/SMTP (`email_verification_otps`), 45s per-email cooldown | Missing IP rate limit & Turnstile; non-atomic OTP attempt check; **hardcoded `TEACHER_INVITE_CODES` fallback** (`[REDACTED]`) |
| Bot Protection | Cloudflare Turnstile enforced on prod non-localhost logins (`login/route.ts`) | Bypassable if `Host` contains `localhost`/`127.0.0.1`; **hardcoded secret fallback** (`turnstile.ts:14-16`, `[REDACTED]`) |
| Live Username Check | `GET /api/v1/auth/check-username` (commit `bf1b592`), Upstash Redis REST cache (`600s`/`60s`), D1 60/min/IP limit | `redis.ts` places value in URL path & keeps stale `memoryCache` on Redis errors |
| HMAC Domain Separation | `security.ts:30-80` derives subkeys (`live_session`, `team_preview`, `internal_rpc`) with `*_PREVIOUS` rotation | `sfu-adapter.ts:125` reuses `'internal_rpc'`; `private-data.ts` reuses `getLiveSessionSigningSecret()`; `security-policy.ts:84` reuses `LOCKDOWN_POLICY_SECRET` |
| Legacy Secret Column | `user_private_data.encrypted_secrets` retained unused (non-destructive) | `geminiApiKey` removed 2027-01-01; `user-private-store.ts:33` keeps purge-only key name |
| Edge Route Guard | `worker.ts` & `middleware.ts` protect `/classroom`, `/dashboard`, `/admin` | Checks cookie **presence** only (not DB validity); bypassed on `?token`/`?launchToken`/`?sebToken` or `/live/` |

---

## 20. Real-Time Communication and WebSocket Architecture

### 20.1 Authenticated Classroom WebSocket & Hydration Sequence

<!-- svg:ws-sequence -->
```mermaid
sequenceDiagram
    participant C as "Student Browser"
    participant W as "Worker (src/worker.ts)"
    participant A as "ClassroomAuth + D1"
    participant D as "ClassroomRoomDO"
    participant T as "Teacher Browser"

    C->>W: "WSS Upgrade (/api/v1/classrooms/[id]/ws)"
    W->>W: "Strip spoofed x-cortex-internal-auth"
    W->>A: "Cookie / live_session Token / ?guest=true Check"
    A-->>W: "Verified User + Active Role"
    W->>W: "Sign internal_rpc HMAC Token"
    W->>D: "stub.fetch(internalReq)"
    D->>D: "acceptWebSocket(server, tags) + serializeAttachment"
    C->>D: "resync_request / WEBRTC_OFFER / Yjs doc_sync_step1"
    D->>T: "Unicast WebRTC Signaling (sender stamped from attachment)"
    D-->>C: "Atomic SESSION_HYDRATION_SNAPSHOT"
```

### 20.2 Protocol Features & Bounded State

- **ClassroomRoomDO (`durable-object.ts`, 2,861 lines)**: Hibernation-compatible `acceptWebSocket(server, tags)` + `serializeAttachment`, authoritative sender stamping on unicast WebRTC signaling (`WEBRTC_OFFER`/`ANSWER`/`ICE_CANDIDATE`), `TEACHER_MODERATION_EVENTS` RBAC enforcement, persisted `blockedUserIds`/`blockedMicUserIds`/`blockedCameraUserIds`, 512 KB WS payload cap, bounded maps (`DO_MAX_YDOCS=64`, `DO_MAX_WHITEBOARD_PAGES=50`, `DO_MAX_WHITEBOARD_ELEMENTS_PER_PAGE=2000`, `DO_MAX_STUDENT_WORKSPACES=200`, `eventLog<=500`, `processedEventIds<=1000`), debounced storage flush + `alarm()` + `flushToD1` when last socket disconnects.
- **Note on DO Storage**: `wrangler.jsonc:30-35` provisions `new_sqlite_classes` (SQLite-backed DO), yet `durable-object.ts` exclusively uses KV API (`state.storage.get/put`), never `state.storage.sql`.
- **Client Resilience (`WebSocketClient.ts`, `realtime-client.ts`)**: Exponential backoff with jitter (max 30 attempts), 25s heartbeat with 2 missed-pong disconnect, permanent close on `4003`/`BLOCKED_BY_HOST`/`UNAUTHORIZED`, bounded outbound queue (40 events).

### 20.3 Transport Parity Matrix (DO vs. Node Fallback vs. SSE vs. Benchmark DO)

| Concern | `ClassroomRoomDO` (Prod) | `node-ws-server.ts` (Dev Port 3002) | SSE `/stream` | `benchmark-do-handler.ts` |
| :--- | :--- | :--- | :--- | :--- |
| Pre-upgrade Auth | Cookie / Token / Public-Guest | Cookie / Token / Dev hint | `verifyAccess` | **None (unauthenticated)** |
| `Origin` / CSWSH Check | **Missing** | **Missing** | N/A | **Missing** |
| Direct / Teacher DM Shield | Filtered | **Missing `'teacher'` filter** (`:250,:1988`) | **Unfiltered replay** (`:61-66`) | N/A (public room) |
| WebRTC Signaling | Unicast (authoritative sender) | Drops top-level `WEBRTC_*` | N/A | N/A |
| Yjs / CRDT Safety | `isSafeYjsDocId` + size cap; **no read ACL / `team:*` write ACL / raw broadcast** | Same caps; in-memory only | N/A | Raw code broadcast (no field cap) |
| Hibernation / Durability | `yDocs` & partial live state lost on eviction; chat capped at 50 | In-memory `globalThis` only | D1 `classroom_events` | DO KV storage (fallback `.cortex-data/`) |
| HTTP Dispatch Auth | Skips auth unless `APP_ENV === 'production'` | Local process | N/A | **No auth, no byte cap** |

---

## 21. Cloud Infrastructure and Deployment

### 21.1 Cloudflare Platform Bindings Matrix

| Binding / Setting | `wrangler.jsonc` (Prod) | `wrangler.jsonc` (`env.staging`) | `prepare-production-wrangler.mjs` Output |
| :--- | :--- | :--- | :--- |
| Worker Name | `cortex-code-platform` | `cortex-code-platform-staging` | `cortex-code-platform` |
| Compat Date / Flags | `2026-09-05`, `["nodejs_compat"]` | Inherited | Inherited |
| `keep_vars` / `cache.enabled` | `true` / `true` | Inherited | Inherited |
| `ASSETS` | `dist/client`, `not_found_handling: "none"` | Inherited | Prunes `ort-wasm-*.wasm` > 25 MiB |
| `DB` (D1) | `cortex-db` | `cortex-staging-db` | Forced to `cortex-db` |
| `CLASSROOM_ROOM_DO` | `ClassroomRoomDO` (`new_sqlite_classes` v1) | Same | Inherited |
| `ASSETS_BUCKET` (R2) | **MISSING** | `cortex-staging-assets` | **Explicitly deleted** (`delete config.r2_buckets`) |
| `CORTEX_QUEUE` (Queues) | **MISSING** | **MISSING** | **MISSING** |
| `CF_VERSION_METADATA` | Bound | Bound | Inherited |
| Plaintext `vars` | `APP_ENV`, `NEXT_PUBLIC_APP_URL` | Adds plaintext `CORTEX_SESSION_SECRET` (`[REDACTED]`) | Injects 7 fallback literals (`[REDACTED]`); strips Google OAuth |

### 21.2 Security Headers & CSP Audit (`next.config.mjs:29-73`)

- **Configured**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, deprecated `X-XSS-Protection: 1; mode=block`, and CSP.
- **CSP Weaknesses**: `'unsafe-eval'`, `'unsafe-inline'`, `connect-src ... https: wss: ws:` (overly broad exfiltration surface), `form-action 'self' https://accounts.google.com` (**omits `https://github.com`**).
- **Missing Headers**: **Zero `Strict-Transport-Security` (HSTS)** (contradicting historical Sep 2026 audit report), **zero `Cross-Origin-Opener-Policy` (COOP)**, **zero `Cross-Origin-Embedder-Policy` (COEP)** (consequently `crossOriginIsolated = false`, forcing single-threaded WASM AI). Verify live edge responses confirm Vinext emits `next.config.mjs` headers.

### 21.3 Environments, Secrets Governance & CI/CD

- **Conflicting Env Modules**: `src/lib/env.ts` (Worker-first) vs `src/config/env.ts` (`process.env`-first, carries legacy `JWT_SECRET` fallback `[REDACTED]`). `config/production.env.template` targets Windows SQLite labs rather than Cloudflare Workers/D1.
- **`validateStartupSecrets()` (`src/worker.ts:27-62`)**: Skips `staging`; validates only 3 secrets in prod (`LOCKDOWN_POLICY_SECRET`, `LTI_HMAC_SECRET`, `LOCKDOWN_SERVER_PEPPER`). Omits `CORTEX_SESSION_SECRET`, `SEB_LAUNCH_TOKEN_SECRET`, `TURNSTILE_SECRET_KEY`, `CORTEX_MONITORING_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET`.
- **CI/CD & Team Guardrails (`AGENTS.md`, `.github/workflows/classroom-ci.yml`)**: Default deploy path is push to `main` -> Cloudflare Workers Git auto-sync (manual `deploy:vinext` / `wrangler deploy` avoided unless emergency hotfix). Single CI workflow runs `npx tsc --noEmit`, `npm run test:classroom`, and `npm run build` — **omits** `npm test` (10 E2E tiers), `npm run build:vinext`, secret scanning, migration drift checks, and CDP browser E2E.

---

## 22. Security Architecture and Threat Assessment

### 22.1 Trust Boundaries & Primary Exposure Map

<!-- svg:security-threat-map -->
```mermaid
flowchart TB
    Internet["Untrusted Internet / Browser / Scripts / Extensions"]
    Edge["Boundary 1: Worker Edge (Missing HSTS/COOP/COEP, No WS Origin Check)"]
    AuthB["Boundary 2: Auth & RBAC (Broken: retention/policy/telemetry, legacy classroom, terminal, notifications, duplicate, benchmark DO)"]
    ExecB["Boundary 3: Execution Isolation (Main-thread Pyodide, sitecustomize.py, Public Judge0/Wandbox Egress)"]
    ExamB["Boundary 4: Assessment Integrity (SEB Raw Header Bypass, Auto-Provisioned Sessions, Hardcoded Keyring)"]
    DataB["Boundary 5: Persistence & Secrets (Fallback Literals, Ephemeral Prod Uploads, Plaintext GitHub Tokens)"]

    Internet --> Edge
    Edge --> AuthB
    Edge --> ExecB
    AuthB --> ExamB
    AuthB --> DataB
    ExamB --> DataB
```

### 22.2 Consolidated Cross-Platform Threat Categories (STRIDE Summary)

| Threat Category | Primary Verified Exposures at `bf1b592` |
| :--- | :--- |
| **Spoofing** | Legacy `existingId` teacher impersonation; raw `x-seb-client-*` header SEB impersonation; spoofable `clientId` in Benchmark DO; spoofable `actorRole`/`actorId` in Lockdown `retention`/`policy`/`telemetry`; unverified GitHub email linking; Turnstile localhost Host skip |
| **Tampering** | Auto-provisioned `exam_sessions` resetting timers/attempts; hardcoded audit checkpoint keyring & omitted hash columns; Electron emergency-exit backdoor; ZIP import path traversal/wipe; unvalidated GitHub URL path injection; cross-exam `questionId` & uncapped manual grade override |
| **Repudiation** | Single-isolate mutex / D1 `BEGIN IMMEDIATE` ineffective across isolates; non-durable in-memory revocation/replay/pilot registries; `lockdown_audit_log` omitting target columns; swallowed DB write errors in `messages`/`feedback` |
| **Information Disclosure** | 241 hidden challenge test cases in client JS/RSC; `GET /submissions` hidden test leak; WS assignment & `ASSIGNMENT_SUBMITTED` leaks; `branchingRules` leak; SSE `/stream` unfiltered DM/grade replay; `node-ws-server` `'teacher'` DM leak; `teams/studio` raw email; `WebPreviewPanel` `blob:` XSS (can read same-origin drafts; guest Gemini key removed); `version` disclosure; public third-party code egress (Judge0/Wandbox) |
| **Denial of Service** | Unbounded Benchmark DO creation & WS sockets; unauthenticated `/api/v1/terminal`; zero rate limits on exam/QB/arena/benchmark/join/feedback; isolate-local bypassable rate limiters; `integrity-event` unbounded JSON; zip-bomb in `/import` & `/upload`; main-thread Pyodide infinite-loop tab freeze (`verify-key` removed 2027-01-01) |
| **Elevation of Privilege** | Cross-classroom teacher downgrade in `pilot/route.ts`; cross-teacher `question-bank/[id]/duplicate`; cross-user `POST /notifications`; student `recipientType: 'announcement'`; local Qwen3.5 `aiPolicy` gap (cloud `/ai/chat` removed); `TEACHER_INVITE_CODES` hardcoded fallback |

### 22.3 Redacted Secret & Fallback Exposure Locations

All literal values are omitted (`[REDACTED]`): `scripts/prepare-production-wrangler.mjs:40-53` (7 fallback vars), `src/lib/auth/turnstile.ts:14-16`, `src/lib/classroom/db/index.ts:5919,6000,6031-6034`, `wrangler.jsonc:56`, `scripts/prepare-staging-wrangler.mjs:19-25`, `src/lib/classroom/security.ts:45`, `src/lib/classroom/seb-security.ts:74-91`, `src/lib/lockdown/security-policy.ts:63,84`, `src/lib/lockdown/institutional-integration.ts:990,1072`, `src/app/api/v1/health/route.ts:72`, `src/app/api/v1/health/internal/route.ts:29`, `src/lib/auth/email-otp.ts:12-18`, `src/config/env.ts:50`, and `apps/cortex-lockdown-desktop/src/main/ipc-bridge.ts:107-110`.

---

## 23. Performance, Scalability and Reliability

### 23.1 Historical Staging Load Measurements (Phase 4.8 — 2026-10-31)

*Original Context*: Cloudflare Staging (`cortex-code-platform-staging.cortexbuild1.workers.dev`), suite `scripts/test-phase4-8-performance-benchmarks.ts`, **1,121 / 1,121 HTTP transactions succeeded (0.000% error rate)**. *(Preserved from historical report `reports/classroom-phases/PHASE_4_8_BENCHMARK_RESULTS.md`; NOT re-executed at `bf1b592`.)*

<!-- svg:phase48-benchmark -->
```mermaid
xychart-beta
    title "Phase 4.8 Staging Load Latency p50 (ms) vs Concurrent Cohort"
    x-axis ["1", "10", "25", "50", "100"]
    y-axis "Latency (ms)" 0 --> 4500
    line [1348, 1364, 1775, 2082, 2941]
    line [1493, 1449, 1814, 2305, 3325]
    line [1980, 1934, 2344, 2955, 4252]
    line [1165, 1632, 1606, 1619, 1656]
```

| Cohort | Total Requests | Error Rate | Start Exam p50 / p95 / Max (ms) | Autosave p50 / p95 / Max (ms) | Submit p50 / p95 / Max (ms) | Dashboard Poll (ms) |
| :---: | :---: | :---: | :--- | :--- | :--- | :---: |
| 1 | 7 | 0.00% | 1,348 / 1,348 / 1,348 | 1,493 / 1,493 / 1,493 | 1,980 / 1,980 / 1,980 | 1,165 |
| 10 | 61 | 0.00% | 1,364 / 1,413 / 1,413 | 1,449 / 1,513 / 1,513 | 1,934 / 2,167 / 2,167 | 1,632 |
| 25 | 151 | 0.00% | 1,775 / 1,780 / 1,789 | 1,814 / 1,868 / 1,955 | 2,344 / 2,351 / 2,352 | 1,606 |
| 50 | 301 | 0.00% | 2,082 / 2,088 / 2,088 | 2,305 / 2,319 / 2,408 | 2,955 / 2,969 / 3,000 | 1,619 |
| 100 | 601 | 0.00% | 2,941 / 2,987 / 3,030 | 3,325 / 3,383 / 3,418 | 4,252 / 4,358 / 4,389 | 1,656 |

*Interpretation*: Zero errors through 100 concurrent candidates, though latencies grow materially (submit p50 increases 2.1x from 1,980 ms to 4,252 ms) consistent with single-writer D1 contention and synchronous server-side processing.

### 23.2 Architectural Bottlenecks, SPOFs & Cost Profile

- **D1 Single-Writer Contention**: All 60 tables (including high-churn `rate_limits`, `exam_question_responses`, `exam_integrity_events`, `classroom_events`, `lockdown_audit_log`) share one D1 database.
- **Unminified Monolith Bundles**: `vite.config.ts:47` sets `minify: false`. `dist/client` is **42.35 MB (211 files)**; SSR artifacts include `ort-wasm-*.wasm` (**25.62 MB**), `LiveClassroomClient` (**1.56 MB**), `page-*.js` (**1.33 MB**), `chat.worker` (**1.13 MB**), `inline.worker` (**1.12 MB**), and duplicated `challenges-data` (**0.77 MB**). Six source files exceed 2,300–6,450 lines.
- **WebRTC Mesh Ceiling**: Default P2P mesh (`meshMaxPeers = 6`, configurable 2–20) scales O(N^2) in client uplink and fails behind symmetric campus NAT without configured TURN/SFU.
- **Single Points of Failure**: Single D1 database (no automated backup cron); missing prod R2 binding; unbound `CORTEX_QUEUE`; jsDelivr CDN (breaks Monaco, Pyodide, ONNX WASM); public Judge0 CE/Piston/Wandbox rate limits; email provider failure closing registration/reset; single-threaded WASM AI (`crossOriginIsolated = false`).
- **Observability Deficit**: Zero Sentry, OpenTelemetry, Cloudflare Analytics Engine, Logpush, or automated alerting configured.
- **Cost Model**: Built for INR 0 / low-cost hosting (`Cloudflare Workers Paid` at $5/mo recommended for Durable Object Hibernation, CPU limits, and D1 write volume). Client-side WebGPU/WASM Qwen3.5, Pyodide, `MediaRecorder`, `fflate`, and P2P WebRTC dramatically lower recurring server compute and egress costs.

---

## 24. Testing and Verification

### 24.1 Active Verification Suites (`package.json` & `scripts/`)

| Runner / Suite | Command / Path | Scope | In CI (`classroom-ci.yml`) |
| :--- | :--- | :--- | :---: |
| TypeScript Check | `npm run lint` (`tsc --noEmit`) | Typecheck (4 GB heap; `strict: false`) | Yes |
| 10-Tier E2E Suite | `npm test` (`tests/run-e2e.ts`) | Tiers 1–5 + Local AI, Qwen3.5, Visualizer sync, Benchmark, SEO (`TC4.1`/`TC4.2` zero-emoji) | **No** |
| Classroom Suites (9) | `npm run test:classroom` (`scripts/run-classroom-tests.mjs`) | Perf/mic, Wave 2 hardening, mesh, DO hibernation, signaling/stress, teacher preservation, smoke, security audit | Yes |
| Next.js Build | `npm run build` | Standard Next.js build | Yes |
| Vinext Worker Build | `npm run build:vinext` | Cloudflare Workers artifact build | **No** |
| Standalone Scripts | 16 `scripts/verify-*.{ts,mjs,cjs}`, 8 `scripts/audit-*.ts`, 30+ `scripts/test-*.{ts,cjs}` | CDP browser checks, Phase 3/4 exam, load, D1 recovery, SEB | **No** |

*(Post-Gemini-removal verification on 2027-01-01: `npm run lint` exited 0 and `npm test` passed 61/61 tests / 3,691/3,691 assertions. No live staging/load tests were re-executed.)*

### 24.2 Historical Test Evidence Archive (Contextualized, Not Current Guarantees)

- **2026-09-12 (`710982e`)**: `reports/platform-milestones/CORTEX_PRODUCTION_SECURITY_AUDIT.md` recorded 30/30 `test-platform-security.ts`, 20/20 `test-websocket-security.ts`, and 22/22 `test-execution-security.ts`. Subsequent drift introduced regressions and stale test assertions (Section 29.1).
- **2026-10-31 (Staging RC)**: `reports/platform-milestones/CORTEX_FINAL_TEST_SUMMARY.md` recorded 330+ / 330+ assertions across 12 Phase 4 scripts (including dual-browser Chrome/Edge visual checks at 1280x800, 1024x768, 390x844).
- **2026-11-01 (RC3 Closure)**: `docs/lockdown/master-release-closure/FINAL_MULTI_DOMAIN_RELEASE_DECISION.md` authorized `DOM-01` (Managed Windows Labs) conditionally while blocking `DOM-02`–`DOM-04` (BYOD/macOS). Subsequent code inspection at `bf1b592` found critical auth/SEB/WinForms gaps requiring re-qualification before any pilot.

### 24.3 Critical Test Blind Spots

Zero route-level negative security tests cover: `lockdown/{retention,policy,telemetry,submit,pilot}`, `POST /notifications` IDOR, `question-bank/[id]/duplicate` IDOR, `benchmark-do-handler`, `/api/v1/terminal` auth, `WebPreviewPanel` `blob:` XSS, ZIP import traversal, GitHub path injection, `/stream` DM replay leak, `GET /submissions` hidden test leak, `extend-time` 403, `QuestionBankModal` grader mismatch, or `cloud-runner.ts` provider fallbacks. `scripts/test-execution-security.ts` has stale assertions (Test 20 targets 25 reqs vs 45/min limiter; dummy `GEMINI_API_KEY` retained strictly for env-scrubbing test), `scripts/test-seb-assessment-hardening.ts` mocks handlers rather than calling real routes, and `tests/teacher-account-preservation.test.ts:105-120` depends on the vulnerable unauthenticated `existingId` join path.

---

## 25. Implementation Status and Technical Limitations

### 25.1 Key Functional & Architectural Limitations

1. **No server-side auto-submit**: Abandoned exam sessions remain `in_progress` until lazy read or manual termination.
2. **No automated programming exam grading**: `trustedExecution` is never supplied to `exam-grader.ts`.
3. **No real IDE debugger or LSP**: `DebuggerPanel` performs trace replay or static regex line stepping; IntelliSense is CDN workers + 8-lang static snippets.
4. **No real server PTY terminal**: Client PowerShell simulation + stateless command runner.
5. **No real SFU video relay**: P2P mesh degrades beyond 6 peers without external SFU implementation.
6. **No production R2 or Queue bindings**: Uploads vanish on isolate recycle; benchmark queue runs inline.
7. **Schema drift**: 18 of 60 tables and key columns exist only in runtime DDL skipped on D1.
8. **Browser security ceiling**: Standard browsers cannot guarantee blocking DevTools, extensions, OS switching, screen capture, VMs, or external AI/devices.
9. **Unverified live Cloudflare state**: Encrypted Worker secrets, dashboard R2 buckets, live Judge0 keys, and live HTTP headers cannot be confirmed from local source alone.
10. **Codebase hygiene & bundle size**: `minify: false`, `strict: false`, `reactStrictMode: false`, `eslint.ignoreDuringBuilds: true`, and monolith files up to 6,453 lines increase maintenance and cold-start risk.

---

## 26. Security Findings and Remediation Recommendations

### 26.1 Consolidated Platform Remediation Matrix (Prioritized P0 -> P3)

| Priority | Action Item | Primary Affected Components | Target Layer |
| :--- | :--- | :--- | :--- |
| **P0** | Purge all hardcoded secret/key/OTP fallbacks, rotate exposed values, extend `validateStartupSecrets()` to fail closed on all prod secrets | `prepare-production-wrangler.mjs`, `turnstile.ts`, `db/index.ts`, `wrangler.jsonc`, `security.ts`, `seb-security.ts`, `health/internal`, `email-otp.ts`, `config/env.ts`, `ipc-bridge.ts` | Backend / Infra |
| **P0** | Enforce `ClassroomAuth` + server-derived RBAC on `lockdown/{retention,policy,telemetry,emergency-exit}` and scope `pilot`; remove auto-provisioning from `lockdown/{submit,sync-answers}` | `src/app/api/v1/lockdown/**` | Backend / DB |
| **P0** | Disable/authenticate legacy `/api/v1/classroom/**` & PeerJS; add auth/CSRF to `/api/v1/terminal` & `benchmark-do-handler.ts`; gate `POST /notifications` & `question-bank/[id]/duplicate` | Legacy classroom, `terminal`, `benchmark-do-handler`, `notifications`, `duplicate` | Backend |
| **P0** | Strip 241 hidden tests from `/challenges` JS/RSC; remove raw `x-seb-client-*` header acceptance & encrypt `.seb` BEK; fix `QuestionBankModal` grader key mismatch | `challenges/**`, `seb-security.ts`, `seb-config`, `QuestionBankModal.tsx` | Full-Stack |
| **P0** | Move Pyodide into Web Worker with SRI; replace `WebPreviewPanel` new-tab `blob:` URL with sandboxed preview; harden `import/route.ts` | `wasm-runner.ts`, `WebPreviewPanel.tsx`, `import/route.ts` | Frontend / Backend |
| **P1** | Bind production R2 (`ASSETS_BUCKET`), remove `delete config.r2_buckets;`; author sequential migrations (`0016+`) for 18 runtime-only tables & missing columns; fix `0012_` collision | `wrangler.jsonc`, `prepare-*-wrangler.mjs`, `migrations/` | Infra / DB |
| **P1** | Close data leaks: filter `/stream` replay & `node-ws-server` `'teacher'` DMs; redact `GET /submissions`, WS assignment broadcasts, `ASSIGNMENT_SUBMITTED`, `branchingRules`, `teams/studio` email | `stream`, `node-ws-server`, `submissions`, `assignments`, `exam-sanitizer`, `teams/studio` | Backend / WS |
| **P1** | Gate local Qwen3.5 on Classroom/Exam `aiPolicy`; fix `messages/route.ts` DO auth & student `announcement` (cloud Gemini & `verify-key` removed 2027-01-01) | `messages/route.ts`, `AIAssistantPanel.tsx` | Full-Stack |
| **P1** | Revoke sessions on password reset; enforce verified GitHub emails; add IP rate limit/Turnstile/atomic OTP updates; move rate/revocation/replay/pilot registries to D1 with atomic SQL | `auth/**`, `security-policy.ts`, `db/index.ts`, `rate-limiter.ts` | Backend / DB |
| **P1** | Add `verifySameOriginRequest` CSRF across all non-Classroom mutations & `Origin` check on all WS upgrades; fix `sql-adapter.ts` globals, `local-sandbox` `sitecustomize.py`, Arena leaderboard, `extend-time`, IDE `PUT`->`PATCH` | Cross-cutting API, WS, IDE, Visualization, Arena | Full-Stack |
| **P1** | Add `npm test`, `npm run build:vinext`, migration drift check, secret scanning, and route-level negative security tests to CI | `.github/workflows/classroom-ci.yml`, `tests/` | CI / QA |
| **P2** | Rebuild Windows kiosk on WebView2 with nav allowlist, hard VM/display block, cancel close, real `sessionId`, `RandomNumberGenerator`, and code signing; keep Electron/macOS unpublished | `apps/cortex-lockdown-windows/` | Desktop / Infra |
| **P2** | Add HSTS, tighten CSP (`connect-src`, `form-action`), test COOP/COEP for threaded WASM AI; integrate Sentry/Logpush/Analytics Engine & automated D1 backups with restore drills | `next.config.mjs`, `worker.ts`, Cloudflare Ops | Infra / Ops |
| **P2** | Implement Worker cron/DO alarm auto-submit, wire `trustedExecution`, SQL exam questions, upper-bound grade caps, `ctx.waitUntil`, and reconcile all docs/UI claims | `exams/**`, `wrangler.jsonc`, `docs/**` | Full-Stack / Docs |
| **P3** | Decompose >2,300-line monoliths; enable `minify: true`, `strict: true`, `reactStrictMode: true`; self-host isolated Judge0/Firecracker workers, real SFU/TURN, pinned CDN mirrors, and sharded D1 | Codebase & Infra | Architecture |

### 26.2 Complete 20-Item, 9-Field Lockdown & Examination Vulnerability Register

| # | Vulnerability / Bypass | Affected Component | Root Cause | Security Impact | Severity | Status | Recommended Remediation | Layer | Safe Local/Staging Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Unauthenticated Retention Read/Hold/Purge | `api/v1/lockdown/retention/route.ts:16-45,49-137` | `ClassroomAuth` imported, never called; defaults `department_dean` | Full audit log exposure, unauthorized hold/purge audits | Critical | Verified directly | Session auth + server-derived role + dept/exam scope | Backend | Unauth GET/POST -> `401`; spoofed role -> `403` |
| 2 | Unauthenticated Policy Read/Bind/Tamper | `api/v1/lockdown/policy/route.ts:21-79,86-184` | No auth; GET mutates bindings; POST trusts body `actorRole` | Policy tampering & active-session corruption | Critical | Verified directly | `ClassroomAuth`, ownership, CSRF, server role | Backend | Unauth GET w/ `sessionId` & POST -> `401`/`403` |
| 3 | Telemetry Spoofing & Cross-Session Inject | `api/v1/lockdown/telemetry/route.ts:10-53,56-139` | GET trusts query `role`/`actorId`; POST skips `session.userId` & `examId` | Telemetry leak & forged violation framing | Critical | Verified | Auth + teacher scope on GET; session owner check on POST | Backend | Unauth GET -> `401`; cross-user POST -> `403` |
| 4 | Infinite Timer / Attempt Auto-Provision | `api/v1/lockdown/submit/route.ts:130-165`; `sync-answers:135-156` | Unknown `sessionId` creates `in_progress` row skipping window/ACL/attempts | Bypasses timer, deadline, attempts; mints valid receipt | Critical | Verified directly | Delete auto-provisioning; require `/start` session & `examId` | Backend/DB | POST w/ random `sessionId` -> `404`/`403` |
| 5 | Hardcoded Audit Checkpoint Keyring | `classroom/db/index.ts:5919,6000,6031-6034` | Static literal HMAC secrets (`k1`, `k2`, `[REDACTED]`) | Forged checkpoints conceal audit-log rewrites | Critical | Verified | Load keyring from env/KMS; fail closed; rotate | Backend/Infra | Verify call throws without env secret |
| 6 | SEB Raw-Header Bypass & Secret Fallbacks | `seb-security.ts:72-92,124-140`; `seb-config`; `assignments/submit` | Fallbacks lack prod guard; plaintext BEK in `.seb`; raw headers accepted | Scripts extract BEK & bypass SEB; forged tokens | Critical | Verified | Fail closed; CSPRNG BEK; encrypt `.seb`; URL-bound hashes | Backend/Infra | Raw `x-seb-client-*` -> `403`; boot w/o secret fails |
| 7 | Electron Exit Backdoor & Unsafe IPC | `ipc-bridge.ts:107-110`; `index.ts:23-29`; `kiosk-window.ts:74-150` | Magic strings/static OTP (`[REDACTED]`); unauth IPC; `--dev`; `sandbox: false` | Total kiosk escape if Electron build distributed | Critical | Verified directly | Remove backdoor; server redemption only; `sandbox: true` | Desktop | Launch prod w/ `--dev` or override IPC -> rejected |
| 8 | Pre-Exam & Out-of-SEB Question Leak | `exams/[examId]/questions/route.ts:7-48`; `exams/[examId]:47-84` | Missing `startTime`, session, SEB, and cohort checks | Questions dumped before exam & outside SEB | High | Verified | Gate on active owned session, window, cohort, SEB | Backend | GET `/questions` pre-start / no SEB -> `403` |
| 9 | Incomplete `restricted` Check & Replay | `start:151-177`; `responses:48-112`; `submit:40-54` | Omits `enforceSingleUse`, DB replay/revocation, `policyHash`; skips `restricted` | Replayable grants; browser switch post-start | High | Verified | D1 `lockdown_replay_cache`, revocation, `policyHash` | Backend/DB | Replay grant -> `403`; `/responses` no grant -> `403` |
| 10 | Non-Durable Registries & Unauth Exit | `security-policy.ts:207-321,359`; `emergency-exit`; `pilot-config` | Isolate-local Maps; omitted exit IDs; non-CT `===` | Revoked tokens live on other isolates; OTP DoS | High | Verified | Persist all in D1; require auth/IDs on exit; `timingSafeEqual` | Backend/DB | Unauth exit -> `401`; restart post-revoke -> `403` |
| 11 | Cross-Classroom `pilot` Escalation | `api/v1/lockdown/pilot/route.ts:79-214` | Checks only global `user.role === 'teacher'` | Teacher A disables Teacher B's lockdown | High | Verified | Check `verifyAccess(classroomId,'teacher')` & `exam.classroomId` | Backend | Teacher A on Room B -> `403` |
| 12 | Self-Asserted Device Enrollment | `devices/enroll:5-36`; `authorize-launch:69-83` | Trusts client posture; no DB token verifier/`exp`/`nonce` | Any browser enrolls as compliant; skips window | High | Verified | Validate window/cohort; DB token w/ `exp`/`nonce` | Backend/DB | `authorize-launch` pre-window -> `400` |
| 13 | Audit Hash Omission & Rate-Limit Race | `classroom/db/index.ts:5553-5583,5751-5790` | Rate limit lacks `AND request_count < ?`; hash omits target cols | Exceeded OTP limits; silent target tampering | High | Verified | Conditional SQL upsert; hash all cols; D1 `batch()`/DO | DB/Backend | 20 parallel vs limit=5 -> 5 pass; alter row -> fail |
| 14 | Windows Native Kiosk Deficiencies | `MainWindow.cs:12,111-191`; `Program.cs:146-171`; `.reg` | Legacy IE `WebBrowser`, uncanceled close, `autoTerminate=false`, unsigned | Easy escape, nav/VM/2nd-monitor bypass, SmartScreen | High | Verified directly | WebView2 + nav allowlist + hard block + code signing | Desktop/Infra | Win11: 2nd monitor, `WM_CLOSE`, ext URL blocked |
| 15 | Weak Local Answer Store & Plaintext | `answer-store.ts:153-161,417-449`; `ExamRunnerModal:347,599` | Predictable metadata PBKDF2 key + plaintext `localStorage` | Local tampering w/ valid GCM tag | Medium | Verified | Ephemeral server-issued WebCrypto/DPAPI key | Frontend | Inspect storage; no plaintext, key required |
| 16 | macOS Stub Arbitrary URL Load | `AppDelegate.swift:56-85` | Protocol handler loads unvalidated `url`/`targeturl` | Open redirect in WKWebView if ever shipped | Medium | Verified | Strict HTTPS allowlist + `WKNavigationDelegate` | Desktop | Unit-test parser vs disallowed hosts |
| 17 | Minimal Browser Listeners & Event Flood | `ExamRunnerModal:722-776`; `integrity-event:36-64` | 4 listeners only; no rate limit or JSON byte cap | Unlogged cheating; DB bloat/DoS | Medium | Verified | Add deterrence listeners; rate limit + 2 KB cap | FE/Backend | POST 100 KB or 50 rapid -> `413`/`429` |
| 18 | Wildcard Host Trust & LTI HMAC | `seb-security.ts:154-160`; `institutional-integration.ts:984-1074` | Trusts `*.workers.dev`; echoes `launchToken`; `!==` & `HS256` | Wider URL trust; timing/HS256 if wired | Medium | Verified | Exact origin allowlist; `timingSafeEqual`; RS256-only | Backend | Spoof `x-forwarded-host: evil.workers.dev` -> fail |
| 19 | Missing Key Separation & Guards | `security-policy.ts:76-86`; `institutional-integration.ts:989-990` | Reuses `LOCKDOWN_POLICY_SECRET`; checks `NODE_ENV` only | Expanded blast radius; silent dev fallback | Medium | Verified | Distinct secrets; fail closed unless local flag | Backend/Infra | Boot staging w/o secret -> throws |
| 20 | Documentation & Assurance Drift | `lockdown/page.tsx`; `docs/lockdown/**`; `SEB_DEPLOYMENT_GUIDE.md` | Claims absent controls; tests mock handlers | False institutional assurance | Medium | Verified | Reconcile docs/UI; route-level negative tests | Docs/QA | Execute real route integration tests |

---

## 27. Future Architecture and Development Roadmap

<!-- svg:roadmap-phases -->
```mermaid
flowchart LR
    P0["Phase 0 (Weeks 1-2): P0 Containment - Secrets, Auth/IDOR, SEB, Hidden Tests, Pyodide"] --> P1["Phase 1 (Weeks 3-6): P1 Hardening - Prod R2, Migrations, D1 Registries, CSRF/WS Origin, CI"]
    P1 --> P2["Phase 2 (Months 2-3): P2 Enterprise - WebView2 Signed Kiosk, Auto-Submit, Observability, DR"]
    P2 --> P3["Phase 3 (Months 4-6): P3 Scale - Self-Hosted Sandbox/SFU, Sharded D1, Monolith Split"]
```

| Phase | Horizon | Exit Criteria |
| :--- | :--- | :--- |
| **Phase 0: P0 Containment** | Weeks 1–2 | Zero hardcoded secrets; `retention`/`policy`/`telemetry`/`submit`/`terminal`/`notifications`/`duplicate`/`benchmark-do` secured; hidden tests stripped; SEB raw headers rejected; Pyodide isolated |
| **Phase 1: P1 Hardening** | Weeks 3–6 | Prod R2 bound; 18 runtime tables migrated cleanly; all security registries in D1; CSRF + WS `Origin` enforced; `aiPolicy` server-side; CI runs `npm test` + `build:vinext` + secret scan |
| **Phase 2: P2 Enterprise** | Months 2–3 | Signed WebView2 Windows kiosk (re-qualified); Worker cron auto-submit; `trustedExecution` grading; HSTS + tightened CSP; Sentry/Logpush + automated D1 backups; reconciled docs |
| **Phase 3: P3 Scale** | Months 4–6 | Self-hosted Firecracker/gVisor Judge0 pool; real Cloudflare Calls/LiveKit SFU + TURN; monoliths split; `minify: true`, `strict: true`, `reactStrictMode: true`; sharded high-churn logs |

---

## 28. Overall Technical Assessment

Cortex Universal Code Platform is a **remarkably ambitious, functionally broad CS education platform** that successfully demonstrates how Cloudflare Workers, D1, Durable Objects, and client-side WebGPU/WASM AI can replace multiple costly SaaS tools. Its strengths in live collaboration, classroom tooling, rich assessment workflow, upload validation, domain-separated HMAC design, and cost-efficient offloading provide a strong foundation worth investing in.

At commit `bf1b592`, however, the repository displays **classic rapid-iteration maturity debt**: strong flagship modules coexist beside unauthenticated legacy endpoints, unauthenticated newer admin routes, hardcoded fallback secrets, unprovisioned production R2/Queue bindings, runtime-only schema drift, and documentation claims that materially outpace actual code.

### Formal Recommendations to College Leadership

1. **Approve Staged Investment & Campus Pilot**: Proceed with IDE self-study, CortexLearn courses, and ungraded Live Class sessions immediately after **Phase 0 (P0 Containment)**.
2. **Hold Graded Assignments & Online Exams**: Defer graded coursework and high-stakes examinations until **Phase 0 + Phase 1** are verified by automated route-level negative security tests running in CI.
3. **Mandate Managed Kiosk + Physical Proctoring for High-Stakes Exams**: Use either properly configured **official Safe Exam Browser** (encrypted `.seb`, URL-bound hashes) or a **rebuilt, code-signed WebView2 kiosk** alongside physical invigilation (1 proctor / 30 seats).

---

## 29. Technical Appendix

### 29.1 Historical Report vs. Current Source (`bf1b592`) Reconciliation Matrix

| Topic | Historical Document Claim | Verified Reality at `bf1b592` | Resolution |
| :--- | :--- | :--- | :--- |
| ORM / Database | `ARCHITECTURE.md` (2026-11-20): Prisma ORM / SQLite / Postgres | Raw D1Wrapper & `node:sqlite` (`DatabaseSync`), zero Prisma | Update `ARCHITECTURE.md`; actual code uses raw SQL wrappers |
| Language Count | `ARCHITECTURE.md`: 17; marketing copy: `16+`/`20`/`25+` | **30 configured** (23 executable, 7 non-exec; Haskell/Elixir plaintext) | Standardize copy to 30 configured (23 executable) |
| API Envelope & Route Count | `ARCHITECTURE.md` / Sep 2026 audit: universal envelope, 40 routes | **146 API routes + 36 pages** (152 prior to 2027-01-01 Gemini removal); mixed JSON envelopes | Standardize envelopes incrementally |
| Attendance Tables | `CORTEX_CLASSROOM_FUNCTIONALITY_REPORT.md` (2026-11-18): removed | Re-created by `migrations/0015_*.sql` (zero API/CRUD) | Either implement API/CRUD or formally drop tables |
| HSTS Header | Sep 2026 `CORTEX_PRODUCTION_SECURITY_AUDIT.md`: HSTS present | Zero `Strict-Transport-Security` header in `next.config.mjs`/`worker.ts` | Add HSTS explicitly |
| Legacy Classroom Auth | Sep 2026 audit: `classroom/[roomId]/route.ts` hardened | Unauthenticated room create, `existingId` impersonation, WS/SSE leak | Disable/remove legacy `/api/v1/classroom/**` |
| Rate Limit Value | Sep 2026 audit: 20 req/min | `executionRateLimiter` = 45 req/min (isolate-local `Map`) | Update docs & tests; migrate to D1/DO |
| Windows Kiosk Engine | `docs/lockdown/**`, `lockdown/page.tsx`: WebView2, QPC, `LLKHF_INJECTED` | `MainWindow.cs:12` uses legacy IE/Trident **`WebBrowser`**, unsigned | Rebuild on WebView2; correct all docs immediately |
| Assurance Language | `SEB_DEPLOYMENT_GUIDE.md:30` ("military-grade"); `SECURITY_LIMITATIONS_DOCUMENT.md` ("Zero" risk) | Critical auth/SEB/key flaws remain; browsers never cheat-proof | Remove absolute claims permanently |
| Classroom Prototype | `docs/classroom-architecture-audit.md` (2026-11-12): pre-D1 in-memory | Replaced by D1 + `ClassroomRoomDO` + exams + teams | Mark legacy doc archived |

### 29.2 Chronological Migration Inventory (16 SQL Files in `migrations/`)

| # | Filename | Bytes | Purpose / Anomaly |
| :---: | :--- | ---: | :--- |
| 1 | `0001_initial_schema.sql` | 11,756 | Core 22 tables |
| 2 | `0002_github_integration.sql` | 968 | `github_connections`, `project_github_links` (`DATETIME` vs runtime `INTEGER` drift) |
| 3 | `0003_fix_classrooms.sql` | 11,756 | Exact duplicate of `0001_initial_schema.sql` |
| 4 | `0004_online_examination_system.sql` | 4,276 | 6 core exam tables + 5 indices |
| 5 | `0005_question_bank.sql` | 1,585 | `question_bank` + 5 indices |
| 6 | `0006_examination_phase3.sql` | 1,294 | `exam_branching_rules` + 2 indices |
| 7 | `0007_examination_security_audit.sql` | 559 | `exams.seb_quit_password_hash` + 2 indices |
| 8 | `0008_examination_phase3_schema_completion.sql` | 1,493 | SEB cols, section limits, session order/heartbeat cols |
| 9 | `0009_user_professional_email.sql` | 361 | `users`/`classroom_members` professional email cols |
| 10 | `0010_live_sessions_state_json.sql` | 380 | `live_sessions` state JSON column |
| 11 | `0011_seb_assessment_hardening.sql` | 1,823 | `seb_consumed_tokens`, branding/SEB parity on `assignments`/`exams` |
| 12a | `0012_email_verification_otps.sql` | 288 | **Duplicate `0012_` prefix** — OTP table |
| 12b | `0012_project_file_versions.sql` | 564 | **Duplicate `0012_` prefix** — file snapshots |
| 13 | `0013_announcement_attachments.sql` | 169 | `announcements.attachments_json` |
| 14 | `0014_user_private_data.sql` | 623 | `user_private_data` encrypted vault |
| 15 | `0015_classroom_teams_and_attendance.sql` | 3,243 | 4 team tables + 2 unused attendance tables |

### 29.3 Representative Historical Archive Summary (228 Tier 3 Files)

All 228 historical files are individually indexed in `documentation/final/CORTEX_REPORT_SOURCE_INDEX.md`:
- `docs/lockdown/` (26 files) + `docs/lockdown/master-release-closure/` (15 files) — RC1/RC3 Lockdown specifications, checklists, student/faculty guides, and multi-domain closure reports.
- `reports/lockdown/` (82 files) — Alpha 1 through Alpha 15 iterative security audits, threat models, and Windows/macOS field logs.
- `reports/classroom-phases/` (68 files) — Phase 2C–4.14 chronological build logs, Phase 4.8 load benchmarks, and DR/accessibility reports.
- `reports/platform-milestones/` (17 files) + `reports/README.md` (1 file) — Acceptance reports, Phase 10 audit (`710982e`), Phase 14 report, and operational runbooks.
- `release/windows/` (11 files), `public/downloads/` (3 files), `docs/pilot/` (3 files), `docs/SEB_DEPLOYMENT_GUIDE.md` (1 file), `apps/cortex-lockdown-macos/MACOS_BUILD_AND_TESTING_CHECKLIST.md` (1 file).

---

## 30. Glossary and References

### 30.1 Technical Glossary

| Term | Definition |
| :--- | :--- |
| **BEK / CK** | Browser Exam Key / Config Key — Safe Exam Browser cryptographic keys expected in URL-bound `RequestHash` / `ConfigKeyHash` headers |
| **BYOK (Removed)** | Former Bring Your Own Key Google Gemini flow — removed on 2027-01-01; `'cortex_gemini_api_key'` kept strictly as a legacy `localStorage` purge entry |
| **CAS** | Compare-And-Swap — atomic conditional SQL update (`WHERE id = ? AND status = 'in_progress'`) preventing duplicate submissions |
| **COOP / COEP** | Cross-Origin-Opener-Policy / Cross-Origin-Embedder-Policy headers enabling `crossOriginIsolated` (`SharedArrayBuffer` / multi-threaded WASM) |
| **CRDT** | Conflict-Free Replicated Data Type (implemented via `Yjs`) enabling concurrent collaborative Monaco editing |
| **CSWSH** | Cross-Site WebSocket Hijacking — exploiting missing `Origin` validation on cookie-authenticated WebSocket upgrades |
| **D1 / DO / R2** | Cloudflare serverless SQLite DB (`D1`), stateful WebSocket coordinator (`Durable Objects`), and object storage (`R2`) |
| **FIM** | Fill-in-the-Middle — code completion prompt strategy (50 lines prefix / 20 lines suffix in `inline.worker.ts`) |
| **IDOR** | Insecure Direct Object Reference — accessing or mutating another user's resource via unverified identifier |
| **PBKDF2** | Password-Based Key Derivation Function 2 (`SHA-256`, `100,000` iterations in Cortex) |
| **SEB** | Safe Exam Browser — open-source managed kiosk browser supporting cryptographic exam header verification |
| **SFU** | Selective Forwarding Unit — central WebRTC media router required beyond P2P mesh limits (>6 peers) |
| **SRI** | Subresource Integrity — SHA hash attribute verifying CDN-hosted scripts have not been tampered with |
| **TOCTOU** | Time-Of-Check-To-Time-Of-Use — race condition between reading a limit/state and updating it non-atomically |
| **Vinext** | Vite-based Next.js App Router runtime adapter targeting Cloudflare Workers (`@vinext/cloudflare`) |

### 30.2 Authoritative References

- **Primary Consolidated Source Index**: `documentation/final/CORTEX_REPORT_SOURCE_INDEX.md` (all 269 workspace Markdown files)
- **Tier 1 Audit Working Papers**: `docs/sas-audit/module-01-classroom.md` through `docs/sas-audit/module-08-system.md` and `CORTEX_COMPLETE_ARCHITECTURAL_ANALYSIS.md`
- **Primary Verified Source Entrypoints**: `src/worker.ts`, `src/middleware.ts`, `wrangler.jsonc`, `next.config.mjs`, `vite.config.ts`, `.github/workflows/classroom-ci.yml`, `scripts/prepare-production-wrangler.mjs`, `src/lib/classroom/{durable-object,node-ws-server,auth,security,seb-security,exam-sanitizer,exam-grader}.ts`, `src/app/api/v1/classrooms/**`, `src/app/api/v1/lockdown/**`, `src/app/api/v1/projects/**`, `src/app/api/v1/execute/route.ts`, `src/app/api/v1/terminal/route.ts`, `src/app/api/v1/notifications/route.ts`, `src/app/api/v1/question-bank/[id]/duplicate/route.ts`, `src/lib/execution/{wasm-runner,local-sandbox,docker-sandbox,cloud-runner,path-sanitizer,rate-limiter}.ts`, `src/lib/ai/{model-registry,model-coordinator,assistant}.ts`, `src/lib/benchmark/benchmark-do-handler.ts`, `apps/cortex-lockdown-windows/src/UI/MainWindow.cs`, `apps/cortex-lockdown-desktop/src/main/ipc-bridge.ts`, `apps/cortex-lockdown-macos/Sources/CortexLockdown/AppDelegate.swift`, `migrations/0001`–`0015`. (All 6 `/api/v1/ai/*` routes removed 2027-01-01.)
- **Governance**: `AGENTS.md`, `docs/COLOR_SYSTEM.md`, `TEST_INFRA.md`.
