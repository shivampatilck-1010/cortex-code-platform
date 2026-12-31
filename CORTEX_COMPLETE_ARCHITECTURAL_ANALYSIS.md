# Cortex Universal Code Platform — Complete Architectural & Security Analysis

**Document Classification**: Enterprise Software Architecture Specification (SAS) Baseline & Institutional Technical Audit  
**Repository Baseline**: Commit `bf1b592` (`7db7454` and `bf1b592` committed on top of `3a0de1f`, clean working tree)  
**Audit Date**: 2026-12-31  
**Audit Methodology**: Strictly read-only, evidence-based static inspection of source code, SQL migrations, infrastructure configuration, build scripts, native desktop clients, documentation, and test suites. Zero application code was modified. No runtime tests or exploit scripts were executed during this audit.  
**Redaction Policy**: All hardcoded secret values, staging fixtures, fallback keys, static OTPs, and magic bypass strings discovered in source/config files are strictly redacted (`[REDACTED]`). Zero emojis appear anywhere in this document.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Platform Vision and Purpose](#2-platform-vision-and-purpose)
3. [Complete Module Inventory](#3-complete-module-inventory)
4. [Classroom — Detailed Analysis](#4-classroom--detailed-analysis)
5. [IDE — Detailed Analysis](#5-ide--detailed-analysis)
6. [Code Execution Infrastructure](#6-code-execution-infrastructure)
7. [AI Ecosystem](#7-ai-ecosystem)
8. [Examination and Assessment System](#8-examination-and-assessment-system)
9. [Secure Examination and Anti-Cheating Assessment](#9-secure-examination-and-anti-cheating-assessment)
10. [Remaining Platform Modules](#10-remaining-platform-modules)
11. [System Architecture](#11-system-architecture)
12. [Database Architecture](#12-database-architecture)
13. [API Architecture](#13-api-architecture)
14. [Authentication and Authorization](#14-authentication-and-authorization)
15. [Security Assessment](#15-security-assessment)
16. [Infrastructure and Deployment](#16-infrastructure-and-deployment)
17. [Performance and Scalability](#17-performance-and-scalability)
18. [Testing and Verification](#18-testing-and-verification)
19. [Technical Limitations](#19-technical-limitations)
20. [Recommended Improvements](#20-recommended-improvements)
21. [Future Architecture Roadmap](#21-future-architecture-roadmap)
22. [Overall Technical Assessment](#22-overall-technical-assessment)
23. [Evidence and Source Code References](#23-evidence-and-source-code-references)

---

## 1. Executive Summary

**Cortex Universal Code Platform** is a full-stack, edge-first educational software engineering platform combining a browser-based multi-language IDE, live collaborative classrooms (with real-time code broadcast, shared whiteboards, presentations, Q&A, WebRTC video/audio mesh, and project teams), structured interactive courses (`CortexLearn`), an algorithmic Practice Hub and competitive Arena, a split-pane Benchmark workspace, browser-local AI assistance (in-browser Qwen3.5 WebGPU/WASM plus deterministic local heuristics; cloud Google Gemini and `/api/v1/ai/*` routes removed on 2027-01-01), an online examination engine, and experimental Safe Exam Browser (SEB) / native kiosk lockdown tooling.

The platform is built on **Next.js 15.2 / React 19 / Vinext (Cloudflare Workers)** backed by **Cloudflare D1 (SQLite)**, **Durable Objects (`ClassroomRoomDO`)**, and client-side WebAssembly/WebGPU offloading designed to operate at near-zero infrastructure cost. Its codebase spans **36 App Router pages**, **146 API route handlers** (down from 152 after removing the 6 `/api/v1/ai/*` routes on 2027-01-01), **60 unique platform database tables**, **30 configured languages (23 executable)**, **299 programming challenges**, and **9 JSON-backed courses (324 learning items)**.

### Core Architectural & Security Verdict

Cortex demonstrates substantial engineering breadth and strong individual building blocks (hibernation-capable Durable Object WebSocket signaling, domain-separated HMAC internal handoff tokens, PBKDF2-SHA256 authentication with constant-time compare, CAS-guarded exam submission, magic-byte file upload validation, D1-backed SEB token replay table, and zero-cost client-side AI/media offloading).

However, **as of commit `bf1b592`, Cortex is NOT production-ready for high-stakes institutional examinations or strict multi-tenant data isolation without targeted P0/P1 remediation**:

- **P0 Critical Security Findings**: Unauthenticated/spoofed-RBAC Lockdown admin routes (`retention`, `policy`, `telemetry`); auto-provisioned exam sessions bypassing timers/attempts in `/lockdown/submit` and `/lockdown/sync-answers`; hardcoded fallback secrets/keyrings across build scripts and runtime files (`prepare-production-wrangler.mjs`, `turnstile.ts`, `db/index.ts`, `health/internal`, `wrangler.jsonc`, `security.ts`, `ipc-bridge.ts`); SEB verification bypass via plaintext `.seb` keys and raw `x-seb-client-*` headers; legacy unauthenticated `/api/v1/classroom/**` routes and PeerJS cloud signaling; unauthenticated `/api/v1/terminal` endpoint; cross-user notification injection IDOR (`POST /api/v1/notifications`); unauthenticated Benchmark DO WebSocket relay (`BENCHMARK:<roomId>`); all 241 hidden Practice/Challenge test cases shipped in client JS / RSC payloads; cross-teacher Question Bank duplication IDOR; and Pyodide executing untrusted Python on the main browser thread without SRI.
- **Critical Functional / Operational Gaps**: Production R2 binding (`ASSETS_BUCKET`) is missing and explicitly stripped by `prepare-production-wrangler.mjs:66` (forcing silent fallback to ephemeral in-memory storage); 18 of 60 database tables exist only in runtime DDL skipped on D1; `QuestionBankModal` writes JSON keys that `exam-grader.ts` ignores (silently misgrading bank-created questions); `extend-time` always returns HTTP 403 due to an unpopulated isolate-local policy map; Classroom/Exam `aiPolicy` remains unenforced on local Qwen3.5; IDE Convert mode discards source code and sends `PUT` (405) on overwrite; and native Windows Lockdown (`MainWindow.cs`) uses legacy IE `WebBrowser` rather than WebView2 as claimed in docs.

### Institutional Readiness Summary

| Deployment Scenario | Current Readiness | Primary Blockers |
| :--- | :--- | :--- |
| Internal Demos & Sandboxed Self-Study | Suitable with caveats | Public Judge0/Wandbox rate limits, jsDelivr/HuggingFace CDN dependency (cloud Gemini & `verify-key` removed 2027-01-01) |
| Classroom Live Teaching & Formative Practice | Conditional after P0 fixes | Production R2 binding, legacy `/api/v1/classroom/**` removal, WS `Origin` check, hidden test leaks |
| Graded University Assignments | Not ready until P0/P1 fixed | SEB raw-header bypass, hidden test WS/list leaks, `aiPolicy` bypass, single-isolate attempt mutex |
| High-Stakes / Proctored Institutional Exams | Not ready (major remediation required) | Lockdown admin auth holes, `/lockdown/submit` session bypass, hardcoded audit keyring, legacy IE WinForms kiosk, doc-vs-code drift |

---

## 2. Platform Vision and Purpose

Cortex addresses a real institutional gap in computer science education: colleges typically fragment coding instruction across disparate tools (separate desktop compilers, video conferencing apps, LMS submission portals, online judges, and third-party exam browsers). Cortex unifies five institutional workflows under a single browser-accessible platform with a low-cost Cloudflare Workers operating model:

1. **Universal Browser IDE**: Zero-install multi-language coding, SQL practice, visualization, and local AI tutoring usable on lab desktops and student laptops.
2. **Real-Time Live Classroom**: Synchronized teacher-to-student code broadcast, collaborative Monaco CRDT sessions, Meet-style WebRTC audio/video, shared whiteboards, slide presentations, Q&A polls, and project team studios.
3. **Structured Curriculum & Practice**: Self-paced courses (`CortexLearn`), 299 algorithmic/programming/SQL challenges (`Practice Hub` and `Arena`), and side-by-side performance comparison (`Benchmark` and `Compare`).
4. **Online Examination & Assessment**: Sectioned, randomized, adaptively branched assessments with live cohort monitoring, force-submit, manual grade overrides, and audit trails.
5. **Institutional Cost Efficiency**: Heavy compute (Qwen3.5 inference, JS/TS execution, Pyodide Python, `MediaRecorder` lecture recording, P2P WebRTC media, ZIP bundling) is offloaded to student hardware to minimize server bills.

---

## 3. Complete Module Inventory

Implementation status taxonomy used throughout this specification:
- **Fully implemented and verified**: Complete in code and corroborated by static/test contract evidence (no runtime test execution performed in this read-only audit).
- **Implemented but not fully verified**: Substantively complete in source, lacking full end-to-end/edge/multi-isolate verification or containing minor defects.
- **Partially implemented**: Core path exists, but significant capabilities, UI wiring, or edge-runtime parity are missing.
- **UI-only or placeholder**: Interface or stub exists without working backend persistence/logic.
- **Planned or missing**: Referenced by types, docs, or configs, but absent from implementation.
- **Broken or potentially insecure**: Contains verified functional breakage or Critical/High security defects.

| # | Module / Subsystem | Primary Paths | Primary Storage / Runtime | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Classroom Core (CRUD, Roles, Join, Teams) | `src/app/classroom/**`, `src/app/api/v1/classrooms/**` | D1/SQLite (`classrooms`, `classroom_members`, `project_teams`) | Implemented but not fully verified |
| 2 | Classroom Live Transport (DO / WS / SSE) | `src/lib/classroom/durable-object.ts`, `node-ws-server.ts`, `stream/route.ts` | `CLASSROOM_ROOM_DO`, `live_sessions`, `classroom_events` | Broken or potentially insecure |
| 3 | Classroom Legacy Routes & PeerJS | `src/app/api/v1/classroom/**`, `src/lib/classroom/collab-sync.ts` | In-memory `ClassroomRoomManager` + DB writes + PeerJS Cloud | Broken or potentially insecure |
| 4 | Classroom Storage (Resources/Attachments) | `src/lib/classroom/storage.ts`, `announcements/upload`, `resources/upload` | R2 staging only; prod falls back to ephemeral `Map` | Partially implemented |
| 5 | Classroom Attendance / Roll Call | `migrations/0015_*.sql`, `ClassroomContext.tsx:486` | Schema exists; zero API/CRUD; client memory + CSV only | UI-only or placeholder |
| 6 | Live Class SFU Video Infrastructure | `src/lib/classroom/sfu-adapter.ts`, `live/sfu-token/route.ts` | Local HMAC stub (no Cloudflare Calls/LiveKit calls) | Planned or missing |
| 7 | IDE Editor & Workbench | `src/app/ide/page.tsx`, `CortexIdeShell.tsx`, `MonacoCodeEditor.tsx` | CDN Monaco v0.49, React state, hooks | Implemented but not fully verified |
| 8 | IDE Project/File CRUD, Export/Import, Versions | `src/app/api/v1/projects/**`, `src/lib/project/db/index.ts` | D1/SQLite (`projects`, `project_files`, `project_file_versions`) | Broken or potentially insecure |
| 9 | IDE GitHub Integration | `src/app/api/v1/projects/[id]/github/**`, `auth/github/**` | D1/SQLite (`github_connections`, `project_github_links`); zero UI | Broken or potentially insecure |
| 10 | IDE Terminal (PowerShell + Fallback) | `TerminalPanel.tsx`, `powershell-engine.ts`, `api/v1/terminal/route.ts` | Client virtual shell + Pyodide + unauth server fallback | Broken or potentially insecure |
| 11 | IDE SQL Editor & Engine | `src/lib/sql/database-engine.ts`, `src/app/api/v1/sql/**` | Node `node:sqlite` child process / stateless cloud fallback | Implemented but not fully verified |
| 12 | IDE Debugger / WebPreview / Collab / Modals | `DebuggerPanel.tsx`, `WebPreviewPanel.tsx`, `broker.ts`, `SettingsModal.tsx` | Trace/regex stepper; `blob:` preview; local `BroadcastChannel` | Broken or potentially insecure |
| 13 | Cloud Code Execution (`cloud-runner.ts`) | `src/lib/execution/cloud-runner.ts`, `api/v1/execute/route.ts` | Judge0 CE -> Piston -> Wandbox | Broken or potentially insecure |
| 14 | Local & Docker Sandboxes | `src/lib/execution/{local,docker}-sandbox.ts` | Host spawn (dev) / Docker CLI (5/23 langs) | Broken or potentially insecure |
| 15 | Client WASM Runners (JS/TS Worker, Pyodide) | `src/lib/execution/wasm-runner.ts` | Blob Worker (JS/TS) / Main-thread Pyodide v0.27.0 | Broken or potentially insecure |
| 16 | Local In-Browser AI (Qwen3.5-0.8B / 2B) | `src/lib/ai/**`, `src/components/panels/AIAssistantPanel.tsx` | `@huggingface/transformers`, WebGPU/WASM, IDB v2 resume | Implemented but not fully verified |
| 17 | Cloud AI (Google Gemini) & `/api/v1/ai/*` | Removed (`src/app/api/v1/ai/**`, `env.ts`) | 6 routes + Gemini REST + BYOK vault removed (2027-01-01) | Removed (2027-01-01) |
| 18 | Examinations & Question Bank | `src/components/classroom/exams/**`, `api/v1/classrooms/[id]/exams/**`, `question-bank/**` | D1/SQLite (`exams`, `exam_*`, `question_bank`) | Broken or potentially insecure |
| 19 | Lockdown API, SEB & Audit Ledger | `src/app/api/v1/lockdown/**`, `src/lib/lockdown/**`, `seb-*.ts` | D1/SQLite (`lockdown_*`, `seb_consumed_tokens`) + isolate Maps | Broken or potentially insecure |
| 20 | Native Kiosk Apps (Win / Electron / macOS) | `apps/cortex-lockdown-{windows,desktop,macos}/` | WinForms IE `WebBrowser` / Electron prototype / Swift stub | Broken or potentially insecure |
| 21 | Auth, Users, Profiles & Redis Cache | `src/app/api/v1/auth/**`, `src/lib/auth/**`, `src/lib/cache/redis.ts` | D1/SQLite (`users`, `sessions`, etc.) + Upstash Redis REST | Implemented but not fully verified |
| 22 | Practice Hub & Challenges | `src/components/practice/**`, `src/app/challenges/**`, `src/lib/challenges/**` | Client bundle (299 challenges, 241 hidden tests leaked) | Broken or potentially insecure |
| 23 | Arena & Competitive Coding | `src/app/api/v1/arena/**`, `src/lib/arena/**` | `.cortex/data/arena.db` / D1 (`arena_*`) | Broken or potentially insecure |
| 24 | Benchmark & Compare + DO Collab | `src/components/benchmark/**`, `compare/**`, `benchmark-do-handler.ts` | `CLASSROOM_ROOM_DO` (`BENCHMARK:*`), `benchmark_*` | Broken or potentially insecure |
| 25 | CortexLearn (Courses & Labs) | `src/components/learn/**`, `src/app/learn/**`, `public/courses/*.json` | Dual split: 3 DB courses vs 9 JSON courses (324 items) | Partially implemented |
| 26 | Code Visualization / Step Tracer | `src/components/visualization/**`, `src/lib/visualization/**` | 6 active adapters (Py/JS/TS/C/C++/SQL), 10 planned | Broken or potentially insecure |
| 27 | Admin, Feedback, Notifications, Health, Video | `src/app/admin/**`, `api/v1/{admin,feedback,notifications,health,version}`, `api/video` | D1/SQLite (`platform_feedback`, `notifications`) | Broken or potentially insecure |
| 28 | Landing, Legal, Suites & SEO | `src/app/{page,privacy,terms,security,suites}/**`, `sitemap.ts`, `robots.ts` | Next.js Server Components + edge caching headers | Fully implemented and verified |

---

## 4. Classroom — Detailed Analysis

Full working audit: [module-01-classroom.md](docs/sas-audit/module-01-classroom.md).

### 4.1 Functional Scope & Architecture

Cortex Classroom merges an LMS dashboard (`src/app/classroom/page.tsx`, ~4,029 lines) with a synchronous Live Class workspace (`src/app/classroom/[roomId]/live/[sessionId]/page.tsx` and `LiveClassroomClient.tsx`). It covers:

- **Classroom lifecycle**: Create, edit, list, join by 8-char code or ID, archive, restore, code regeneration, member roster, suspension (bounded up to 365 days), removal, paginated event history, analytics, and leaderboard.
- **Communication & materials**: Announcements (with `attachments_json` from `0013_announcement_attachments.sql`, magic-byte upload checks up to 25 MB, `sandbox` CSP download headers), class/direct/teacher messages, and course resources.
- **Assignments & grading**: Assignment CRUD, test case evaluation (`tester.ts` stripping hidden test cases on GET/run), rate-limited submissions (1 req / 5s), Jaccard similarity check, rubric/override grading, draft/published release control, and SEB configuration parity.
- **Live Class workspace** (12 modules): `PreJoinLobby`, `MeetingStageModule` (Meet-style active speaker sorting, 12 tiles/page, Data Saver), `ChatSidebar` (Q&A upvoting, live polls up to 6 options, transcript `.txt`), `ParticipantsSidebar` (mute all, stop cams, mic/cam/share/chat locks, block/remove), `FollowTeacherContext` (surface sync + `BroadcastChannel`), `CodeStudioModule` (teacher broadcast, student observation, live viz), `WhiteboardModule` (16ms point batching, optimistic concurrency), `PresentationModule` (JSZip PPTX XML importer, laser pointer), `AssignmentsModule` (Web Worker JS/TS evaluator with 1s watchdog; regex heuristics for partial C++/Py snippets), `ResourcesModule`, `useLectureRecorder` (client `MediaRecorder`), and `lectureExport` (JSZip + formula-safe CSV).
- **Project Teams**: Settings, formation modes, locking, theme policies, studio, gallery (batched activity query), and domain-separated HMAC `team_preview` auto-assign workflow (`0015_classroom_teams_and_attendance.sql`).
- **Attendance**: Tables (`attendance_sessions`, `attendance_records`) exist in migration `0015` and `classroom/db/index.ts:842-862`, but **zero API routes and zero DB CRUD methods exist**; roll call runs only in client memory (`ClassroomContext.tsx:486`) with CSV export.

### 4.2 Real-Time Transport Architecture

```mermaid
flowchart TB
    Browser["Browser Client (ClassroomContext + WebSocketClient)"]
    Worker["Cloudflare Worker (src/worker.ts)"]
    Auth["ClassroomAuth (DB Session / live_session Token / Guest Opt-In)"]
    DO["ClassroomRoomDO (Hibernation + KV Storage + Alarm)"]
    NodeWS["node-ws-server.ts (Port 3002, Dev/Node Fallback)"]
    SSE["SSE Stream (/api/v1/classrooms/[id]/stream)"]
    D1["Cloudflare D1 / node:sqlite"]

    Browser -->|"WSS /api/v1/classrooms/[id]/ws"| Worker
    Worker -->|"Pre-upgrade Auth + Membership Check"| Auth
    Auth -->|"Signed x-cortex-internal-auth (internal_rpc)"| DO
    DO -->|"Debounced Flush / Alarm / Last-Socket Close"| D1
    Browser -.->|"Dev/Node Fallback"| NodeWS
    Browser -.->|"Reconnect Catchup (?sinceSequence=N)"| SSE
    SSE -->|"getMissedEvents()"| D1
```

```mermaid
sequenceDiagram
    participant C as "Student Browser"
    participant W as "Worker (src/worker.ts)"
    participant A as "ClassroomAuth + D1"
    participant D as "ClassroomRoomDO"
    participant T as "Teacher Browser"

    C->>W: "WSS Upgrade (/api/v1/classrooms/[id]/ws)"
    W->>W: "Delete spoofed x-cortex-internal-auth header"
    W->>A: "authenticateRequest() or verifyLiveSessionToken() or ?guest=true"
    A-->>W: "User + role (active member, not suspended)"
    W->>W: "Sign internal_rpc HMAC token"
    W->>D: "stub.fetch(internalReq with x-cortex-internal-auth)"
    D->>D: "acceptWebSocket(server, tags) + serializeAttachment(auth)"
    C->>D: "resync_request / WEBRTC_OFFER / Yjs doc_sync_step1"
    D->>T: "Unicast WebRTC signaling (sender stamped from attachment)"
    D-->>C: "Atomic hydration snapshot (chat, poll, permissions, wb, pres)"
```

### 4.3 Module 1 Key Security & Durability Findings

- **Hardcoded secrets in build/config** (`scripts/prepare-production-wrangler.mjs:40-53`, `wrangler.jsonc:56`, `security.ts:45` — all `[REDACTED]`): Production build script injects fallback secrets into `dist/server/wrangler.json` plain `vars` if env vars are absent.
- **Production R2 deleted** (`prepare-production-wrangler.mjs:66`): `delete config.r2_buckets;` forces uploaded resources and announcement attachments onto ephemeral isolate-local `Map` storage in production Workers.
- **Legacy `/api/v1/classroom/**` & PeerJS** (`[roomId]/route.ts`, `[roomId]/events/route.ts`, `collab-sync.ts:232-275`): Unauthenticated room creation writes real DB `teacher` rows; unauthenticated `action=join` accepts spoofable `existingId` (impersonating teachers — currently asserted by `tests/teacher-account-preservation.test.ts:105-120`); unauthenticated WS/SSE leaks participant code and DB roster; PeerJS uses predictable unauthenticated IDs.
- **Unfiltered SSE replay** (`stream/route.ts:61-66`): Streams all `missedEvents` without filtering private DMs (`direct`/`teacher`) or `grade.updated`/`submission.graded`.
- **Hidden test & submission code leaks**: `GET /submissions` (`submissions/route.ts:53-65`) fails to strip hidden test cases from `testResults`; `POST/PATCH /assignments` broadcast unredacted assignments + `sebQuitPasswordHash` over WS; `AssignmentsModule.tsx:961` broadcasts `ASSIGNMENT_SUBMITTED` (full student code) to all peers; `POST /submit` returns `similarStudentName` to the submitting student (`line 236`).
- **DO / Node WS gaps**: `durable-object.ts:904-920` skips `POST` auth unless `APP_ENV === 'production'` (ignoring `NODE_ENV`); `messages/route.ts:121-137` omits `x-cortex-internal-auth` and ignores `!res.ok` (breaking live messages in prod) and lets students set `recipientType: 'announcement'` (`line 103`); DO `doc_sync_step1` lacks read ACL; `team:*` Yjs docs writable by any student; `MONACO_CRDT_UPDATE` broadcasts raw frames to all sockets; `yDocs` are lost on DO hibernation eviction; neither `worker.ts` nor `node-ws-server.ts` validates WS `Origin` (CSWSH risk); `node-ws-server.ts:250,1988` omits `recipientType === 'teacher'` DM privacy filter.
- **Teams & hygiene**: 5 mutating team routes omit `verifySameOriginRequest`; `teams/studio/route.ts:50` exposes raw `userEmail` to students/guests; `reserveAssignmentAttempt` uses a single-isolate JS mutex (`db/index.ts:2227-2263`); `void finalizeSubmission()` lacks `ctx.waitUntil`; `Math.random()` used for guest IDs, join codes, and download tokens; join routes lack rate limiting; `sfu-adapter.ts:125` is a local HMAC stub reusing `'internal_rpc'` purpose; guests get 403 on `/live/ice-servers` and `/live/sfu-token`; `members/route.ts:52` ignores `'teachers_only'`; `auth.ts:391` lacks `try/catch` around `decodeURIComponent`.

---

## 5. IDE — Detailed Analysis

Full working audit: [module-02-ide.md](docs/sas-audit/module-02-ide.md).

### 5.1 Editor, Language, Workspace & Panel Architecture

- **Editor**: `@monaco-editor/react` v4.6.0 / `monaco-editor` v0.49.0 loaded from **jsDelivr CDN** (no `loader.config`, bundled `monaco-editor` not self-hosted). Defines 5 custom themes (`cortex-dark`, `practice-dark`, `cs-dark`, `cortex-light`, `practice-light`) matching `docs/COLOR_SYSTEM.md`. Uses `JetBrains Mono` (`Fira Code` is referenced but not loaded in `layout.tsx`). No Monaco `DiffEditor` or CodeLens.
- **Languages**: **30 configured languages** (`src/config/languages.ts`): 23 executable (matching `ALLOWED_LANGUAGES`) and 7 non-executable (`json`, `yaml`, `xml`, `html`, `css`, `markdown`, `plaintext`). Marketing copy drifts (`16+` / `20` / `25+`). **`haskell` and `elixir` map to `plaintext`** (no syntax highlighting).
- **IntelliSense & formatting**: Built-in CDN web workers (JS/TS/JSON/CSS/HTML) + static snippets for 8 languages (`snippets.ts`) + opt-in local Qwen3.5-0.8B ghost text. **No LSP.** Formatting uses a custom client scanner (`code-formatter.ts`, not Prettier).
- **Files, projects, versions & GitHub**: Signed-in users get D1/SQLite persistence (`projects`, `project_files` with virtual `parentId`, `project_file_versions` pruning to 20 snapshots/file). Guests remain in volatile React memory. GitHub OAuth + link/sync routes exist (`github/route.ts`, `github/sync/route.ts`) with **zero frontend UI**. Server `/download` and `/export` routes are unwired in UI; version history has zero UI.
- **Terminal**: Dual-engine: (1) client-side PowerShell 7.4 simulation (`powershell-engine.ts`) with Pyodide/Web Worker execution and browser `fetch` emulation of `curl`/`iwr`; (2) server fallback `POST /api/v1/terminal` (no PTY, no persistent FS, unauthenticated).
- **SQL engine**: Node 22 built-in `node:sqlite` child process locally (5s timeout, dialect transpilation for 5 SQL flavors, regex sandbox guard) and stateless `executeInCloudRunner` fallback on Cloudflare Workers (returns synthetic `col_1, col_2...` and empty schema). `sql_query_history` has no file in `migrations/`.
- **Debugger**: **Not a real DAP/GDB/PDB debugger.** `useIdeDebugger.ts` + `DebuggerPanel.tsx` operate as a trace-playback stepper (when `/api/v1/visualize` trace exists) or a static client-side regex line stepper (`extractVariablesUpToLine`). Watch expressions perform dictionary lookup only. `F5`/`F10`/`Shift+F11` are unbound; `F11` is bound to fullscreen.
- **WebPreview**: Inline `<iframe sandbox="allow-scripts allow-modals">` is properly isolated, **but `handleOpenInNewTab` (`WebPreviewPanel.tsx:79-85`) opens a parent-origin `blob:` URL via `window.open(url, '_blank')`** (same-origin XSS).
- **Dead/mismatched wiring**: `src/app/ide/page.tsx` (4,146 lines) duplicates `useIdeFiles` and `useIdeExecution`; `handleConvertActiveFile` (`ide/page.tsx:973-982`) sends `PUT` instead of `PATCH` (HTTP 405); `CortexIdeShell.tsx:194` discards `saveStatus: _saveStatus` (hiding errors/conflicts); `SettingsModal.tsx` (895 lines) and `PracticeSidebar.tsx` are unrendered/unused; `DiffModal.tsx` is never opened; `CollaborationBroker` uses a single hardcoded `BroadcastChannel('cortex-collab-default-project')` and never applies inbound edits; `CortexIdeShell.tsx:396-403` omits `'tests'` from default workbench tabs.

### 5.2 End-to-End IDE User Journey

```mermaid
flowchart LR
    Open["1. Open /ide (Skeleton + Auth Check)"] --> Project["2. Load/Create Default Project (D1 or Guest Memory)"]
    Project --> File["3. Create/Open File (5-Tier Language Detector)"]
    File --> Edit["4. Edit in CDN Monaco (Snippets + Optional Qwen3.5)"]
    Edit --> Save["5. 800ms Debounced PATCH (expectedUpdatedAt 409 API)"]
    Save --> Run["6. Run (Preview / SQL Engine / execution engine.ts)"]
    Run --> Output["7. OutputPanel (stdout, stderr, Stdin, Diagnostics)"]
    Output --> Fix["8. Dual-Stage Quick Fix / Viz Trace Stepper"]
    Fix --> Edit
```

1. `/ide` renders `IdeWorkspaceSkeleton`, calls `GET /api/v1/projects` (authenticated auto-creates empty `Default Project`; guests stay volatile with `files: []`). Unauthenticated requests with `?projectId=` redirect to `/login`.
2. Empty explorer prompts `"Let's create your first project"`; creating/selecting a file detects language via 5 tiers (override -> extension -> shebang -> content heuristics -> fallback).
3. Monaco loads from jsDelivr with custom theme, `JetBrains Mono`, built-in workers, 8-lang snippets, and optional Qwen3.5 ghost text.
4. Edits autosave after 800ms with `expectedUpdatedAt` (note `handleRun`, `handleRunAllTests`, `handleRunBenchmark`, `upsertWorkspaceFile`, and rename omit `expectedUpdatedAt`, and `CortexIdeShell` hides `saveStatus`).
5. Execution routes HTML/CSS to `WebPreviewPanel`, SQL to `POST /api/v1/sql/execute` (or stateless cloud fallback), and other languages to `src/lib/execution/engine.ts` (Module 3).
6. Output renders in `OutputPanel` with ReDoS-capped diagnostics mapped via `deltaDecorations` (not native `monaco.editor.setModelMarkers`, so Problems/F8 miss server errors).
7. Quick Fix runs 0ms deterministic regex repair in `InlineQuickFixWidget` (`Local Engine`; cloud Gemini Stage 2 & `verify-key` removed 2027-01-01).

### 5.3 Module 2 Key Security Findings

- **[CRITICAL]** Unauthenticated `POST /api/v1/terminal` (`terminal/route.ts:45-468`), no CSRF, spoofable `x-forwarded-for`, unwhitelisted `gcc`/`g++` trailing flags.
- **[HIGH]** Same-origin XSS via `WebPreviewPanel.tsx:79-85` new-tab `blob:` URL (can access same-origin `localStorage` drafts and authenticated APIs; legacy `cortex_gemini_api_key` is now purged on sign-in).
- **[HIGH]** ZIP import path traversal (`path = '/' + filename`), missing decompression-bomb cap, and unconditional wipe of existing files (`import/route.ts:40-90`).
- **[HIGH]** Zero `verifySameOriginRequest` CSRF protection across all `/api/v1/projects/**`, `/api/v1/sql/**`, and `/api/v1/terminal` mutations.
- **[HIGH]** Plaintext `github_connections.access_token` (`repo` scope when `mode=link`).
- **[MEDIUM-HIGH]** Unvalidated `repo_owner`/`repo_name`/`default_branch` interpolated into GitHub API URLs (`github/sync/route.ts:43,56,74`).
- **[MEDIUM]** Upload lacks `.env`/`.git`/drive-letter/zip-bomb guards; `Content-Disposition` quotes/CRLF unstripped in `download`/`export`; `ShareModal` embeds `sandbox="allow-scripts allow-same-origin"`; SQL child inherits `{ ...process.env }`; `PATCH /api/v1/projects/[id]` echoes forged fields in JSON response; `POST /api/v1/visualize` unauthenticated with wildcard CORS.

---

## 6. Code Execution Infrastructure

Full working audit: [module-03-execution.md](docs/sas-audit/module-03-execution.md).

### 6.1 Routing Hierarchy & Providers

```mermaid
flowchart TD
    Client["Client Code Run (engine.ts)"] -->|"HTML/CSS"| Preview["WebPreviewPanel srcDoc"]
    Client -->|"SQL in IDE"| SqlAPI["POST /api/v1/sql/execute (node:sqlite / cloud fallback)"]
    Client -->|"JS/TS (non-challenge)"| JsWorker["Web Worker (wasm-runner.ts, 8s terminate)"]
    Client -->|"All Other / Challenges"| ExecAPI["POST /api/v1/execute (15s timeout, 4x 429 retry)"]
    ExecAPI --> Mode{"getExecutionMode()"}
    Mode -->|"EXECUTION_MODE=docker"| Docker["docker-sandbox.ts (5/23 langs)"]
    Mode -->|"development (non-prod)"| Local["local-sandbox.ts (host spawn)"]
    Mode -->|"default / prod / Workers"| Cloud["cloud-runner.ts"]
    Cloud -->|"1. Primary (5s)"| Judge0["Judge0 CE (23/23 langs)"]
    Judge0 -->|"Fail/Queue"| Piston["Piston (8s, PISTON_URL unset -> skipped)"]
    Piston -->|"Fail"| Wandbox["Wandbox (6s, 9/23 langs)"]
    ExecAPI -.->|"502/503/504 Fallback"| BrowserFB["Browser Fallback: JS Worker / Pyodide / C++ & SQL JS Tracers"]
```

- **Judge0 CE** (`cloud-runner.ts:8-32,433-568`): Exact 23/23 match with `ALLOWED_LANGUAGES`; reads `JUDGE0_API_URL`/`KEY`/`HOST` from `process.env` only (not `globalThis.env`). Hardcoded 5s HTTP deadline; plain UTF-8 JSON (only `additional_files` uses base64 ZIP); never emits `memory_limit_exceeded`; unknown language IDs silently fall back to Python `113`.
- **Piston** (`cloud-runner.ts:131-228`): Reads `process.env.PISTON_URL` only; returns `null` when unset (ignores `src/config/env.ts:60` default). No auth header; 8s timeout; hardcodes `memoryUsageMb: 16`.
- **Wandbox** (`cloud-runner.ts:116-126,235-377`): Covers 9/23 languages with hardcoded compiler tags (`go-1.27.4`, `rust-1.100.0`, etc.); no CPU/memory limits; 6s timeout.
- **Timing mismatch**: Worst-case sequential chain `5s + 8s + 6s = 19s`, exceeding `engine.ts`'s 15s client abort timeout. Zero circuit breaker, health tracking, or caching.
- **Language version drift**: Major discrepancies across `config/languages.ts`, Judge0 IDs, and Piston metadata for `ruby`, `csharp`, `swift`, `dart`, `lua`, `perl`, `fsharp`, `sql`, and `haskell`.
- **Cloudflare Workers config gap**: `wrangler.jsonc` defines no `JUDGE0_*`, `PISTON_URL`, `WANDBOX_URL`, `EXECUTION_MODE`, or `CORTEX_QUEUE` bindings. `worker.ts:61-107` `queue()` consumer drops `stdin`.

### 6.2 Isolation & Resource Limits Matrix

| Control | `cloud-runner.ts` | `docker-sandbox.ts` | `local-sandbox.ts` (dev) | `wasm-runner.ts` (Worker / Pyodide) |
| :--- | :--- | :--- | :--- | :--- |
| CPU / Wall | Judge0: cpu<=10s, wall<=15s (5s HTTP); Wandbox: none | `<=10s` wall, `--cpus 1.0` | 1s-15s wall (no CPU quota) | JS/TS: 8s terminate; Pyodide: 10s Promise race (cannot stop loop) |
| Memory | Judge0: `<=256m`; others: none | `--memory 256m --memory-swap 256m` | None (host RAM) | None (browser heap unbounded) |
| Output Cap | 1 MB post-receipt slice | 1 MB before-append check | 1 MB before-append check | None (unbounded) |
| PIDs / Procs | Judge0: `30` | `--pids-limit 30` | None | Single thread / Worker |
| Network | Provider-side | `--network none` | Bypassable Python `sitecustomize.py` hook | Full same-origin `fetch`/`XHR`/`WS` |
| FS / User / Seccomp | Provider-side | `1000:1000`, `--read-only`, `--cap-drop ALL`, `no-new-privileges`, `/workspace:ro`; no seccomp/`--ulimit` | Host OS user, full host FS | Worker: no DOM; Pyodide: **main thread + full DOM/cookies** |
| Coverage / Status | 23/23 (Judge0), 9/23 (Wandbox) | 5/23 langs; breaks typed TS & multi-file C/C++; no `compilation_error` | Full dev host langs; `spawn({ shell: false })` | JS/TS Worker; Pyodide v0.27.0 no SRI |

### 6.3 Module 3 Key Security Findings

- **[CRITICAL]** Pyodide runs on the **main browser thread** with no Worker, no SRI `integrity` (`wasm-runner.ts:2880-2900`), persistent singleton state, unrestricted `pypi.org` `micropip`, and full DOM/cookie access.
- **[CRITICAL]** `/api/v1/terminal` (`terminal/route.ts:43,399-449`) diverges from `getExecutionMode()`, forcing host `local-sandbox.ts` whenever `NODE_ENV !== 'production'`, omitting concurrency slots, auth, CSRF, body cap, and 503 fail-closed checks.
- **[HIGH]** `executionRateLimiter` (`rate-limiter.ts:12,39,92`) is an isolate-local `Map` (45/min, 6 concurrent), keyed on unverified `cortex_session` cookie slices `(0,16)` and spoofable `x-forwarded-for` before `cf-connecting-ip` (`execute/route.ts:16-30`), and absent on 5 execution routes (`/arena/run`, `/arena/submit`, `/benchmark/run`, `/classrooms/[id]/arena/run`, `/sql/execute`).
- **[HIGH]** `local-sandbox.ts:142-158` skips Python socket audit-hook injection if a user supplies `sitecustomize.py`; `path-sanitizer.ts` does not block `sitecustomize.py`, mid-path `C:`, Windows reserved names, or symlinks.
- **[HIGH]** Student source code and stdin are sent to public third-party APIs (`ce.judge0.com`, `wandbox.org`) with no user disclosure/opt-out.
- **[MEDIUM]** `execute/route.ts` uses wildcard CORS (`*`), no CSRF, no JSON byte cap, and checks `NODE_ENV` instead of `APP_ENV` for 503 fail-closed. `Dockerfile` runs as `root` with `chmod 777 /app/data` and no Docker CLI/socket.

---

## 7. AI Ecosystem

Full working audit: [module-04-ai.md](docs/sas-audit/module-04-ai.md).

### 7.1 Local-Only AI Architecture (Cloud Gemini Removed 2027-01-01)

```mermaid
flowchart LR
    UI["AIAssistantPanel / Practice Mentor / Benchmark Optimize / Compare / Inline Ghost Text"]
    Coord["model-coordinator.ts (Transition Queue + Mutual Exclusion)"]
    ChatW["chat.worker.ts (Qwen3.5-2B-ONNX, ~1.32-1.47 GB)"]
    InlineW["inline.worker.ts (Qwen3.5-0.8B-ONNX, ~558-619 MB)"]
    HF["HuggingFace Hub + IDB v2 Resumable Range Fetch + Browser Cache"]
    CDN["jsDelivr ONNX Runtime WASM"]
    Offline["assistant.ts (0ms Regex Quick Fix + Stub Convert)"]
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

- **Local in-browser LLMs** (`@huggingface/transformers` v4.3.2):
  - `onnx-community/Qwen3.5-2B-ONNX` (`q4f16` ~1.32 GB / `q4` ~1.47 GB) for chat, Practice mentor (UI-scoped to question description, no hidden tests passed), Benchmark Optimize, and Compare workspace evaluation (`CompareWorkspaceClient.tsx` migrated off deleted `/api/v1/ai/chat`).
  - `onnx-community/Qwen3.5-0.8B-ONNX` (`q4f16` ~558 MB / `q4` ~619 MB) for opt-in inline ghost text (400ms debounce, 50/20 line FIM window).
  - Resumable downloader (`resumable-hf-fetch.ts`): IndexedDB `cortex_hf_resume_v2` with 4 MB append-only parts and HTTP `Range`/`206`/`416`, plus Browser Cache API persistence. Enforces `referrerPolicy: 'no-referrer'` for HuggingFace CDN.
  - Hardware tuning (`hardware.ts`): WebGPU probe (`canCoHostBothModels` requires `maxBufferSize >= 2 GiB`); forces `numThreads = 1; simd = true` when `!crossOriginIsolated` (always true because COOP/COEP headers are absent). Lacks mobile/Apple UA sniffing and `navigator.deviceMemory` checks.
  - Production pruning: `prepare-production-wrangler.mjs:73-102` deletes `ort-wasm-*.wasm` > 25 MiB from `dist/client` (Workers asset limit), relying on jsDelivr CDN at runtime.
- **Cloud LLM (Google Gemini) — REMOVED (2027-01-01)**: All 6 `/api/v1/ai/{analyze,autofix,chat,convert,suggest,verify-key}/route.ts` handlers, `GEMINI_API_KEY`/`GOOGLE_API_KEY` env config, `InlineQuickFixWidget` key drawer, `SettingsModal` key section, and `geminiApiKey` payload mapping have been deleted. `user-private-store.ts:33` retains `'cortex_gemini_api_key'` strictly inside `STATIC_LOCAL_PRIVATE_KEYS` to purge legacy browser keys; `user_private_data.encrypted_secrets` stays unused for non-destructive schema compatibility (`db/index.ts` passes `null`). Zero user code is sent to third-party cloud LLM APIs.
- **Deterministic / Broken Paths**: Quick Fix (`autoFixOffline` / `analyzeAndFixErrorOffline`) is a deterministic regex engine (mislabelled `offline_ast`). **IDE Convert mode (`ide/page.tsx:967` -> `assistant.ts`) still calls `convertCode()`, discarding source code and returning `toConfig.starterCode`** (and hitting HTTP 405 on overwrite).

### 7.2 Module 4 Key Security Findings

- **[RESOLVED / REMOVED]** Unauthenticated `api/v1/ai/verify-key/route.ts` proxy, unencoded `?key=` params, cloud `/api/v1/ai/chat` `aiPolicy` bypass, guest `localStorage['cortex_gemini_api_key']` BYOK exposure, and external code/peer-name egress to Google Gemini — resolved by full removal of cloud Gemini and `/api/v1/ai/*` on 2027-01-01.
- **[CRITICAL — STILL OPEN]** Unenforced Classroom/Exam `aiPolicy` for local Qwen3.5: UI `hideAiToggle` only hides buttons; clients can still invoke local WebGPU/WASM inference, and `classroom/db/index.ts:1988` defaults to `'allowed'` (invalid enum value).
- **[HIGH — STILL OPEN]** `aiRateLimiter` (20/min) in `rate-limiter.ts` is isolate-local, keys on spoofable `x-forwarded-for`, and never calls `acquireSlot`/`releaseSlot`.
- **[MEDIUM — STILL OPEN]** Local prompt injection via raw string concatenation (`</prefix>` / `<|im_end|>` control token injection in `fim-helpers.ts:76-85`). (Positive: AI outputs render as plain React text nodes — no direct markdown HTML XSS.)

---

## 8. Examination and Assessment System

Full working audit: [module-05-exams.md](docs/sas-audit/module-05-exams.md).

### 8.1 Scope & Data Model

The Examination subsystem comprises **27 exam API routes**, **3 question-bank routes**, **11 UI components** under `src/components/classroom/exams/`, direct launch route `src/app/classroom/[roomId]/exam/[examId]/page.tsx`, core libraries (`exam-branching.ts`, `exam-grader.ts`, `exam-sanitizer.ts`), and 9 tables (`migrations/0004`–`0008`, `0011`, plus runtime-only columns `submission_receipt` and `answer_digest` on `exam_sessions`). It is decoupled from `assignments`/`tester.ts`, sharing only SEB column parity and `seb_consumed_tokens`.

### 8.2 Full Examination Lifecycle

```mermaid
sequenceDiagram
    participant F as "Faculty (Builder / Bank / Branching)"
    participant API as "Exam APIs + D1"
    participant S as "Student (ExamRunnerModal)"
    participant L as "Lockdown / SEB Touchpoints"

    F->>API: "POST /exams (draft/published/active)"
    F->>API: "POST /questions, /import-from-bank, /sections, /branching-rules"
    S->>API: "POST /exams/[examId]/start"
    API->>L: "SEB / restricted grant check (gaps documented in Sec 9)"
    API-->>S: "exam_sessions + shuffled order (NOTE: branchingRules leaked)"
    loop "During Exam (15s heartbeat + debounced autosave)"
        S->>API: "PUT /sessions/[sessionId]/responses (server recomputes branch)"
        S->>API: "POST /heartbeat (serverTime -> monotonic clock) & /integrity-event"
    end
    alt "Client Timer Expiry or Student Submit"
        S->>API: "POST /sessions/[sessionId]/submit (CAS in_progress -> submitted)"
    else "Faculty Intervention"
        F->>API: "POST /dashboard/candidates/[userId]/terminate (force_submit/terminate)"
    end
    API->>API: "gradeQuestionResponse() (programming stays pending)"
    F->>API: "PUT /submissions/[sessionId]/grade (hardcodes isPublished: true)"
```

### 8.3 Module 5 Key Findings & Manipulation Points

- **[CRITICAL] Cross-teacher Question Bank IDOR** (`src/app/api/v1/question-bank/[id]/duplicate/route.ts:1-25`): Zero `teacher_id` ownership check; any teacher can clone another teacher's bank item including `correctAnswer` and hidden test cases.
- **[CRITICAL] Silent Misgrading of Question Bank UI Items**: `QuestionBankModal.tsx:246-252` persists `{ correctOptionId }`, `{ correctOptionIds }`, `{ correctAnswer }`, whereas `exam-grader.ts:46-105` reads `optionId`/`selectedOptionId`, `optionIds`/`selectedOptionIds`, `value`/boolean. Bank-created objective questions silently score 0 or negative marks!
- **[CRITICAL] Lockdown Session Bypass** (detailed in Section 9): `lockdown/submit` and `sync-answers` auto-create missing `exam_sessions` with fresh `expiresAt`.
- **[HIGH] Adaptive Branching Leak**: `exam-sanitizer.ts:120-171` strips answers/hidden tests/SEB secrets, **but does NOT delete `exam.branchingRules`**.
- **[HIGH] Broken `extend-time`**: `extend-time/route.ts:75-81` calls `enforceTimeExtension()`, which checks an isolate-local `sessionBindings` Map never populated by `bindSessionToPolicy()` — always returns HTTP 403.
- **[HIGH] Cross-exam `questionId` Injection & Uncapped Manual Scores**: `responses`, `submit`, and `grade` do not verify `question.examId === examId`; manual grade override lacks upper-bound clamping to `q.points`/`exam.totalMarks`.
- **[HIGH] Missing CSRF & Rate Limiting**: Core exam/QB mutation routes (`start`, `questions/**`, `sections/**`, `responses`, `submit`, `heartbeat`, `integrity-event`, `question-bank/**`) lack CSRF checks; **zero exam/QB endpoints have rate limiting**.
- **[MISSING / BUGS]**: No programming auto-grading (`trustedExecution` never passed anywhere); no SQL question type; no exam rubrics (`ExamRubric` is an unused stub); no server-side auto-submit cron/alarm; `section.timeLimitMinutes` unenforced; `start/route.ts` allows starting `ended`/`results_published` exams and suffers a stale `sessions` filter bug on expired attempts; `passingMarks: 0` coerced to `40`; `submit/route.ts` writes graded response rows before CAS-claiming the session; `ExamRunnerModal` recreates `setInterval` every second and clears `pendingQueueRef` before submit finishes; analytics CSV route exists but is unused by UI; `direct` exam page defaults to `{ id: 'student_direct' }` before `/auth/me` resolves.

---

## 9. Secure Examination and Anti-Cheating Assessment

Full working audit with detailed notes: [module-06-lockdown.md](docs/sas-audit/module-06-lockdown.md).

### 9.1 Honest Assurance Boundary: Prevention vs Detection vs Deterrence vs Forensic Auditability

**No online examination system can be claimed completely cheat-proof.** Institutions must separate four distinct security properties:

| Layer | Browser-Only Exam | Managed Kiosk / OS Lockdown | Supervised Physical Exam Room |
| :--- | :--- | :--- | :--- |
| **Prevention** | Server answer redaction (`exam-sanitizer.ts`), D1 CAS double-submit protection, server deadline (on `/classrooms/.../submit`) | OS task-switch blocking, process blocking, navigation allowlist, VM/multi-monitor denial (only when genuinely enforced & signed) | Blocks external phones, smartwatches, printed notes, HDMI splitters, confederates, programmable USB keyboards |
| **Detection** | Best-effort `blur`, `tab_hidden`, `fullscreen_exit`, `paste_attempt` (all bypassable via DevTools/extensions) | Process/window/monitor/injection telemetry (requires real signed client attestation) | Human proctor observation and seat checks |
| **Deterrence** | Honor-code modals, warnings, audit notices | Kiosk framing, restricted desktop UX | Physical presence and identity checks |
| **Forensic Auditability** | Server timestamps, response history, hash-chained `lockdown_audit_log` + checkpoints (once keyring & hash scope fixed) | Signed desktop telemetry + client binary hash verification | Signed attendance logs, seating charts, incident reports |
| **Cannot Guarantee** | Blocking DevTools, console, extensions, Playwright/CDP, OS multitasking, screen capture, VMs, external AI/devices | Hardware attacks, second physical device, HDMI splitter capture, unattested OS tampering | Subtle collusion without seat/screen line-of-sight |

### 9.2 Native Kiosk / Desktop Lockdown Reality Check

| Platform | Actual Repository State | Served in `/lockdown/downloads` | Verified Gaps vs Docs/UI Claims |
| :--- | :--- | :--- | :--- |
| **Windows (C# WinForms)** `apps/cortex-lockdown-windows/` | Real source compiled to unsigned `.exe`/`.zip` | Yes (`isDigitallySigned: false`) | Uses legacy IE/Trident **`WebBrowser` (`MainWindow.cs:12`)**, **NOT WebView2**. No nav allowlist, `OnFormClosing` uncanceled, `autoTerminate = false`, VM/hash/monitor checks ignored or OK-bypassable, hardcoded `sess_lockdown_native`, weak `System.Random`, missing `WM_KEYDOWN`/`LLKHF_INJECTED`, invalid `%~dp0` in `.reg`. |
| **Desktop (Electron)** `apps/cortex-lockdown-desktop/` | Prototype TS source | No | Hardcoded emergency-exit bypass (two magic challenge strings + one static 6-digit OTP, `[REDACTED]`, `ipc-bridge.ts:107-110`); unauthenticated IPC; `--windowed`/`--dev` unlocks kiosk & DevTools; `sandbox: false`, `webviewTag: true`, blanket permission grant. |
| **macOS (Swift)** `apps/cortex-lockdown-macos/` | ~180-line skeleton (5 Swift files) | No (`BLOCKED`, `downloadUrl: null`) | `AppDelegate.swift:56-85` loads arbitrary URLs from `cortex-lockdown://` without host/scheme allowlist; no watchdog/telemetry/exit. |
| **Linux / Chromebook** | Absent | No | Not implemented. |

**Critical Documentation Contradiction**: `src/app/lockdown/page.tsx:390,401`, `docs/lockdown/master-release-closure/ADVERSARIAL_SECURITY_REVALIDATION.md`, `SECURITY_LIMITATIONS_DOCUMENT.md`, and `docs/SEB_DEPLOYMENT_GUIDE.md:30` claim WebView2, `EnvironmentValidator.cs`, `LocalBuffer.cs`, QPC timers, `LLKHF_INJECTED` filtering, 44 blacklisted processes, `"military-grade"`, and `"Zero"` residual risk — none match the actual `apps/cortex-lockdown-windows/src/` implementation.

### 9.3 Assessment Across Attack Vectors (A–E)

- **Browser/client manipulation (A)**: `ExamRunnerModal.tsx:722-776` attaches only 4 listeners (`fullscreenchange`, `visibilitychange`, `blur`, `paste`). No `copy`, `cut`, `contextmenu`, `keydown` (F12/Ctrl+Shift+I), `beforeunload`, `resize`, print CSS, or watermark. Zero `navigator.webdriver`/CDP/extension detection.
- **Direct API manipulation (B)**: Unauthenticated `retention`/`policy`/`telemetry`, auto-provisioned sessions in `lockdown/submit` & `sync-answers`, pre-exam question reads, downloadable plaintext BEK + raw `x-seb-client-*` header bypass, cross-classroom teacher downgrade in `pilot/route.ts`.
- **Script-based cheating (C)**: An HTTP script with a student cookie can fetch `.seb`, extract BEK, dump questions pre-start, invent `sessionId`s for infinite time/attempts, flood `integrity-event`, spoof telemetry on peer sessions, and DoS-burn 3-attempt exit OTPs.
- **External assistance (D)**: Client-side camera/audio heuristics (`proctoring-engine.ts`) lack server stream attestation; offline backup uses unencrypted `localStorage` (`ExamRunnerModal.tsx:347,599`) or predictable metadata PBKDF2 keys (`answer-store.ts`).
- **Server-side integrity (E)**: Verified positives include D1 `seb_consumed_tokens` UNIQUE constraint, CAS submit on `/classrooms/.../submit`, `exam-sanitizer.ts` answer redaction, HMAC receipts on `/lockdown/submit`, and salted+peppered OTP CAS. Verified flaws include rate-limit TOCTOU (`db/index.ts:5553-5583`), audit hash omitting target columns, D1 `BEGIN IMMEDIATE`/JS mutex failing across isolates, hardcoded audit checkpoint keyring, and in-memory-only revocation/replay/sequence/pilot registries.

### 9.4 Structured 9-Field Vulnerability Register (Module 6 — All 20 Items)

| # | Vulnerability / Potential Bypass | Affected Component | Root Cause | Security Impact | Severity | Status | Recommended Remediation | Layer | Safe Local/Staging Test |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Unauthenticated Retention Read/Hold/Purge | `api/v1/lockdown/retention/route.ts:16-45,49-137` | `ClassroomAuth` imported, never called; defaults `department_dean`; trusts body `actorRole`/`actorId`. | Full audit log exposure, unauthorized hold/purge audits. | Critical | Verified directly | Require session auth; derive role/ID server-side; scope to dept/exam. | Backend | Unauth GET/POST -> `401`; spoofed student role -> `403`. |
| 2 | Unauthenticated Policy Read, Binding & Tampering | `api/v1/lockdown/policy/route.ts:21-79,86-184` | No auth; GET mutates session policy bindings; POST trusts body `actorRole`. | Policy tampering and active-session binding corruption. | Critical | Verified directly | Enforce `ClassroomAuth`, ownership, CSRF, server-derived role. | Backend | Unauth GET w/ `sessionId` and POST `update` -> `401`/`403`. |
| 3 | Telemetry Auth/RBAC Spoofing & Cross-Session Injection | `api/v1/lockdown/telemetry/route.ts:10-53,56-139` | GET trusts query `role`/`actorId`; POST omits `session.userId` & `examId`. | Telemetry disclosure and forged violation framing. | Critical | Verified | Require auth + teacher exam scope on GET; verify ownership/examId on POST. | Backend | Unauth GET `role=department_dean` -> `401`; cross-user POST -> `403`. |
| 4 | Infinite Timer / Attempt Reset via Auto-Provisioned Sessions | `api/v1/lockdown/submit/route.ts:130-165`; `sync-answers/route.ts:135-156` | Unknown `sessionId` creates fresh `in_progress` row (`expiresAt = now + durationMs`), skipping window/enrollment/attempts/examId. | Full bypass of timer, deadline, attempt cap, ACL; mints valid HMAC receipts. | Critical | Verified directly | Remove auto-provisioning; require session from `/start` and check `examId`. | Backend / DB | POST `/lockdown/submit` w/ random `sessionId` -> `404`/`403`, no DB row. |
| 5 | Hardcoded Audit Checkpoint Secret & Keyring | `src/lib/classroom/db/index.ts:5919,6000,6031-6034` | Static literal HMAC secrets (`k1`, `k2`, `[REDACTED]`). | Forged checkpoints conceal audit-log rewrites. | Critical | Verified | Load keyring from env/KMS; fail closed when unset; rotate keys. | Backend / Infra | Verify checkpoint throws without env secret. |
| 6 | SEB Verification Bypass & Secret Fallbacks | `seb-security.ts:72-92,124-140,280-292`; `seb-config/route.ts`; `assignments/[asgId]/submit/route.ts:69-77` | Fallbacks lack prod check; deterministic BEK fallback; plaintext BEK in `.seb`; raw `x-seb-client-*` headers/body accepted. | Scripts extract BEK and bypass SEB; forged launch tokens if secret unset. | Critical | Verified | Fail closed without secrets; CSPRNG BEK; encrypt `.seb`; require URL-bound `RequestHash`/`ConfigKeyHash`. | Backend / Infra | Send raw `x-seb-client-*` header -> `403`; boot prod w/o secret -> throws. |
| 7 | Hardcoded Electron Exit Backdoor & Unsafe IPC | `apps/cortex-lockdown-desktop/src/main/ipc-bridge.ts:107-110`; `index.ts:23-29`; `kiosk-window.ts:74-150` | Magic challenge strings & static 6-digit OTP (`[REDACTED]`); unauth exit/save IPC; `--dev` unlocks kiosk; `sandbox: false`, `webviewTag: true`. | Total kiosk escape and config overwrite if shipped. | Critical | Verified directly | Remove backdoor; server-verified redemption only; `sandbox: true`; disable `--dev` in prod. | Desktop Client | Launch prod build w/ `--dev` or override IPC -> rejected. |
| 8 | Pre-Exam & Out-of-SEB Question Disclosure | `exams/[examId]/questions/route.ts:7-48`; `exams/[examId]/route.ts:47-84` | Missing `startTime`, active session, SEB/Lockdown, and cohort (`assignedStudentIds`) checks. | Questions dumped before exam opens and outside SEB/Lockdown. | High | Verified | Gate student questions on owned active session, window, cohort, and SEB/Lockdown proof. | Backend | GET `/questions` pre-`startTime` or w/o SEB -> `403`/redacted. |
| 9 | Incomplete `restricted` Enforcement & Grant Replay | `start/route.ts:151-177`; `responses/route.ts:48-59,101-112`; `submit/route.ts:40-54` | `start` omits `enforceSingleUse`, DB replay/revocation, `classroomId`, `policyHash`; `responses`/`submit` skip `restricted`. | Launch grants replayable; browser switch allowed post-start. | High | Verified | Persist consumed nonces in D1 `lockdown_replay_cache`; check D1 revocation/`classroomId`/`policyHash`; enforce on `responses`/`submit`. | Backend / DB | Replay grant on 2nd `/start` -> `403`; `/responses` w/o grant -> `403`. |
| 10 | Non-Durable Revocation/Replay/Sequence & Unauth Exit | `security-policy.ts:207-321,359,465-484`; `emergency-exit/route.ts:107-230`; `sync-answers/route.ts:9`; `pilot-config.ts:154` | Isolate-local Maps reset per CF isolate; `emergency-exit` allows omitted identity fields; non-CT `===`; swallowed DB errors. | Revoked tokens accepted on other isolates; unauth DoS burns OTP. | High | Verified | Move all registries to D1; require auth/grant + mandatory IDs on exit; use `timingSafeEqual`. | Backend / DB | Unauth `POST /emergency-exit` -> `401`; restart after revoke -> `403`. |
| 11 | Cross-Classroom Teacher Escalation in Pilot API | `api/v1/lockdown/pilot/route.ts:79-214` | Checks only `user.role === 'teacher'`, never classroom/exam ownership. | Teacher A disables Teacher B's lockdown or revokes access. | High | Verified | Check `verifyAccess(req, classroomId, 'teacher')`, verify `exam.classroomId`, restrict global revoke to `admin`. | Backend | Teacher A calls `/pilot` on Teacher B's room -> `403`. |
| 12 | Self-Asserted Device Enrollment & Weak Trust Token | `devices/enroll/route.ts:5-36`; `authorize-launch/route.ts:69-83`; `security-policy.ts:331-342` | Trusts client posture claims; no DB persistence, `exp`, `nonce`, or verifier. | Any browser enrolls as compliant; `authorize-launch` skips window/cohort. | High | Verified | Validate window/cohort; DB-backed token verifier w/ `exp`/`nonce`; treat posture as advisory without MDM. | Backend / DB / Infra | `POST /authorize-launch` pre-window -> `400`; test expiry/replay. |
| 13 | Audit Hash Omission, D1 Tx Assumption & Rate-Limit Race | `src/lib/classroom/db/index.ts:5553-5583,5751-5790,5862-5876` | Rate limit lacks `AND request_count < ?`; hash omits target cols; `BEGIN IMMEDIATE`/mutex ineffective across D1 isolates. | Exceeded OTP limits; silent target tampering passes verify; chain forks. | High | Verified | Conditional SQL upsert; hash all cols; serialize appends via D1 `batch()` or DO. | DB / Backend | 20 parallel reqs vs limit=5 -> 5 pass; alter `target_student_id` -> verify fails. |
| 14 | Windows Native Kiosk Deficiencies | `MainWindow.cs:12,111-125,142,191,320`; `Program.cs:146-171`; `KeyboardHook.cs`; `register-protocol.reg` | Legacy IE `WebBrowser`, uncanceled close, `autoTerminate=false`, VM/monitor bypass, hardcoded `sess_lockdown_native`, unsigned binary, invalid `%~dp0`. | Easy escape, arbitrary navigation, undetected VM/2nd monitor, SmartScreen warnings. | High | Verified directly (`MainWindow.cs:12`) | Migrate to WebView2 w/ nav allowlist; hard-block VM/multi-display; cancel close; real `sessionId`; code-sign. | Desktop Client / Infra | Win11 staging: 2nd monitor & `WM_CLOSE` & external URL blocked; sig valid. |
| 15 | Weak Local Answer Encryption & Plaintext Backup | `answer-store.ts:153-161,417-449`; `ExamRunnerModal.tsx:347,599` | Predictable metadata PBKDF2 key + v1 fallback (20k iters); plaintext `localStorage`. | Local user reads/alters offline answers with valid GCM tag. | Medium | Verified | Ephemeral server-issued per-session WebCrypto/DPAPI key; remove v1 & plaintext backup. | Frontend / Client | Inspect `localStorage`/IDB; no plaintext, decryption fails w/o key. |
| 16 | macOS Stub Arbitrary URL Load | `AppDelegate.swift:56-85` | Protocol handler loads unvalidated `url`/`targeturl`. | Open redirect inside WKWebView if shipped. | Medium | Verified | Strict HTTPS allowlist + `WKNavigationDelegate`; keep macOS blocked. | Desktop Client | Unit-test parser against disallowed hosts. |
| 17 | Browser Anti-Cheat Gaps & Event Flood | `ExamRunnerModal.tsx:722-776`; `integrity-event/route.ts:36-64` | Minimal listeners; no rate limit or JSON byte cap. | Unlogged cheating; DB bloat/DoS. | Medium | Verified | Add best-effort listeners; distributed rate limit + 2 KB body cap. | Frontend / Backend | POST 100 KB details or 50 rapid events -> `400`/`413`/`429`. |
| 18 | Wildcard Host Trust, Non-CT LTI HMAC & Token Echo | `seb-security.ts:154-160`; `seb-config/route.ts:57-59`; `institutional-integration.ts:984-1074` | `*.workers.dev`/`*.cortex.dev` trusted; query `launchToken` echoed; unused LTI lib uses `!==` & allows `HS256`. | Wider URL trust surface; crafted `.seb` links; timing/HS256 risk if wired. | Medium | Verified | Exact origin allowlist; drop query `launchToken` echo; `timingSafeEqual` & RS256-only. | Backend | Pass `x-forwarded-host: evil.workers.dev` -> rejected. |
| 19 | Missing Key Separation & Build/Prod Guards | `security-policy.ts:76-86`; `institutional-integration.ts:989-990` | `getServerPepper` reuses `LOCKDOWN_POLICY_SECRET`; checks only `NODE_ENV`. | Expanded blast radius; silent dev fallback on misconfig. | Medium | Verified | Separate distinct secrets; fail closed unless explicit local dev flag. | Backend / Infra | Boot staging w/o secrets -> startup throws. |
| 20 | Assurance & Documentation Integrity Gap | `src/app/lockdown/page.tsx`; `docs/lockdown/**`; `SEB_DEPLOYMENT_GUIDE.md:30`; `scripts/test-seb-assessment-hardening.ts` | Docs/UI advertise absent controls; tests mock handlers rather than real routes. | False institutional assurance and compliance risk. | Medium | Verified | Reconcile docs/UI with actual code; add route-level negative security tests. | Docs / QA | Route-level integration suite executed against staging handlers. |

---

## 10. Remaining Platform Modules

Full working audit: [module-07-remaining.md](docs/sas-audit/module-07-remaining.md).

- **Authentication, Users, Profiles & Redis Cache** (14 API routes, 6 libs, 5 pages; includes commits `7db7454` and `bf1b592`):
  - Password policy (`password-strength.ts`): min 10 chars, upper, lower, number or symbol. PBKDF2-SHA256 (`100,000` iterations, `constantTimeCompare()` returns early on length mismatch).
  - Live username availability (`GET /api/v1/auth/check-username`) uses Upstash Redis REST (`src/lib/cache/redis.ts`, 600s taken / 60s available, D1 60/min/IP limit). Caveat: `SET` places value in URL path and populates isolate-local `memoryCache` (stale on Redis error).
  - **Findings**: Hardcoded Turnstile secret fallback (`turnstile.ts:14-16`, `[REDACTED]`); hardcoded `TEACHER_INVITE_CODES` fallback (`email-otp.ts:12-18`, `[REDACTED]`); `github/callback/route.ts:165-179` falls back to **unverified** email for account linking (Google properly checks `email_verified === true`); `reset-password/route.ts:55-60` skips revoking existing sessions and lacks rate limit/atomic token consumption; `forgot-password` lacks rate limit/Turnstile, interpolates unescaped `user.name` into HTML email, leaks existence via 500 vs 200; `send-verification-otp` & `register` lack IP rate limit/Turnstile and have non-atomic OTP attempt check; `welcome-email.ts` marks `welcomeEmailSent: true` before sending; `login`/`register` return `sessionId` in JSON alongside `HttpOnly` cookie and do not delete prior session row.
- **Practice Hub & Challenges**: **299 challenges** (`dsa`: 161, 159 hidden; `programming`: 84, 82 hidden; `sql`: 54, 0 hidden). Mounted inside `/ide` using isolated React state (`activePracticeChallenge`) so practice files never pollute Explorer. Auth modal gates Run/Submit. **CRITICAL**: `src/app/challenges/page.tsx` (`'use client'`) bundles all 299 challenges including **all 241 hidden test cases**, and `challenges/[id]/page.tsx:63` passes unsanitized `ssrChallenge` into RSC payload.
- **Arena & Competitive Coding**: Uses `arena_workspaces` and `arena_submissions` (`.cortex/data/arena.db` locally / D1 prod). **HIGH**: Leaderboard computes `MAX(score)` and `MIN(execution_time_ms)` across **separate** submissions (0ms error + 100% pass yields fake 0ms win) and exposes raw `user_id`; unauthenticated guest execution and zero rate limits on `/run` and `/submit`.
- **Benchmark, Compare & DO Collab**: `CompareWorkspaceClient.tsx` + `BenchmarkWorkspace.tsx` + `benchmark-do-handler.ts`. **CRITICAL**: `src/worker.ts:187-191` routes `/api/v1/benchmark/collab/:roomId/*` directly to `CLASSROOM_ROOM_DO.idFromName('BENCHMARK:' + roomId)` **before Classroom auth** — zero auth, zero `Origin`/CSWSH check, no `roomId` charset/length cap (unlimited DO instantiation), spoofable `clientId` impersonation/eviction, unbounded `fallbackSockets`, no HTTP/code/field caps. `/benchmark/run` omits `validateProjectFiles`, body cap, `runType` enum, and rate limit.
- **CortexLearn**: **Dual-catalog split**: DB-seeded `courses-data.ts` has 3 courses / 4 lessons (`lessonsCount` metadata stale), whereas `public/courses/*.json` serves **9 courses / 324 items**. `learning_progress` has FKs to `learning_courses`/`learning_lessons`, risking FK failures in D1 for JSON-only courses. `NotesLessonView.tsx` uses `react-markdown ^10.1.0` without `rehype-raw` (safe against raw HTML XSS).
- **Visualization / Step Tracer**: 6 active adapters (`python` `sys.settrace`, `javascript`/`typescript` Node `vm`, `c`/`cpp` deterministic TS `cpp-tracer.ts`, `sql` deterministic TS `sql-visualizer.ts`); 10 languages marked `planned`. **HIGH**: `sql-adapter.ts:20-22,40,98` uses module-level mutable globals (`lastPreparedSql`, `lastPreparedFile`), creating a cross-user race. `POST /api/v1/visualize` allows unauthenticated `bodyFiles` exec with wildcard CORS.
- **Admin, Feedback, Notifications, Health, Version, Video**:
  - **CRITICAL**: `POST /api/v1/notifications` (`notifications/route.ts:82-110`) lets any authenticated user inject arbitrary notifications to any `targetUserId` and `classroomId`.
  - **HIGH**: `health/route.ts:69-76` and `health/internal/route.ts:25-33` use hardcoded monitoring secret fallback (`[REDACTED]`), non-constant-time `===`, and read `process.env` only.
  - `GET /api/v1/admin/analytics` and `GET /api/v1/feedback` are properly admin-gated; `POST /api/v1/feedback` is unauth/unrate-limited with Discord/Slack webhook injection and leaks recipient email. `GET /api/v1/version` publicly exposes `sqlite3-wal`, `UNSIGNED`, `BLOCKED`, `INR 0`. `/api/video` has sync `fs.openSync` without `try/finally` (unused on Workers).
- **Landing, Legal, Suites & SEO**: All Server Components (`/` + `/privacy`, `/terms`, `/security`, `/suites/{ide,classroom,lockdown}`, `robots.ts`, `sitemap.ts`) with proper `X-Robots-Tag` and edge cache headers. Minor hardening: escape `<` as `\u003c` in JSON-LD `JSON.stringify`.

---

## 11. System Architecture

Full working audit: [module-08-system.md](docs/sas-audit/module-08-system.md).

```mermaid
flowchart TB
    subgraph Client["User Devices (Browser + Optional Desktop Clients)"]
        Web["Next.js 15 / React 19 UI (36 Pages, 3 Contexts)"]
        WASM["WebGPU/WASM: Qwen3.5 (0.8B/2B) + JS Worker + Pyodide"]
        Kiosk["WinForms IE WebBrowser (unsigned) / Electron Proto / macOS Stub"]
    end

    subgraph Edge["Cloudflare Edge (src/worker.ts + Vinext)"]
        Worker["Worker fetch() + queue() Handler"]
        DO["ClassroomRoomDO (Hibernation + KV Storage + Alarm)"]
        Assets["ASSETS (dist/client, 211 files)"]
        D1["Cloudflare D1 (cortex-db, 60 tables)"]
        R2["R2 ASSETS_BUCKET (STAGING ONLY - Missing in Prod)"]
        Q["CORTEX_QUEUE (MISSING in Prod & Staging)"]
    end

    subgraph External["External Services"]
        Runners["Judge0 CE / Piston / Wandbox"]
        HF["HuggingFace Hub + jsDelivr CDN + PyPI"]
        OAuth["Google / GitHub OAuth & GitHub API"]
        Mail["Resend / SMTP + Turnstile + Upstash Redis"]
        RTC["Public STUN / Optional TURN / Optional SFU / PeerJS Cloud"]
    end

    Web -->|"HTTPS / 146 API Routes"| Worker
    Web -->|"WSS (Classroom & Benchmark)"| Worker
    Kiosk -->|"cortex-lockdown:// & HTTPS"| Worker
    Web --> WASM
    WASM --> HF
    Worker --> Assets
    Worker --> DO
    Worker --> D1
    Worker -.->|"Prod falls back to in-memory Map"| R2
    Worker -.->|"Unbound - runs inline"| Q
    Worker --> Runners
    Worker --> OAuth
    Worker --> Mail
    Web --> RTC
```

### Cross-Cutting Characteristics

- **State Management**: Zero Zustand/Redux; 3 React Contexts (`ThemeContext`, `ClassroomContext` [4,026 lines], `FollowTeacherContext`) plus local hooks.
- **Worker-First Routing (`src/worker.ts`)**: `validateStartupSecrets()` -> `setEnv()` -> legacy `/?projectId=` redirect -> edge cookie presence guard (`/classroom`, `/dashboard`, `/admin`, bypassed on `?token`/`launchToken`/`sebToken` or `/live/`) -> `/videos/*` & `/brand/*` caching -> Benchmark DO bypass (`BENCHMARK:<roomId>`) -> Classroom WSS pre-upgrade auth & `internal_rpc` signing -> Vinext fetch handler with `X-Robots-Tag` and SEO `Cache-Control`.
- **Node/Container Dual-Runtime Parity**: Local dev uses `node:sqlite` (`DatabaseSync`, WAL) + `node-ws-server.ts` (port 3002), whereas production uses D1 + `ClassroomRoomDO`. Several subtle behavioral divergences exist between the two runtimes (DO vs Node WS DM filtering, SQLite `node:sqlite` vs cloud SQL fallback, `BEGIN IMMEDIATE` transactions vs D1, R2 vs local/memory).

---

## 12. Database Architecture

### 12.1 Complete Table Inventory (60 Unique Platform Tables + 3 SQL Fixture Tables)

| Domain | Count | In `migrations/` | Runtime-Only Drift (Skipped on D1 `init()`) |
| :--- | :---: | :--- | :--- |
| Auth, Core & Classroom | 20 | `users`, `sessions`, `password_reset_tokens`, `email_verification_otps`, `classrooms`, `classroom_members`, `announcements`, `messages`, `assignments`, `submissions`, `grades`, `feedback`, `live_sessions`, `classroom_invites`, `resources`, `notifications`, `classroom_events` | `platform_feedback`, `classroom_whiteboards`, `classroom_presentations` |
| Exams & Question Bank | 9 | `exams`, `exam_sections`, `exam_questions`, `exam_sessions`, `exam_question_responses`, `exam_integrity_events`, `question_bank`, `exam_branching_rules`, `seb_consumed_tokens` | Columns only: `exam_sessions.submission_receipt`, `answer_digest` |
| Lockdown & Audit | 9 | None | All 9: `lockdown_emergency_authorizations`, `lockdown_distributed_rate_limits`, `lockdown_institutional_policies`, `lockdown_session_policy_bindings`, `lockdown_audit_log`, `lockdown_audit_checkpoints`, `lockdown_revoked_tokens`, `lockdown_replay_cache`, `lockdown_revoked_sessions` |
| Teams & Attendance | 6 | `attendance_sessions`, `attendance_records`, `classroom_team_settings`, `project_teams`, `project_team_members`, `project_activity_records` (`0015`) | None |
| User Private Data | 1 | `user_private_data` (`0014`) | None |
| Projects & GitHub | 6 | `projects`, `project_files`, `github_connections`, `project_github_links`, `project_file_versions` | `sql_query_history` |
| Arena & Benchmark | 5 | `arena_workspaces`, `arena_submissions`, `benchmark_workspaces`, `benchmark_runs` | `benchmark_collab_rooms` |
| CortexLearn | 3 | None | All 3: `learning_courses`, `learning_lessons`, `learning_progress` |
| Rate Limiter | 1 | None | `rate_limits` |
| **Platform Total** | **60** | **42 in `migrations/`** | **18 runtime-only tables** |

*(Plus 3 SQL sandbox fixture tables created per project in `src/lib/sql/database-engine.ts`: `students`, `courses`, `enrollments`.)*

### 12.2 Core Entity-Relationship Diagram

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

### 12.3 Migration Integrity & Fragmented Local Storage

- **16 migration files (`0001`–`0015`)**:
  - `0003_fix_classrooms.sql` is an exact 11,756-byte duplicate of `0001_initial_schema.sql`.
  - **Duplicate sequence number `0012_`**: both `0012_email_verification_otps.sql` and `0012_project_file_versions.sql` share prefix `0012_`.
  - `0002_github_integration.sql` uses `DATETIME` whereas runtime `createTables()` uses `INTEGER NOT NULL`.
  - `scripts/preflight-deployment-check.mjs:27-37` only checks migrations `0001`–`0009`, omitting `0010`–`0015`.
  - `ClassroomDatabase.init()` returns early on D1 (`src/lib/classroom/db/index.ts:189-192`), skipping all 18 runtime-only tables and runtime-only `ALTER TABLE` columns.
- **Local dev SQLite fragmentation**: `data/cortex_classroom.db` (+ 4.1 MB WAL), `.cortex/data/arena.db`, `.cortex/data/learning.db`, `.cortex-data/benchmark-collab.db`, and **573 files** under `data/practice/sql_*.db`.
- **Backup & Disaster Recovery**: No automated backup cron, no D1 Time Travel configuration, and no documented RPO/RTO SLA. Only manual scripts (`scripts/cortex-d1-backup.ts`, `scripts/cortex-db-backup.ts`) exist.

---

## 13. API Architecture

Total surface: **146 Next.js App Router `route.ts` handlers** under `src/app/api/**` (down from 152 after removing the 6 `/api/v1/ai/*` cloud Gemini routes on 2027-01-01).

| API Namespace | Auth Pattern | CSRF (`verifySameOriginRequest`) | Rate Limiting | Notable Risks |
| :--- | :--- | :--- | :--- | :--- |
| `/api/v1/auth/**` (14 routes) | Public / session cookie / OAuth `state` | Partial (missing on `logout`) | D1 on `check-username`; raw `x-forwarded-for` on OAuth; **none** on OTP/`register`/`forgot`/`reset` | Unverified GitHub email linking, no session revocation on reset, OTP race |
| `/api/v1/classrooms/**` (core CRUD/join/teams/msgs/files) | `ClassroomAuth.verifyAccess` / `verifyClassroomMembership` | Present on core; **missing on 5 team mutation routes** | Submit only (1/5s); **none** on join | `GET /submissions` & WS broadcast leaks; `messages/route.ts` DO auth omission; `teams/studio` email leak |
| `/api/v1/classrooms/[id]/exams/**` & `/question-bank/**` (30 routes) | `ClassroomAuth` | **Missing** on `start`, `questions/**`, `sections/**`, `responses`, `submit`, `heartbeat`, `integrity-event`, all `question-bank/**` | **None** | `duplicate` IDOR, `branchingRules` leak, `extend-time` 403, pre-exam question read |
| `/api/v1/classroom/**` (legacy, 3 routes) | **None** | **None** | **None** | Teacher impersonation via `existingId`, code/roster leaks, unauth WS/SSE |
| `/api/v1/lockdown/**` (10 routes) | Broken/missing on `retention`, `policy`, `telemetry`, `emergency-exit` | Partial | TOCTOU-raced D1 rate limit | Session auto-provision, SEB raw-header bypass, cross-room `pilot` |
| `/api/v1/projects/**` & `/files` (12 routes) | `ClassroomAuth.authenticateRequest` + owner check | **None** | `github/sync` only (spoofable IP) | ZIP import traversal/wipe, plaintext GitHub token, GitHub URL path injection |
| `/api/v1/sql/**` (3 routes) | Auth + project ownership | **None** | **None** | Child inherits `process.env`; stateless fallback on Workers |
| `/api/v1/execute`, `/terminal`, `/visualize` | Guest allowed (`bodyFiles`); **`/terminal` zero auth** | **None** | Isolate-local `Map` (bypassable cookie/IP); **none** on slot in `/terminal` | Wildcard CORS on `/execute` & `/visualize`; `sql-adapter` global race |
| `/api/v1/ai/**` (0 routes) | **Removed 2027-01-01** | N/A | N/A | All 6 cloud Gemini routes deleted; local Qwen3.5 only |
| `/api/v1/arena/**` (5 routes) | Guest on `/run`, auth on `/submit` | **None** | **None** | Leaderboard `MIN(time)` spoofing; guest RCE |
| `/api/v1/benchmark/**` (4 routes) | Auth on `/run`/`/workspace`; **none on `/collab/[roomId]`** | **None** | **None** | Unauth DO collab, impersonation, unbounded sockets |
| `/api/v1/notifications`, `/feedback`, `/admin/analytics` | Auth / admin | **None** | **None** | `POST /notifications` cross-user IDOR; feedback webhook injection |
| `/api/v1/health`, `/health/internal`, `/version`, `/languages`, `/api/video` | Monitoring secret (hardcoded fallback) / public | N/A | **None** | Fallback monitoring secret; `version` leaks internal posture |

---

## 14. Authentication and Authorization

- **Password hashing**: PBKDF2-SHA256 (`100,000` iterations, random salt) in `src/lib/classroom/auth.ts` with `constantTimeCompare()` (commit `7db7454`; note early return on length mismatch; OWASP 2023 recommends 600k iterations, constrained by Workers CPU limits).
- **Password strength**: `evaluatePasswordStrength()` (`src/lib/auth/password-strength.ts`) requires >=10 characters, uppercase, lowercase, and number or symbol (score 0–4, wired into register/reset APIs and UI meter).
- **Session lifecycle**: DB-backed `sessions` table; `cortex_session` cookie (`HttpOnly`, `SameSite=Lax`, 7-day TTL, `Secure` derived from `isSecureRequest` trusting `x-forwarded-proto`/`cf-visitor`). Also accepts `x-session-id` header and `?token=` query string (access-log/referer exposure). `login`/`register` return `sessionId` in JSON body and rotate token without deleting the prior session row. **Password reset does NOT invalidate existing sessions.**
- **OAuth**: Google (`email_verified === true` enforced) and GitHub (CSRF `state` cookie compared via `timingSafeEqual` on SHA-256; **bug**: falls back to unverified email on account linking, and `mode=link` skips `githubUserId` conflict check).
- **Email OTP & Teacher Onboarding**: 6-digit OTP via Resend/SMTP (`email_verification_otps`), 45s per-email cooldown, missing IP rate limit/Turnstile, non-atomic attempt increment, and hardcoded fallback `TEACHER_INVITE_CODES` (`[REDACTED]`).
- **Bot Protection**: Cloudflare Turnstile enforced on production non-localhost logins (bypassable if `Host` contains `localhost`/`127.0.0.1`), backed by hardcoded secret fallback (`turnstile.ts:14-16`, `[REDACTED]`).
- **Token Signing & Domain Separation**: `src/lib/classroom/security.ts:30-80` derives domain-separated HMAC-SHA256 subkeys (`live_session`, `team_preview`, `internal_rpc`) with `*_PREVIOUS` rotation support. Exceptions: `sfu-adapter.ts:125` reuses `'internal_rpc'`; `private-data.ts` retains deprecated no-op `encryptUserSecrets`/`decryptUserSecrets` helpers for schema compatibility (`encrypted_secrets = null`); `security-policy.ts:84` reuses `LOCKDOWN_POLICY_SECRET` for `getServerPepper`.
- **RBAC Consistency**: Strong inside v1 Classroom routes and `admin/analytics`, **inconsistent or broken** in legacy `/api/v1/classroom/**`, `lockdown/{retention,policy,telemetry,pilot}`, `question-bank/[id]/duplicate`, `POST /api/v1/notifications`, `benchmark/collab`, and `POST /api/v1/terminal`.

---

## 15. Security Assessment

### Consolidated Cross-Platform Risk Register (Deduplicated Top Risks)

| Priority | Domain | Summary Risk (All Secrets Redacted) | Source Reference |
| :--- | :--- | :--- | :--- |
| **P0** | Secrets & Config | Hardcoded secret/key fallbacks & committed staging/OTP/keyring literals across 7+ locations | `prepare-production-wrangler.mjs:40-53`, `turnstile.ts:14-16`, `db/index.ts:5919,6000,6031-6034`, `wrangler.jsonc:56`, `security.ts:45`, `health/internal/route.ts:29`, `ipc-bridge.ts:107`, `email-otp.ts:12-18`, `seb-security.ts:74-91`, `config/env.ts:50` |
| **P0** | Lockdown Auth | Unauthenticated / spoofed-RBAC admin routes (`retention`, `policy`, `telemetry`) | `api/v1/lockdown/{retention,policy,telemetry}/route.ts` |
| **P0** | Exam Integrity | Auto-provisioned `exam_sessions` in `lockdown/submit` & `sync-answers` bypass timers/attempts/ACL | `api/v1/lockdown/{submit,sync-answers}/route.ts` |
| **P0** | SEB Bypass | Plaintext BEK in `.seb` downloads + raw `x-seb-client-*` header/body acceptance | `seb-security.ts`, `seb-config/route.ts`, `assignments/[asgId]/submit/route.ts` |
| **P0** | Unauth APIs | Unauthenticated `/api/v1/terminal`, legacy `/api/v1/classroom/**` (`existingId` impersonation), and Benchmark DO collab (`BENCHMARK:*`) | `terminal/route.ts`, `api/v1/classroom/**`, `benchmark-do-handler.ts` |
| **P0** | IDOR & Leaks | Cross-user `POST /api/v1/notifications`; cross-teacher `question-bank/[id]/duplicate`; 241 hidden challenge tests in client JS/RSC; Question Bank UI misgrading | `notifications/route.ts:82-110`, `duplicate/route.ts`, `challenges/page.tsx`, `QuestionBankModal.tsx` |
| **P0** | Client Execution | Pyodide on main thread w/o Worker or SRI; Electron hardcoded exit backdoor | `wasm-runner.ts:2880-2900`, `ipc-bridge.ts:107-110` |
| **P1** | Storage / Durab. | Production R2 binding deleted (ephemeral memory uploads); 18 runtime-only tables skipped on D1 | `prepare-production-wrangler.mjs:66`, `classroom/db/index.ts:189-192` |
| **P1** | Data Leaks | SSE `/stream` unfiltered replay; `GET /submissions` hidden test leak; `POST/PATCH /assignments` WS broadcast leak; `ASSIGNMENT_SUBMITTED` peer code leak; `branchingRules` leak; `teams/studio` raw email leak | `stream/route.ts`, `submissions/route.ts`, `assignments/route.ts`, `AssignmentsModule.tsx`, `exam-sanitizer.ts`, `teams/studio/route.ts` |
| **P1** | Auth / Session | GitHub unverified-email account linking; `reset-password` skips session revocation; OTP race & email bombing; local Qwen3.5 `aiPolicy` enforcement (`verify-key` & `/ai/chat` removed 2027-01-01) | `github/callback/route.ts`, `reset-password/route.ts`, `send-verification-otp/route.ts`, `AIAssistantPanel.tsx` |
| **P1** | Injection / XSS | `WebPreviewPanel` same-origin `blob:` XSS; ZIP import traversal & wipe; missing CSRF across non-Classroom routes; missing WS `Origin` (CSWSH); `sql-adapter.ts` global race; `local-sandbox` `sitecustomize.py` bypass | `WebPreviewPanel.tsx:79-85`, `import/route.ts`, `worker.ts`, `sql-adapter.ts`, `local-sandbox.ts` |
| **P1** | Rate Limiting | Isolate-local Maps, spoofable `x-forwarded-for`/cookie buckets, D1 rate-limit TOCTOU, missing limits on exam/QB/arena/benchmark/join/feedback | `execution/rate-limiter.ts`, `db/index.ts:5553-5583`, `src/lib/rateLimit.ts` |
| **P2** | Hardening | No HSTS/COOP/COEP, broad `connect-src`, unminified bundles, `Math.random()` IDs/tokens, plaintext GitHub tokens & URL path injection, `version` disclosure, `JSON.stringify` `<` escape | `next.config.mjs`, `vite.config.ts`, `github/sync/route.ts`, `version/route.ts` |

---

## 16. Infrastructure and Deployment

### 16.1 Cloudflare Platform Bindings Matrix

| Binding / Setting | `wrangler.jsonc` (Prod) | `wrangler.jsonc` (`env.staging`) | `prepare-production-wrangler.mjs` Output |
| :--- | :--- | :--- | :--- |
| Worker Name | `cortex-code-platform` | `cortex-code-platform-staging` | `cortex-code-platform` |
| Compat Date / Flags | `2026-09-05`, `nodejs_compat` | Inherited | Inherited |
| `ASSETS` | `dist/client` (`not_found_handling: "none"`) | Inherited | Prunes `ort-wasm-*.wasm` > 25 MiB |
| `DB` (D1) | `cortex-db` | `cortex-staging-db` | Forced to `cortex-db` |
| `CLASSROOM_ROOM_DO` | `ClassroomRoomDO` (`new_sqlite_classes` v1; uses KV API) | Same | Inherited |
| `ASSETS_BUCKET` (R2) | **MISSING** | `cortex-staging-assets` | **Deleted** (`delete config.r2_buckets`) |
| `CORTEX_QUEUE` | **MISSING** | **MISSING** | **MISSING** |
| `CF_VERSION_METADATA` | Bound | Bound | Inherited |
| Plaintext `vars` | `APP_ENV`, `NEXT_PUBLIC_APP_URL` | Adds plaintext `CORTEX_SESSION_SECRET` (`[REDACTED]`) | Injects 7 fallback literals (`[REDACTED]`); strips Google OAuth |

### 16.2 Security Headers & CSP (`next.config.mjs:29-73`)

- **Present**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, deprecated `X-XSS-Protection`, and CSP.
- **Weaknesses**: `'unsafe-eval'`, `'unsafe-inline'`, `connect-src ... https: wss: ws:` (unrestricted outbound destinations), `form-action 'self' https://accounts.google.com` (omits `https://github.com`).
- **Missing**: **`Strict-Transport-Security` (HSTS)**, **`Cross-Origin-Opener-Policy` (COOP)**, **`Cross-Origin-Embedder-Policy` (COEP)** (leaving `crossOriginIsolated = false` and forcing single-threaded WASM AI).
- **Caveat**: Verify live Cloudflare Worker responses preserve `next.config.mjs` headers under Vinext (`src/worker.ts` only injects `X-Robots-Tag` and SEO `Cache-Control`).

### 16.3 Environments, CI/CD & Observability

- **Env module split**: `src/lib/env.ts` (Worker-first) vs `src/config/env.ts` (`process.env`-first, legacy `JWT_SECRET` fallback `[REDACTED]`). `config/production.env.template` targets Windows SQLite lab deployments rather than Cloudflare Workers/D1.
- **`validateStartupSecrets()`** (`src/worker.ts:27-62`): Skips staging; checks only 3 secrets (`LOCKDOWN_POLICY_SECRET`, `LTI_HMAC_SECRET`, `LOCKDOWN_SERVER_PEPPER`), omitting `CORTEX_SESSION_SECRET`, `SEB_LAUNCH_TOKEN_SECRET`, `TURNSTILE_SECRET_KEY`, `CORTEX_MONITORING_SECRET`, and OAuth credentials.
- **CI/CD**: Single workflow `.github/workflows/classroom-ci.yml` runs `npx tsc --noEmit`, `npm run test:classroom`, and `npm run build` — **omits** `npm test` (10 E2E tiers), `npm run build:vinext`, secret scanning, migration checks, and browser CDP tests. Team governance (`AGENTS.md`) requires GitHub auto-sync on `main` (avoid manual `deploy:vinext` unless emergency hotfix) and zero-emoji commits.
- **Observability**: Structured JSON `CortexLogger` (`src/lib/classroom/logger.ts`) with recursive secret redaction + `apiHandler` error wrapper. **Zero** Sentry, OpenTelemetry, Cloudflare Analytics Engine, Logpush, or alerting configured.

---

## 17. Performance and Scalability

- **D1 Single-Writer Bottleneck**: All 60 tables (including high-churn `rate_limits`, `exam_integrity_events`, `exam_question_responses`, `classroom_events`, `lockdown_audit_log`) share one D1 database. High concurrent exam cohorts will contend on writes; D1 lacks `BEGIN IMMEDIATE` serialization across isolates.
- **Unminified Monolith Bundles**: `vite.config.ts:47` disables minification (`minify: false`). `dist/client` totals **42.35 MB across 211 files**; server SSR artifacts include `ort-wasm-*.wasm` (**25.62 MB**), `LiveClassroomClient` (**1.56 MB**), `page-*.js` (**1.33 MB**), `chat.worker` (**1.13 MB**), `inline.worker` (**1.12 MB**), and `challenges-data` (**0.77 MB duplicated**). Source monoliths exceed 2,300–6,450 lines (`classroom/db/index.ts`, `classroom/page.tsx`, `ide/page.tsx`, `ClassroomContext.tsx`, `wasm-runner.ts`, `durable-object.ts`, `institutional-integration.ts`).
- **WebRTC Mesh Scaling**: Default P2P mesh (`meshMaxPeers = 6`, configurable 2–20) scales O(N^2) in client uplink/CPU and fails behind symmetric campus NAT without configured TURN/SFU (`sfu-adapter.ts` is currently a local stub).
- **Single Points of Failure (SPOFs)**: Single D1 DB (no automated backup cron/Time Travel runbook); missing prod R2 binding; unbound `CORTEX_QUEUE`; jsDelivr CDN (breaks Monaco, Pyodide, ONNX WASM); public Judge0 CE/Piston/Wandbox rate limits; email provider failure closing registration/reset; single-threaded WASM AI.
- **Cost Profile**: Cloudflare Workers Paid ($5/mo) recommended for Durable Object Hibernation, CPU limits, and D1 write volume. Client-side WebGPU/WASM Qwen3.5, Pyodide, `MediaRecorder`, `fflate`, and P2P WebRTC offload significant compute and bandwidth cost to student devices.

---

## 18. Testing and Verification

| Runner / Suite | Command / Path | Scope | Executed in CI (`classroom-ci.yml`) |
| :--- | :--- | :--- | :--- |
| TypeScript check | `npm run lint` (`tsc --noEmit`) | Typecheck (4 GB heap; `strict: false`) | Yes |
| 10-Tier E2E Suite | `npm test` (`tests/run-e2e.ts`) | Tiers 1–5 + Local AI, Qwen3.5, Visualizer sync, Benchmark, SEO (`TC4.1`/`TC4.2` zero-emoji) | **No** |
| Classroom Suites (9) | `npm run test:classroom` (`scripts/run-classroom-tests.mjs`) | Perf/mic, Wave 2 hardening, mesh, DO hibernation, adversarial signaling/stress, teacher preservation, smoke, security audit | Yes |
| Next.js Build | `npm run build` | Standard Next.js build | Yes |
| Vinext Worker Build | `npm run build:vinext` | Cloudflare Workers artifact build | **No** |
| Standalone Verification | `scripts/verify-*.{ts,mjs,cjs}` (16), `scripts/audit-*.ts` (8), `scripts/test-*.{ts,cjs}` (30+ exam/phase/security scripts) | CDP browser evidence, load, D1 recovery, Phase 3/4 exam scripts | **No** |

*(Post-Gemini-removal verification on 2027-01-01: `npm run lint` exited 0 and `npm test` passed 61/61 tests / 3,691/3,691 assertions.)*

**Major Test Blind Spots**: Zero route-level negative security tests for `lockdown/{retention,policy,telemetry,submit,pilot}`, `notifications` IDOR, `question-bank/[id]/duplicate` IDOR, `benchmark-do-handler`, `/api/v1/terminal` auth, `WebPreviewPanel` `blob:` XSS, ZIP import traversal, GitHub path injection, `/stream` DM replay leak, `GET /submissions` hidden test leak, `extend-time` 403, `QuestionBankModal` grader mismatch, or `cloud-runner.ts` provider fallbacks. `scripts/test-execution-security.ts` has stale assertions (e.g., 25 reqs vs 45/min limiter), and `tests/teacher-account-preservation.test.ts:105-120` relies on the vulnerable unauthenticated `existingId` join path.

---

## 19. Technical Limitations

1. **No server-side auto-submit**: Abandoned exam sessions remain `in_progress` in D1 until lazy read or manual termination.
2. **No real programming exam auto-grader**: `trustedExecution` is never wired into `exam-grader.ts`.
3. **No real IDE debugger or LSP**: `DebuggerPanel` is trace playback / static regex stepping; IntelliSense covers built-in CDN workers + 8-lang static snippets.
4. **No real server terminal/PTY**: Terminal is client-side PowerShell simulation + stateless `/api/v1/terminal` command runner.
5. **No real SFU video relay**: Large classrooms (>6 peers) degrade under P2P mesh without external SFU implementation.
6. **Browser exam ceiling**: Standard browsers cannot reliably prevent DevTools, extensions, OS switching, screen capture, VMs, or external AI/devices.
7. **Unverified live Cloudflare state**: Encrypted Cloudflare Worker secrets, dashboard R2 buckets, live Judge0 keys, and live HTTP response headers cannot be verified from the local repository alone.
8. **Code-size & build hygiene**: `minify: false`, `strict: false`, `reactStrictMode: false`, `eslint.ignoreDuringBuilds: true`, and 6 source files exceeding 2,300 lines increase regression risk and cold-start footprint.

---

## 20. Recommended Improvements

### Phase 0 — Immediate Security Containment (P0, Before Any Institutional Pilot)
1. **Purge hardcoded secrets/fallbacks & rotate keys**: Remove fallback literals from `prepare-production-wrangler.mjs`, `turnstile.ts`, `db/index.ts`, `health/{route,internal}`, `wrangler.jsonc`, `security.ts`, `seb-security.ts`, `email-otp.ts`, `config/env.ts`, and `ipc-bridge.ts`. Extend `validateStartupSecrets()` to require all production secrets (including `CORTEX_SESSION_SECRET`, `SEB_LAUNCH_TOKEN_SECRET`, `TURNSTILE_SECRET_KEY`, `CORTEX_MONITORING_SECRET`) and fail closed.
2. **Lock down admin, exam & lockdown endpoints**: Add `ClassroomAuth` + server-derived RBAC to `lockdown/{retention,policy,telemetry,emergency-exit}` and scope `pilot`; remove auto-provisioning from `lockdown/{submit,sync-answers}`; disable or authenticate legacy `/api/v1/classroom/**` and PeerJS `collab-sync.ts`; add auth/CSRF to `/api/v1/terminal` and `benchmark-do-handler.ts`; gate `POST /api/v1/notifications` to teacher/admin + classroom membership; add ownership check to `question-bank/[id]/duplicate`.
3. **Close active data leaks**: Strip `isHidden: true` test cases from `/challenges` client bundle and RSC props; remove raw `x-seb-client-*` header acceptance and encrypt/restrict `.seb` BEK; filter `stream/route.ts` replay and `node-ws-server.ts` `teacher` DMs; redact hidden tests in `GET /submissions`, WS assignment broadcasts, and `ASSIGNMENT_SUBMITTED`; strip `branchingRules` in `exam-sanitizer.ts`; fix `messages/route.ts` DO auth header + student `announcement` restriction; fix `QuestionBankModal` JSON key mismatch.
4. **Fix client execution & XSS**: Move Pyodide into a dedicated Web Worker with pinned SRI; replace `WebPreviewPanel` new-tab `blob:` URL with a sandboxed preview endpoint/frame; harden `import/route.ts` with `validateAndSanitizePath`, decompression caps, and non-destructive merge.

### Phase 1 — Short-Term Stability & Hardening (P1, 2–4 Weeks)
1. **Fix production persistence & schema drift**: Provision production R2 (`ASSETS_BUCKET`) and remove `delete config.r2_buckets;`; create clean sequential migrations (`0016+`) for all 18 runtime-only tables and missing columns; resolve `0012_` collision and `0003` duplication; consolidate `sql_query_history` migration; update `preflight-deployment-check.mjs`.
2. **Harden auth, AI & execution**: Revoke sessions on password reset; enforce verified emails in GitHub OAuth; add IP rate limit + Turnstile + atomic OTP updates; enforce `aiPolicy` to disable local Qwen3.5 toggle/load cleanly when restricted (cloud Gemini & `verify-key` already removed 2027-01-01); move rate limiters, revocation, replay, sequence, and pilot registries to D1/DO with atomic SQL; add `verifySameOriginRequest` CSRF checks across all mutating APIs and `Origin` checks on all WS upgrades; remove `sql-adapter.ts` module globals; fix Arena leaderboard SQL and `extend-time` DB policy binding.
3. **Fix broken workflows & CI**: Fix `ide/page.tsx` `PUT` -> `PATCH` and wire local Qwen3.5 for IDE Convert (or remove broken convert claims); align `CORTEX_QUEUE` (bind or remove dead queue code) and pass `stdin`; unify `CortexLearn` DB vs JSON course catalog; fix `cloud-runner.ts` `PISTON_URL` reading + timeouts; add `tests/run-e2e.ts`, `build:vinext`, migration drift check, and secret scanning to `.github/workflows/classroom-ci.yml`.

### Phase 2 — Enterprise Architecture & Native Lockdown (P2, 1–3 Months)
1. **Replace Windows IE `WebBrowser` with WebView2**: Add navigation allowlist, hard VM/multi-display blocking, cancel unauthorized close, real `sessionId`, `RandomNumberGenerator`, `LLKHF_INJECTED`, and institutional code signing. Keep Electron/macOS unpublished until hardened.
2. **Observability, DR & Headers**: Add HSTS, tighten CSP (`connect-src`, `form-action`), evaluate COOP/COEP for multi-threaded WASM AI (testing OAuth/Turnstile compatibility); integrate error tracking (Sentry/Logpush/Analytics Engine) and automated D1 backup cron with tested restore drills and defined RPO/RTO.
3. **Enable Server-Side Exam Completeness**: Cron/DO alarm auto-submit for expired sessions, wire `trustedExecution` for programming exam auto-grading, add SQL question type, upper-bound manual grading caps, section `timeLimitMinutes`, and `ctx.waitUntil` for async submission grading.
4. **Reconcile Documentation**: Remove unverified marketing/assurance claims (`"military-grade"`, `"Zero"` risk, WebView2 on WinForms) and keep `docs/lockdown/**` strictly aligned with code reality.

### Phase 3 — Scale & Codebase Maintainability (P3, 3–6 Months)
1. **Modularize monoliths & enable strictness**: Decompose `classroom/db/index.ts`, `classroom/page.tsx`, `ide/page.tsx`, `ClassroomContext.tsx`, and `durable-object.ts`; enable `minify: true`, `strict: true`, and `reactStrictMode: true`.
2. **Dedicated Execution & SFU Plane**: Self-host isolated Judge0/Firecracker/gVisor workers to eliminate public API data exposure and rate limits; implement real Cloudflare Calls or LiveKit SFU with coturn TURN for >6-peer classrooms.
3. **Self-hosted Assets & Optional Multi-DB Sharding**: Evaluate sharding high-write telemetry/rate-limits/exam logs into dedicated D1/Durable Object SQLite shards and self-hosting pinned Monaco/Pyodide/ONNX mirrors for air-gapped campus networks.

---

## 21. Future Architecture Roadmap

```mermaid
flowchart LR
    P0["Phase 0 (Weeks 1-2): P0 Containment - Secrets, Auth/IDOR, SEB, R2, Hidden Tests"] --> P1["Phase 1 (Weeks 3-6): P1 Hardening - Migrations, D1 Registries, CSRF/WS Origin, CI Gates"]
    P1 --> P2["Phase 2 (Months 2-3): P2 Enterprise - WebView2 Signed Kiosk, Auto-Submit, Observability, DR"]
    P2 --> P3["Phase 3 (Months 4-6): P3 Scale - Self-Hosted Sandbox/SFU, Sharded D1, Monolith Split"]
```

---

## 22. Overall Technical Assessment

Cortex Universal Code Platform is a **remarkably ambitious, well-conceived unified CS education platform** that successfully proves an edge-first, low-cost institutional delivery model on Cloudflare Workers, D1, Durable Objects, and client-side WebGPU/WASM AI. Its architecture reflects real engineering effort in live collaboration, exam workflow richness, upload magic-byte checks, cryptographic domain separation, and offline-resilient UX.

From an **enterprise software engineering and college governance perspective**, however, the repository currently exhibits classic **rapid-iteration maturity debt**: strong flagship implementations coexist alongside unauthenticated legacy routes, missing authorization checks on newer admin endpoints, hardcoded fallback secrets, unprovisioned production R2/Queue bindings, runtime-only schema drift, and documentation/UI claims that outpace actual native kiosk code.

**Recommendation to Institutional Stakeholders**:
1. **Approve Cortex for continued investment and staged campus piloting** (starting with IDE self-study, CortexLearn courses, and non-graded Live Class sessions after **Phase 0 P0 containment**).
2. **Defer graded assignments and high-stakes examinations** until **Phase 0 + Phase 1** are completed, route-level adversarial security tests pass in CI, and **documentation claims are reconciled** with verified source code.
3. **Mandate physical proctoring plus either official Safe Exam Browser (properly configured with URL-bound hashes and encrypted `.seb` files) or a rebuilt, code-signed WebView2 kiosk** before conducting any high-stakes university assessment.

---

## 23. Evidence and Source Code References

### Module Audit Working Papers (`docs/sas-audit/`)
- [module-01-classroom.md](docs/sas-audit/module-01-classroom.md) — Module 1: Classroom Ecosystem
- [module-02-ide.md](docs/sas-audit/module-02-ide.md) — Module 2: IDE Ecosystem
- [module-03-execution.md](docs/sas-audit/module-03-execution.md) — Module 3: Code Execution Infrastructure
- [module-04-ai.md](docs/sas-audit/module-04-ai.md) — Module 4: AI Ecosystem
- [module-05-exams.md](docs/sas-audit/module-05-exams.md) — Module 5: Examination and Assessment Ecosystem
- [module-06-lockdown.md](docs/sas-audit/module-06-lockdown.md) — Module 6: Secure Examination Environment & Anti-Cheating
- [module-07-remaining.md](docs/sas-audit/module-07-remaining.md) — Module 7: Remaining Platform Modules
- [module-08-system.md](docs/sas-audit/module-08-system.md) — Module 8: Complete System Architecture

### Key Primary Source Files Directly Verified
- Edge entry & routing: `src/worker.ts`, `src/middleware.ts`, `wrangler.jsonc`, `next.config.mjs`, `vite.config.ts`, `.github/workflows/classroom-ci.yml`
- Build/deploy scripts: `scripts/prepare-production-wrangler.mjs`, `scripts/prepare-staging-wrangler.mjs`, `scripts/preflight-deployment-check.mjs`, `scripts/cortex-d1-backup.ts`
- Classroom & WS/DO: `src/lib/classroom/durable-object.ts`, `src/lib/classroom/node-ws-server.ts`, `src/lib/classroom/auth.ts`, `src/lib/classroom/security.ts`, `src/app/api/v1/classrooms/[id]/ws/route.ts`, `stream/route.ts`, `messages/route.ts`, `src/app/api/v1/classroom/**`, `src/lib/classroom/collab-sync.ts`, `src/lib/classroom/storage.ts`, `docs/classroom-architecture-audit.md`
- IDE & SQL: `src/app/ide/page.tsx`, `src/components/layout/CortexIdeShell.tsx`, `src/components/editor/MonacoCodeEditor.tsx`, `src/components/panels/WebPreviewPanel.tsx`, `src/app/api/v1/terminal/route.ts`, `src/app/api/v1/projects/[id]/import/route.ts`, `src/app/api/v1/projects/[id]/github/sync/route.ts`, `src/lib/sql/database-engine.ts`
- Execution: `src/app/api/v1/execute/route.ts`, `src/lib/execution/wasm-runner.ts`, `src/lib/execution/local-sandbox.ts`, `src/lib/execution/docker-sandbox.ts`, `src/lib/execution/cloud-runner.ts`, `src/lib/execution/path-sanitizer.ts`, `src/lib/execution/rate-limiter.ts`
- AI (Local Only): `src/lib/ai/assistant.ts`, `src/lib/ai/model-registry.ts`, `src/lib/ai/model-coordinator.ts`, `src/lib/ai/workers/hardware.ts`, `src/lib/ai/workers/resumable-hf-fetch.ts` (all 6 `/api/v1/ai/*` routes removed 2027-01-01)
- Exams & Question Bank: `src/app/api/v1/question-bank/[id]/duplicate/route.ts`, `src/lib/classroom/exam-sanitizer.ts`, `src/lib/classroom/exam-grader.ts`, `src/app/api/v1/classrooms/[id]/exams/[examId]/dashboard/candidates/[userId]/extend-time/route.ts`, `src/components/classroom/exams/QuestionBankModal.tsx`
- Lockdown & Native Apps: `src/app/api/v1/lockdown/retention/route.ts`, `policy/route.ts`, `telemetry/route.ts`, `submit/route.ts`, `sync-answers/route.ts`, `pilot/route.ts`, `emergency-exit/route.ts`, `src/lib/classroom/seb-security.ts`, `src/lib/lockdown/security-policy.ts`, `apps/cortex-lockdown-windows/src/UI/MainWindow.cs`, `apps/cortex-lockdown-desktop/src/main/ipc-bridge.ts`, `apps/cortex-lockdown-macos/Sources/CortexLockdown/AppDelegate.swift`
- Remaining Modules: `src/app/api/v1/notifications/route.ts`, `src/lib/benchmark/benchmark-do-handler.ts`, `src/app/api/v1/auth/github/callback/route.ts`, `src/app/api/v1/health/internal/route.ts`, `src/lib/auth/turnstile.ts`, `src/lib/auth/email-otp.ts`, `src/lib/cache/redis.ts`, `src/lib/visualization/adapters/sql-adapter.ts`, `src/app/challenges/page.tsx`
- Migrations: `migrations/0001_initial_schema.sql` through `migrations/0015_classroom_teams_and_attendance.sql` (including duplicate `0003` and colliding `0012_` prefix)
