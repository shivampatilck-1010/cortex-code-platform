<div align="center">

  <img src="public/brand/cortex-logo-transparent.png" alt="Cortex Platform Emblem" width="180" />

  # CORTEX UNIVERSAL CODE PLATFORM
  ### High-Integrity Cloud Development Ecosystem, Browser-Local AI Workspace, Collaborative Virtual Labs & Zero-Trust Examination Suite
  *Code Beyond Limits &bull; Compile &bull; Visualize &bull; Collaborate &bull; Deploy*

</div>

---

## 1. PLATFORM OVERVIEW

The **Cortex Universal Code Platform** is a full-stack cloud development, computer science education, and tamper-resistant assessment platform built with **Next.js 15 / React 19**, **Vinext + Cloudflare Workers**, **Cloudflare D1 & Durable Objects**, **Browser-Local WebGPU/WASM AI (Qwen3.5)**, and a **native Win32 Lockdown Kiosk**.

```text
+-------------------------------------------------------------------------------------------------------+
|                                    CORTEX INTEGRATED SUBSYSTEMS                                       |
+-------------------------------------------------------------------------------------------------------+
|  1. Universal Cloud IDE (/ide)     | Monaco editor, 16 language runtimes, step debugger, Bash terminal|
|  2. Browser-Local AI Assistant     | Qwen3.5-0.8B inline FIM & Qwen3.5-2B chat via WebGPU / WASM      |
|  3. Cortex Practice Hub            | 299 problems (Programming, DSA, SQL) with 3-panel workspace       |
|  4. Code Visualization Engine      | Active-file synced execution traces (Python, C++, SQL, JS/TS)    |
|  5. Benchmark & Compare Arena      | Split benchmark workspace + 4-user collab rooms & /compare       |
|  6. Interactive Learning Tracks    | Structured courses (/learn) with compiler-verified checkpoints   |
|  7. Collaborative Classrooms       | Yjs multi-cursor sync, WebRTC AV stage, whiteboard, auto-grader  |
|  8. Cortex Lockdown Browser        | Native Win32/WebView2 kiosk, anti-cheat hooks, 10s auto-save     |
+-------------------------------------------------------------------------------------------------------+
```

---

## 2. PRODUCT SUITES & APPLICATION ROUTES

The platform exposes standalone product surfaces anchored by the root showcase (`/`):

| Route | Product / Surface | Purpose |
| :--- | :--- | :--- |
| `/` | **Root Showcase** | Dual-theme scrollytelling landing experience and platform entry point |
| `/ide` | **Cortex IDE** | Unified workspace hosting the Code Editor, Practice Hub, Benchmark Split Workspace, Code Visualizer, and Local AI Assistant |
| `/classroom` & `/room/[roomId]` | **Cortex Classroom** | Virtual classrooms, live multi-cursor collaboration rooms, WebRTC AV stage, assignments, exams, grades, and team studio |
| `/lockdown`, `/lockdown/download`, `/lockdown/workspace` | **Cortex Browser** | Candidate onboarding, Windows kiosk distribution, and secure examination workspace |
| `/challenges` & `/challenges/[id]` | **Competitive Arena** | Algorithmic challenge hub and test-case runner |
| `/compare` | **Dual Compiler Arena** | Side-by-side language runtime benchmarking |
| `/learn` & `/learn/[courseId]` | **Learning Tracks** | Interactive multi-lesson programming curricula |
| `/[compiler]` | **Standalone Compilers** | 16 dedicated language compiler pages (e.g., `/python-online-compiler`, `/cpp-online-compiler`) |
| `/files`, `/dashboard`, `/admin` | **Workspace & Ops** | Cloud file management, user dashboard, and platform analytics |

---

## 3. END-TO-END SYSTEM ARCHITECTURE

```mermaid
flowchart TD
    subgraph ClientLayer["1. CLIENT & BROWSER RUNTIME"]
        IDEClient["Cortex IDE & Web Client (Next.js 15 / React 19 / Monaco)"]
        LocalAI["Browser-Local AI Workers (Qwen3.5-0.8B Inline & Qwen3.5-2B Chat - WebGPU/WASM)"]
        ClientSandbox["Zero-Cost Client WASM & Web Worker Sandboxes (JS/TS, Pyodide, SQLite)"]
        LockdownKiosk["Cortex Lockdown Windows Kiosk (C# .NET 4.8 / Win32 / WebView2)"]
    end

    subgraph SecurityBoundary["2. LOCKDOWN SECURITY SUBSYSTEM (CortexLockdown.exe)"]
        KioskHost["Borderless TopMost Full-Screen Window"]
        DisplayAffinity["Win32 SetWindowDisplayAffinity (WDA_EXCLUDEFROMCAPTURE)"]
        KeyboardHook["Low-Level Keyboard Hook (WH_KEYBOARD_LL)"]
        WatchdogDaemon["ProcessWatchdog Daemon (1,500ms Blacklist Poll)"]
        LocalIndexedDB["Client-Side Encrypted IndexedDB Buffer"]
    end

    subgraph EdgeRouting["3. CLOUDFLARE EDGE PLATFORM (Vinext + Workers)"]
        EdgeWorker["Cloudflare Workers Edge SSR & API Gateway (src/worker.ts)"]
        AuthBridge["Session Verifier & RBAC Guard"]
        DurableObjects["Cloudflare Durable Objects (ClassroomRoomDO - WebSocket & Yjs Sync)"]
        CloudExecution["Cloud Execution & Visualization Gateway (/api/v1/execute, /api/v1/visualize)"]
    end

    subgraph PersistenceLayer["4. PERSISTENCE & STORAGE"]
        D1SQL["Cloudflare D1 Relational SQL Database (Migrations 0001-0014)"]
        R2Buckets["Cloudflare R2 Object Storage (Bundles & Attachments)"]
    end

    IDEClient --> LocalAI
    IDEClient --> ClientSandbox
    LockdownKiosk --> KioskHost
    KioskHost --> DisplayAffinity
    KioskHost --> KeyboardHook
    KioskHost --> WatchdogDaemon
    KioskHost --> LocalIndexedDB

    IDEClient -->|HTTPS / WSS| EdgeWorker
    LockdownKiosk -->|cortex:// & HTTPS| EdgeWorker

    EdgeWorker --> AuthBridge
    AuthBridge --> DurableObjects
    AuthBridge --> D1SQL
    EdgeWorker --> R2Buckets
    EdgeWorker --> CloudExecution
```

---

## 4. CORE SUBSYSTEM DEEP-DIVES

### 4.1 Universal Cloud IDE & 16 Language Runtimes (`/ide`)
- **Monaco Editor Surface:** Full VS Code editing experience with IntelliSense, bracket pair colorization, multi-cursor editing, file tabs, and theme switching (dark and `cortex-light`).
- **Hybrid Execution Architecture:** Runs JavaScript/TypeScript, Python, and SQLite directly in client-side Web Workers / WASM where supported, and routes compiled/system languages (C++20, C17, Java 21, C#, Rust, Go, Swift, Kotlin, Dart, PHP, Ruby, R) through the unified execution gateway (`/api/v1/execute`, `/api/v1/run`) with stdin/stdout separation.
- **Visual Step-Debugger & Synchronized Terminal:** Variable watcher, call stack inspection, and an integrated terminal synchronized with the workspace file tree and file versioning.

| Category | Languages | Toolchains / Runtimes |
| :--- | :--- | :--- |
| **Compiled Systems** | C++20, C17 | GCC (`-O2 -Wall`) |
| **Enterprise Systems** | Java 21 LTS, C# | OpenJDK 21, .NET 8 SDK |
| **Modern Native** | Rust, Go | Rustc, Go Toolchain |
| **Web & Scripting** | TypeScript, JavaScript, Python, PHP, Ruby | Node.js / Browser Worker, CPython / Pyodide, PHP, Ruby |
| **Mobile & Data** | Swift, Kotlin, Dart, R, SQLite | Swift, Kotlin JVM, Dart VM, GNU R, SQLite |

### 4.2 Browser-Local AI Assistant (`src/lib/ai`)
- **100% Client-Side Inference:** Powered by `@huggingface/transformers` with automatic **WebGPU** detection and **WASM** fallback, requiring zero server GPU cost.
- **Dual-Model Architecture (`model-registry.ts` & `model-coordinator.ts`):**
  - **Inline Completion (`Qwen3.5-0.8B`):** Prefix/suffix Fill-In-the-Middle (FIM) completions with 400ms debounce, pause/resume toggle, and token stripping.
  - **Interactive Chat (`Qwen3.5-2B`):** Streaming assistant for Explain, Optimize, Refactor, and Quick Fix actions with `<think>` block suppression, instant `AbortController` cancellation, and 10-minute idle worker disposal.
- **Mutual Exclusion:** `ModelCoordinator` coordinates 0.8B and 2B worker lifecycles to prevent memory contention on browser devices.

### 4.3 Cortex Practice Hub (`src/components/practice`)
- **Multi-Track Problem Catalog:** 299 unique challenges across **3 tracks** (**Programming**: 84, **DSA**: 161, **SQL**: 54) and **59 topics**.
- **Search & Filtering:** Instant filtering across titles, problem statements, tracks, difficulties, topics, and company tags.
- **3-Panel Practice Workspace:** Integrated directly inside `/ide` (`PracticeWorkspace.tsx`) with resizable problem statement, Monaco editor, live test runner, and SQLite query verification.

### 4.4 Code & Memory Visualization Engine (`src/components/visualization`)
- **Active-File Sync:** Automatically resolves the active IDE file (`resolveTraceTarget`) and traces execution across **Python**, **C++**, **SQL**, and **JavaScript/TypeScript**.
- **Interactive Inspectors:** Visualizes stack frames, heap references, arrays, linked lists, trees, sorting passes, and SQL table mutations with timeline scrubbing (`TimelineControls.tsx`).

### 4.5 Benchmark Split Workspace & Collaborative Rooms (`src/components/benchmark`, `/compare`)
- **Split Benchmark View:** Compare implementations side-by-side inside `/ide` or on `/compare` with latency, memory, and speedup metrics.
- **Collaborative Benchmark Rooms:** Real-time room API (`/api/v1/benchmark/collab/[roomId]`) supporting up to 4 concurrent participants with HTTP 409 capacity enforcement.

### 4.6 Collaborative Classrooms & Project Teams (`/classroom`)
- **Live Collaboration (`ClassroomRoomDO`):** Yjs + Monaco multi-cursor code synchronization backed by Cloudflare Durable Objects, PeerJS WebRTC audio/video stage, interactive shared whiteboard with KaTeX/PNG export, and waiting room controls.
- **Coursework & Teams:** Assignment builder and auto-grader, reusable question bank, student project teams studio, and submission review workflows.

### 4.7 Cortex Lockdown Windows Client (`apps/cortex-lockdown-windows`)
- **Native Win32 Kiosk (`C# / .NET 4.8 + WebView2`):** TopMost borderless window locked to `Screen.PrimaryScreen.Bounds`.
- **Anti-Cheat Enforcement:**
  - `SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE)` blocks OBS, Discord, Teams, Zoom, Snagit, and Snipping Tool captures.
  - `WH_KEYBOARD_LL` low-level hook suppresses `WinKey`, `Alt+Tab`, `Alt+Esc`, `Ctrl+Esc`, `Ctrl+Shift+Esc`, `Alt+Space`, and `PrintScreen` (with proctor emergency exit `Ctrl+Alt+F10`).
  - `ProcessWatchdog` scans running processes every 1,500ms against a blacklist of screen recorders, remote desktop tools, secondary browsers, and debuggers.
  - Zero-elevation `cortex://` protocol registration under `HKCU`.
- **10-Second Auto-Save State Machine:** Encrypts candidate answers locally in IndexedDB (AES-GCM) and syncs deltas to Cloudflare D1 every 10 seconds with offline replay on reconnect.

---

## 5. RELATIONAL DATABASE ARCHITECTURE (CLOUDFLARE D1)

Database schemas are managed via sequential SQL migrations in `migrations/` (`0001_initial_schema.sql` through `0014_user_private_data.sql`):

- **Core & Auth:** `users`, sessions, GitHub/Google OAuth bindings, professional email & private user data (`0001`, `0002`, `0009`, `0014`).
- **Workspace & Versioning:** Cloud project files and file version history (`0012_project_file_versions.sql`).
- **Classrooms & Collaboration:** `classrooms`, `classroom_members`, `teams`, `team_members`, live session state (`0010_live_sessions_state_json.sql`), and announcement attachments (`0013`).
- **Examinations & Security:** `exams`, `exam_sections`, `exam_questions`, `exam_sessions`, `exam_question_responses`, `exam_integrity_events`, question bank (`0005`), and SEB assessment hardening (`0011`).

---

## 6. REPOSITORY STRUCTURE

```text
cortex-code-platform/
├── apps/
│   └── cortex-lockdown-windows/         # Native C# / .NET 4.8 Windows Lockdown Kiosk
│       ├── bin/                         # Compiled binaries and installer assets
│       ├── installer/                   # Setup scripts and manifests
│       └── src/                         # Security hooks, DisplayAffinity, ProcessWatchdog, UI
├── artifacts/                           # Verification evidence and archived build logs
├── assets/                              # Brand vectors and media assets
├── config/                              # Platform environment configurations
├── data/                                # Problem catalogs and reference datasets
├── docs/                                # Architecture audits and lockdown handover specs
├── migrations/                          # Cloudflare D1 SQL migrations (0001 - 0014)
├── public/                              # Static brand assets and downloadable packages
├── release/windows/                     # Signed Windows release packages
├── reports/                             # Technical engineering and audit reports
├── scripts/                             # Dev server, staging/production deploy, and maintenance scripts
├── src/
│   ├── app/                             # Next.js App Router pages and /api/v1/* endpoints
│   ├── components/                      # UI modules (benchmark, classroom, editor, lockdown, practice, visualization, etc.)
│   ├── hooks/                           # Layout, IDE state, and workspace hooks
│   ├── lib/                             # AI workers/coordinators, D1 client, execution sandboxes, auth, visualizers
│   ├── types/                           # Shared TypeScript interfaces
│   └── worker.ts                        # Cloudflare Workers + Durable Objects entrypoint
├── tests/                               # 9-tier E2E harness (run-e2e.ts) and subsystem test suites
├── AGENTS.md                            # Team Git synchronization, verification, and deployment rules
├── package.json                         # Dependencies and npm scripts
├── tsconfig.json                        # TypeScript configuration
├── vite.config.ts                       # Vinext / Vite Cloudflare Workers build config
└── wrangler.jsonc                       # Cloudflare Workers, D1, R2, and Durable Objects bindings
```

---

## 7. LOCAL DEVELOPMENT, TESTING & DEPLOYMENT

### Prerequisites
- **Node.js** (v20+ recommended; tested on v24.14.0) & **npm** (`10.9.2`)
- **.NET Framework 4.8 SDK / `csc.exe`** (only required when compiling the Windows Lockdown Client)

### Local Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Start local Next.js development server
npm run dev

# Optional: Start local Vinext / Cloudflare Workers dev server (port 3001)
npm run dev:vinext
```

### Verification & Quality Gates

```bash
# TypeScript typecheck
npm run lint

# Full 9-Tier E2E Test Harness (56 test cases, 2,556 assertions)
npm test

# Practice Hub & 299-challenge sandbox verification
node --max-old-space-size=4096 ./node_modules/tsx/dist/cli.mjs tests/practice-hub.test.ts

# Production Next.js build
npm run build

# Production Vinext + Wrangler bundle build
npm run build:vinext
```

### E2E Test Suite Tiers (`tests/run-e2e.ts`)
1. **Tier 1:** Feature Coverage (Lint, Build, `/ide`, `/classroom`, `/lockdown`, `/`, WASM Sandbox, Secrets & Error Boundaries)
2. **Tier 2:** Boundary and Corner Cases
3. **Tier 3:** Cross-Feature Combinations
4. **Tier 4:** Governance and Workload Simulation (Zero-Emoji Audit `TC4.1` / `TC4.2`, Bundle Sizing)
5. **Tier 5:** Adversarial Hardening (SQL Sandbox Security, Path Traversal, ReDoS Defense)
6. **Tier 6:** Local AI Assistant (Workers, Debounce, Stop, Store, UI Contracts)
7. **Tier 7:** Qwen3.5 Migration (Model Registry, FIM Prompting, WebGPU Probe, Concurrency)
8. **Tier 8:** Visualizer Active-File Sync (Cross-Language Tracing & AST Contracts)
9. **Tier 9:** Benchmark Split Workspace (Collab Rooms, Grid Layout, IDE Wiring)

### Team Git & Cloudflare Deployment Workflow
Per `AGENTS.md`:
- Always run `git fetch origin` and merge `origin/main` before committing or pushing.
- Run `npm run lint` and `npm test` after the final edit and confirm zero failures and zero emojis.
- Push verified commits to `origin/main` for Cloudflare Workers Git auto-sync deployment.

### Compiling the Windows Lockdown Client

```powershell
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe `
    /target:winexe `
    /out:bin\CortexLockdown.exe `
    /win32manifest:apps\cortex-lockdown-windows\src\app.manifest `
    /reference:System.Windows.Forms.dll `
    /reference:System.Drawing.dll `
    /reference:System.Management.dll `
    /recurse:apps\cortex-lockdown-windows\src\*.cs
```

---

## 8. LIVE STAGING & VERIFICATION CHECKSUMS

### Staging Endpoints
- **Primary Web Platform:** [`https://cortex-code-platform-staging.cortexbuild1.workers.dev`](https://cortex-code-platform-staging.cortexbuild1.workers.dev)
- **Lockdown Workspace Route:** [`https://cortex-code-platform-staging.cortexbuild1.workers.dev/lockdown/workspace`](https://cortex-code-platform-staging.cortexbuild1.workers.dev/lockdown/workspace)

### Demo Credentials
| Role | Email Address | Password | Course Assignment |
| :--- | :--- | :--- | :--- |
| **Faculty / Proctor** | `prof.sharma@cortex.internal` | `Password@Demo2026` | CSE276: Advanced Systems Programming |
| **Student Candidate** | `student1@cortex.internal` | `Password@Demo2026` | CSE276: Advanced Systems Programming |

### Release Package Checksums
| Artifact Name | Size | MD5 Checksum | SHA-256 Checksum |
| :--- | :--- | :--- | :--- |
| `CortexLockdown-Setup.exe` | 60,928 bytes | `7e2fc03f20c7950f7e607f2acb789a4a` | `726e4618990c614df6af947f72167244bd51c37f21396d0889a3f0cd62fcf0c6` |
| `CortexLockdown.exe` | 35,840 bytes | `df9f291b945f1e2c951b90df8f44516e` | `82518b2d6966e3fb358892a040f148e52aa5ecdf8cab92e0d93a2a22f3afc895` |
| `CORTEX_LOCKDOWN_BROWSER_REQUIREMENTS.md` | 18,922 bytes | `714020b650b22a18a4569b370ccc515e` | `a3eb3e05475ceda00eef4e5d4ee0b25e65439d5d573b0fd5fcfb6a73e57a0436` |
| `CortexLockdown-Requirements-Bundle.zip` | 9,145 bytes | `8ca7526d17bfa6933bb1b47124dd78ec` | `8a252bce56e30eb4aa07e60057199c26cf4db5a5198ec485542bbf61cfa7e268` |

---

## 9. COMPLIANCE & GOVERNANCE

1. **Zero-Emoji Governance:** Enforced across all source files, documentation, tests, and commit messages (`TC4.1` and `TC4.2`).
2. **Zero-Budget Architecture:** Built with open standards, browser-local WebGPU/WASM AI, native Win32 APIs, WebView2, and Cloudflare developer tiers.
3. **Data Protection:** Responses are transmitted over TLS and persisted in Cloudflare D1 with encrypted client-side IndexedDB buffering during assessment sessions.

---

## LICENSE

Copyright 2026 Cortex Universal Code Platform. All rights reserved.  
Distributed under the MIT License.
