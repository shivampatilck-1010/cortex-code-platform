# Module 4: AI Ecosystem — Audit Findings (Updated Post-Gemini Removal, 2027-01-01)

Status: Updated after complete removal of cloud Google Gemini integration and all 6 `/api/v1/ai/*` routes (`analyze`, `autofix`, `chat`, `convert`, `suggest`, `verify-key`). Local in-browser Qwen3.5 (WebGPU/WASM) and deterministic local heuristics remain active. `npm run lint` and `npm test` (61/61 tests, 3,691/3,691 assertions) verified clean post-removal.

## 1. Subsystem Implementation Status Matrix

| Feature | Engine | Entrypoint / Files | Status |
| :--- | :--- | :--- | :--- |
| IDE & Practice Chat, Explain, Optimize, Refactor | Local LLM (`Qwen3.5-2B-ONNX`) | `AIAssistantPanel.tsx`, `model-coordinator.ts`, `local-chat-client.ts`, `chat.worker.ts` | Implemented but not fully verified |
| Practice Hub Question-Scoped Mentor | Local LLM (`Qwen3.5-2B-ONNX`) | `ide/page.tsx`, `PracticeWorkspace.tsx`, `AIAssistantPanel.tsx` | Implemented but not fully verified (UI prompt scoping only; no hidden tests sent) |
| Benchmark AI Optimize | Local LLM (`Qwen3.5-2B-ONNX`) | `BenchmarkWorkspace.tsx` | Implemented but not fully verified |
| Compare Workspace Complexity Eval | Local LLM (`Qwen3.5-2B-ONNX`) | `CompareWorkspaceClient.tsx` -> `modelCoordinator.generate({ action: 'explain_code' })` | Implemented but not fully verified (migrated off deleted `/api/v1/ai/chat`) |
| Inline Ghost-Text Completions | Local LLM (`Qwen3.5-0.8B-ONNX`) | `MonacoCodeEditor.tsx`, `local-inline-client.ts`, `inline.worker.ts`, `fim-helpers.ts` | Implemented but not fully verified (off by default, 400ms debounce) |
| IDE Quick Fix (`Local Engine`) | Deterministic heuristic/regex | `src/lib/ai/assistant.ts` (`autoFixOffline`), `InlineQuickFixWidget.tsx` | Fully implemented and verified (0ms regex rules, mislabelled `offline_ast`) |
| Local Static `analyzeCode` & `fetchInlineSuggestion` | Deterministic local heuristics | `src/lib/ai/assistant.ts` | Implemented and verified locally (no network calls) |
| IDE Language Convert | Deterministic starter template | `ide/page.tsx` -> `assistant.ts` (`convertCode`) | UI-only or placeholder (discards user code, returns `toConfig.starterCode`) |
| Cloud Gemini REST API & 6 `/api/v1/ai/*` Routes | Google Gemini (removed) | Deleted `src/app/api/v1/ai/{analyze,autofix,chat,convert,suggest,verify-key}/route.ts`, removed `GEMINI_API_KEY`/`GOOGLE_API_KEY` from `src/config/env.ts` | Removed (2027-01-01) |
| Classroom / Exam AI Policy Enforcement | UI-only / partial DB flag | `AssignmentsModule.tsx`, `classroom/db/index.ts:1988` | Broken or potentially insecure (local Qwen3.5 has zero server-side policy gate) |

## 2. Local In-Browser AI Architecture

- Library: `@huggingface/transformers` `^4.3.2` aliased to `dist/transformers.web.js` (`next.config.mjs:18-26`).
- Models (`src/lib/ai/model-registry.ts`):
  - `qwen3.5-0.8b`: `onnx-community/Qwen3.5-0.8B-ONNX` (`q4f16` ~558 MB / `q4` ~619 MB, role `inline`).
  - `qwen3.5-2b`: `onnx-community/Qwen3.5-2B-ONNX` (`q4f16` ~1.32 GB / `q4` ~1.47 GB, role `assistant`).
- Hardware detection (`src/lib/ai/workers/hardware.ts`): WebGPU adapter probe (`canCoHostBothModels` requires `maxBufferSize >= 2 GiB`). Forces `numThreads = 1; simd = true` when `!crossOriginIsolated`. Lacks mobile/Apple UA sniffing, `navigator.deviceMemory`, and `hardwareConcurrency` tuning.
- Resumable downloader (`resumable-hf-fetch.ts`): IndexedDB (`cortex_hf_resume_v2`, 4 MB append-only parts, HTTP `Range` / `206` / `416`), NOT OPFS. Long-term caching uses Browser Cache API (`env.useBrowserCache = true`). Wraps `fetch` with `referrerPolicy: 'no-referrer'` for HuggingFace CDN.
- Coordinator (`model-coordinator.ts`): serialized `transitionQueue`, mutual-exclusion unloading when `!canCoHostBothModels`, TTFT/TPS telemetry, download cancel. Now also handles `CompareWorkspaceClient.tsx` comparison prompts locally.
- Workers: `chat.worker.ts` (1024 default / 2048 cap tokens, `<think>` suppressor, 10m idle dispose, WebGPU->WASM fallback with OOM guard); `inline.worker.ts` (48 tokens, 50/20 line FIM window, missing OOM guard on fallback).
- CDN & pruning: ONNX Runtime WASM loaded from `cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/`; `scripts/prepare-production-wrangler.mjs:73-102` deletes `ort-wasm-*.wasm` > 25 MiB from `dist/client`.

## 3. Cloud AI Removal Summary (2027-01-01)

- **Deleted API Routes (6)**: `src/app/api/v1/ai/{analyze,autofix,chat,convert,suggest,verify-key}/route.ts` removed entirely (reducing total API route count from **152** to **146**).
- **Deleted Obsolete Scripts (2)** & **Cleaned Scripts (4)**: Deleted `scripts/test-gemini-integration.ts` and `scripts/test-phase2i-f.ts`; updated `test-inline-suggestions.ts`, `test-multi-error-flow.ts`, `test-platform-security.ts`, and `test-phase2i-a.mjs` to stop calling deleted `/api/v1/ai/*` routes. (`scripts/test-execution-security.ts` keeps a dummy `GEMINI_API_KEY` env-scrubbing test; `scripts/patch-ide-visualization.cjs` is an unused historical one-off patch.)
- **Legacy Schema / Purge Retention (Non-destructive)**:
  - `src/lib/auth/user-private-store.ts:33` retains `'cortex_gemini_api_key'` strictly inside `STATIC_LOCAL_PRIVATE_KEYS` so legacy browser keys are purged on sign-in.
  - `src/lib/auth/private-data.ts` removes `geminiApiKey` from `UserPrivateDataPayload` and marks `encryptUserSecrets`/`decryptUserSecrets` as deprecated schema-compat no-ops; `user_private_data.encrypted_secrets` DB column remains unused (no destructive migration).
  - `src/lib/classroom/db/index.ts` passes `encryptedSecrets = null`.
- **UI & Config Cleanup**: Removed Gemini key inputs/drawers/props from `InlineQuickFixWidget.tsx` (`Local Engine` pill), `MonacoCodeEditor.tsx`, `SettingsModal.tsx`, `src/app/ide/page.tsx` (`processAutoFix` is 0ms local only), `src/config/env.ts`, `src/config/seo.ts`, and `src/app/privacy/page.tsx`. Zero user code is sent to third-party cloud LLM APIs.

## 4. Security Findings Status (Post-Removal)

1. **[RESOLVED / REMOVED]** Unauthenticated `verify-key` proxy (`api/v1/ai/verify-key/route.ts`), unencoded `?key=` params, cloud `/api/v1/ai/chat` `aiPolicy` bypass, guest `localStorage['cortex_gemini_api_key']` BYOK exposure, and external code/peer-name egress to Google Gemini — all resolved by complete removal of cloud Gemini and `/api/v1/ai/*`.
2. **[CRITICAL — STILL OPEN]** Local Qwen3.5 lacks server-side Classroom/Exam `aiPolicy` enforcement: UI `hideAiToggle` only hides buttons; clients can still invoke local WebGPU/WASM inference, and `classroom/db/index.ts:1988` defaults to `'allowed'` (outside `AIPolicy` union).
3. **[HIGH — STILL OPEN]** Broken isolate-local `aiRateLimiter` (`rate-limiter.ts:93`): still imported in `rate-limiter.ts` (20 req/60s isolate-local `Map`, `acquireSlot`/`releaseSlot` unused, keys on spoofable `x-forwarded-for`).
4. **[MEDIUM — STILL OPEN]** Local prompt injection (`fim-helpers.ts:76-85` susceptible to `</prefix>` / `<|im_end|>` control token injection; raw prompt concatenation in local Qwen3.5 coordinator).
5. **[LOW]** AI outputs render as plain React text nodes (no `dangerouslySetInnerHTML`).

## 5. Test Coverage & Gaps

- Covered: `tests/local-ai-assistant.test.ts` (`LAI.1`-`LAI.8`), `tests/qwen35-migration.test.ts` (`Q35.1`-`Q35.9`), `tests/practice-hub.test.ts:1026` (negative check confirming `/api/v1/ai/verify-key` is absent from `SettingsModal.tsx`), plus updated standalone `scripts/test-inline-suggestions.ts`, `scripts/test-multi-error-flow.ts`, `scripts/test-platform-security.ts`, and `scripts/test-phase2i-a.mjs`.
- Gaps: `resumable-hf-fetch.ts` (Range/206/416/quota), real browser WebGPU/WASM inference, local Qwen3.5 `aiPolicy` enforcement, and `convertCode()` still returning starter templates.
