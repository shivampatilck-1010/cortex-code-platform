# Module 2: IDE — Integrated Development Environment — Audit Findings (Read-Only)

Status: Completed (static read-only code, migration, config, and test inspection; zero application code modified; tests not executed).

## 1. Subsystem Implementation Status Matrix

| Capability | Primary Files | Status | Notes |
| :--- | :--- | :--- | :--- |
| Monaco Editor & Themes | `MonacoCodeEditor.tsx`, `useCortexTheme.ts` | Implemented but not fully verified | `@monaco-editor/react` v4.6.0 / `monaco-editor` v0.49.0 loaded from jsDelivr CDN (no `loader.config`); 5 custom themes (`cortex-dark`, `practice-dark`, `cs-dark`, `cortex-light`, `practice-light`); `Fira Code` not loaded (uses `JetBrains Mono`). No Monaco `DiffEditor` or CodeLens. |
| Syntax Highlighting (30 langs) | `src/config/languages.ts`, `language-detector.ts` | Partially implemented | 30 total (23 executable, 7 non-executable); `haskell` and `elixir` map to `plaintext` (no highlighting). Marketing copy drifts (`16+` / `20` / `25+` vs actual `30`). |
| IntelliSense / Snippets / LSP | `src/lib/editor/snippets.ts`, `MonacoCodeEditor.tsx` | Partially implemented | Built-in CDN workers (JS/TS/JSON/CSS/HTML) + static snippets for 8 langs (`cpp`, `c`, `python`, `javascript`, `typescript`, `java`, `rust`, `go`) + opt-in local Qwen3.5-0.8B ghost text; no LSP. |
| Code Formatting | `src/lib/editor/code-formatter.ts` | Implemented but not fully verified | Custom client-side scanner/formatter for JSON, brace langs, Python, SQL (not Prettier; falls back to Monaco `formatDocument`). |
| Projects & Files CRUD + D1 Sync | `src/lib/project/db/index.ts`, `api/v1/projects/**` | Broken or potentially insecure | Auth/ownership checks present, but zero CSRF checks; `ide/page.tsx:973-982` sends `PUT` (405 Method Not Allowed) on convert overwrite; `sql_query_history` absent from `migrations/`; `0012_` prefix collision; `0002_github_integration.sql` `DATETIME` vs `INTEGER` drift. |
| File Explorer, Upload/Export/Import | `FileExplorer.tsx`, `upload/`, `export/`, `import/` | Broken or potentially insecure | `import/route.ts:49-85` has no path traversal guard (`'/' + filename`), no zip-bomb cap, and unconditionally wipes all existing files before inserting. `ide/page.tsx:1554` checks `uploadResult.uploadedFiles`, while `upload/route.ts:183` returns `{ files }`. Server `/download` and `/export` routes are unwired in UI. |
| Multi-tab Editor & Split View | `CortexIdeShell.tsx`, `ide/page.tsx` | Partially implemented | Decoupled tabs work; lacks pin, dirty dots, drag reorder, reopen closed tab, and multi-file split pane (only code + visualizer split exists). |
| URL `?tab=` Routing | `GlobalSidebar.tsx`, `ide/page.tsx` | Implemented but not fully verified | Preserves `challenge`, `tab`, `benchRoom`, `course`, `lesson`, `snippet`, `lang`, `filename`; `PracticeSidebar.tsx` is unused. |
| Terminal (PowerShell + Fallback) | `TerminalPanel.tsx`, `powershell-engine.ts`, `api/v1/terminal/route.ts` | Broken or potentially insecure | Client PowerShell 7.4 simulation + Pyodide WASM/Web Worker + unauthenticated `POST /api/v1/terminal` server fallback (no CSRF, spoofable `x-forwarded-for`, unwhitelisted `gcc`/`g++` trailing flags). |
| Output / Stdin / Test Cases UI | `OutputPanel.tsx`, `TestCasesPanel.tsx` | Partially implemented | Split stdout/stderr + stdin UI works; `CortexIdeShell.tsx:396-403` omits `'tests'` from default `workbenchTabs`. |
| Web Preview | `WebPreviewPanel.tsx` | Broken or potentially insecure | Inline `<iframe sandbox="allow-scripts allow-modals">` is isolated, but `handleOpenInNewTab` (`lines 79-85`) opens a parent-origin `blob:` URL with `window.open(url, '_blank')` (same-origin XSS). `postMessage` listener omits `e.origin`/`e.source`; raw `</style>`/`</script>` interpolation. |
| Visual Debugger | `DebuggerPanel.tsx`, `useIdeDebugger.ts` | Partially implemented | Not a real DAP/GDB/PDB debugger; uses `/api/v1/visualize` trace playback or static regex line stepper (`extractVariablesUpToLine`); Watch only performs dict lookup. `F5`/`F10`/`Shift+F11` unbound; `F11` bound to fullscreen. |
| Error Diagnostics & Quick Fix | `diagnostics-parser.ts`, `InlineQuickFixWidget.tsx` | Implemented but not fully verified | Uses `deltaDecorations` instead of native `setModelMarkers` (Problems/F8 navigation misses server diagnostics); instant 0ms deterministic local regex quick fix (`Local Engine`; cloud Gemini Stage 2 & `verify-key` removed). |
| Autosave & Conflict Resolution | `ide/page.tsx`, `files/[fileId]/route.ts` | Partially implemented | 800ms debounce with `expectedUpdatedAt` returns `409 CONFLICT`, but `handleRun`/`handleRunAllTests`/`handleRunBenchmark`/`upsertWorkspaceFile`/rename omit `expectedUpdatedAt`, and `CortexIdeShell.tsx:194` discards `saveStatus: _saveStatus`. |
| GitHub Link & Sync | `api/v1/projects/[id]/github/**`, `auth/github/**` | Broken or potentially insecure | Plaintext `github_connections.access_token`; unvalidated `repo_owner`/`repo_name`/`default_branch` path injection into GitHub API URLs (`sync/route.ts:43,56,74`); zero frontend UI; `pull` skips path sanitization & version snapshots. |
| File Versioning | `files/[fileId]/versions`, `migrations/0012_project_file_versions.sql` | Partially implemented | Backend snapshots up to 20 versions before overwrite; zero frontend UI. |
| SQL Engine | `src/lib/sql/database-engine.ts`, `api/v1/sql/**` | Implemented but not fully verified | Node 22 `node:sqlite` child process (5s timeout) locally; stateless `executeInCloudRunner` fallback on Cloudflare Workers (`col_1, col_2...`, empty schema). Child inherits `{ ...process.env }` (only deletes `NODE_OPTIONS`). Missing CSRF on `/sql/execute`. |
| Real-time IDE Collaboration | `src/lib/collaboration/broker.ts`, `ide/page.tsx` | UI-only or placeholder | Local `BroadcastChannel('cortex-collab-default-project')` only (same browser, unscoped by project); inbound edits never applied. `yjs`/`y-monaco` only used in Classroom. |
| Share / Settings / Diff Modals | `ShareModal.tsx`, `SettingsModal.tsx`, `DiffModal.tsx` | UI-only or placeholder | `ShareModal` links owner-only URL (403 to others) + unsafe `sandbox="allow-scripts allow-same-origin"` embed; `SettingsModal` (895 lines) imported in `GlobalSidebar.tsx:16` but never rendered; `setIsDiffModalOpen(true)` never called. |
| IDE State, Responsive & Skeletons | `src/app/ide/page.tsx` (4,146 lines), `loading.tsx` | Partially implemented | Monolith duplicates `useIdeFiles` and `useIdeExecution`; desktop-only layout (`h-screen w-screen overflow-hidden`); skeletons (`IdeWorkspaceSkeleton`, `EditorSkeleton`, `OutputPanelSkeleton`) wired. |

## 2. Database Tables (Module 2 Scope)

- `projects`, `project_files` (`migrations/0001_initial_schema.sql:270-291`; virtual `parentId` computed from paths in `ProjectDatabase.listFilesForProject()`).
- `github_connections` (plaintext `access_token`), `project_github_links` (`migrations/0002_github_integration.sql` — `DATETIME` vs `INTEGER` drift against `src/lib/project/db/index.ts:127-146`).
- `project_file_versions` (`migrations/0012_project_file_versions.sql` — collides with `0012_email_verification_otps.sql`).
- `sql_query_history` (created only dynamically in `src/lib/project/db/index.ts:156-167`, missing from `migrations/`).

## 3. Verified Critical/High/Medium Security Findings (Module 2)

1. **[CRITICAL] Unauthenticated `/api/v1/terminal` (`src/app/api/v1/terminal/route.ts:45-468`)**: Verified lines 1-85 — zero `ClassroomAuth.authenticateRequest`, zero CSRF, spoofable `x-forwarded-for` rate limiter, unwhitelisted `gcc`/`g++` trailing flags passed to execution sandbox (`docker`/`local`/`cloud`).
2. **[HIGH] Same-origin XSS in `WebPreviewPanel` (`src/components/panels/WebPreviewPanel.tsx:79-85`)**: Verified directly — `new Blob([bundledDoc], { type: 'text/html' })` opened via `window.open(url, '_blank')` without `noopener,noreferrer` or sandboxing, executing untrusted HTML/JS in the parent app origin (can read `localStorage` drafts and make authenticated calls; `cortex_gemini_api_key` is now purged only as a legacy key).
3. **[HIGH] ZIP Import path traversal & destructive wipe (`src/app/api/v1/projects/[id]/import/route.ts:40-90`)**: Verified directly — sets `path = '/' + filename` with zero `..` / `validateAndSanitizePath` validation, no decompression-bomb cap (5 MB compressed check only), and deletes all existing project files before inserting.
4. **[HIGH] Missing CSRF (`verifySameOriginRequest`) on all Module 2 mutating APIs**: Absent across `/api/v1/projects/**`, `/api/v1/sql/**`, and `/api/v1/terminal` (`import`/`upload` accept `multipart/form-data`).
5. **[HIGH] Plaintext GitHub OAuth tokens**: `github_connections.access_token` stored unencrypted (`migrations/0002_github_integration.sql:6`, `src/lib/project/db/index.ts:329-335`); `mode=link` requests `repo` scope.
6. **[MEDIUM-HIGH] GitHub API URL path injection (`src/app/api/v1/projects/[id]/github/sync/route.ts:43,56,74`)**: Verified directly — unvalidated `repo_owner`, `repo_name`, `default_branch` interpolated directly into `https://api.github.com/repos/...`.
7. **[MEDIUM] Other verified/reported flaws**: `upload/route.ts` lacks `.env`/`.git`/drive-letter/zip-bomb checks; `Content-Disposition` quotes/CRLF not stripped in `download`/`export`; `ShareModal` emits `sandbox="allow-scripts allow-same-origin"`; SQL child process inherits full `process.env` (`database-engine.ts:1720`); `PATCH /api/v1/projects/[id]` echoes arbitrary body fields; `POST /api/v1/visualize` is unauthenticated with wildcard CORS; `handleConvertActiveFile` sends `PUT` instead of `PATCH` (`ide/page.tsx:973-982`, verified directly).

## 4. End-to-End IDE User Journey Trace

1. **Open `/ide`**: `ide/layout.tsx` + `loading.tsx` (`IdeWorkspaceSkeleton`) -> `CloudIDEPageInner` fetches `?projectId=` or `GET /api/v1/projects`. Authenticated users auto-create empty `Default Project` if none exist; guests remain in volatile memory (`projectId=null, files=[]`). `IdeGuidedTour` opens after 450ms if incomplete.
2. **Create/Open Project & File**: `FileExplorer` empty state triggers `POST /api/v1/projects/[id]/files` (signed-in) or local state append (guest); language auto-detected via 5-tier `language-detector.ts`.
3. **Write Code**: CDN-loaded Monaco editor mounts with custom theme, `JetBrains Mono`, built-in web workers, 8-lang snippets, and optional Qwen3.5 ghost text.
4. **Save Code**: 800ms per-file debounce sends `PATCH /api/v1/projects/[id]/files/[fileId]` with `expectedUpdatedAt` (409 on conflict, though `CortexIdeShell` hides `saveStatus`). Guests do not persist across refresh.
5. **Execute Code**: `handleRun` runs HTML/CSS in `WebPreviewPanel`, SQL via `POST /api/v1/sql/execute` (or stateless cloud fallback), or other executable langs via `@/lib/execution/engine` (Module 3), bypassing `useIdeExecution`.
6. **Receive Output & Errors**: `OutputPanel` displays status, exit code, time/memory, stdout/stderr, echoed stdin, and parsed diagnostics (capped at 64 KB / 200 lines) mapped to Monaco `deltaDecorations`.
7. **Handle Errors & Continue**: Clicking Quick Fix triggers instant 0ms deterministic local regex repair in `InlineQuickFixWidget` (`Local Engine`; Gemini Stage 2 removed), or dispatches into `AIAssistantPanel`. Stepping in `DebuggerPanel` replays `/api/v1/visualize` traces or static regex lines.

## 5. Test Coverage & Outstanding Questions

- Covered in `tests/run-e2e.ts` (Tiers 1–5, 8) plus standalone `tests/ide-ux-fixes.test.ts`, `tests/tab-closing-and-stdin.test.ts`, and `tests/advanced-functionality.test.ts`.
- Blind spots: `WebPreviewPanel` `blob:` XSS, auth/CSRF on `/api/v1/terminal` / `/projects` / `/sql`, ZIP import traversal/bomb, GitHub path injection/token encryption, `PUT` 405 convert bug, conflict-resolution UI, version rollback UI.
- Outstanding questions: Downstream sandbox isolation guarantees when `/api/v1/terminal` invokes `docker`/`local`/`cloud` runners (examined in Module 3); whether Cloudflare Workers builds honor `export const runtime = 'nodejs'` in `import/route.ts` or ignore it via Vinext (examined in Module 8).
