# Module 5: Examination and Assessment Ecosystem — Audit Findings (Read-Only)

Status: Completed (static read-only inspection; zero application code modified; tests not executed; no secret literals disclosed). Deep Lockdown/SEB/kiosk anti-cheating analysis continues in Module 6.

## 1. Complete Inventory Summary

- **UI**: Direct route `src/app/classroom/[roomId]/exam/[examId]/page.tsx` (defaults to `{ id: 'student_direct' }` before `/auth/me` resolves, no 401 redirect); `src/components/classroom/ExaminationsTab.tsx` wrapper; 11 components under `src/components/classroom/exams/` (`ExaminationsTab`, `ExamBuilderModal`, `ExamQuestionsManagerModal`, `ExamSectionsBranchingModal`, `ExamRunnerModal`, `ExamLiveDashboardModal`, `ExamSubmissionsModal`, `ExamPreviewModal`, `QuestionBankModal`, plus Lockdown modals).
- **APIs**: 27 exam routes under `src/app/api/v1/classrooms/[id]/exams/**` + 3 question-bank routes under `src/app/api/v1/question-bank/**` (coupled to 3 Lockdown routes: `authorize-launch`, `sync-answers`, `submit`).
- **Core Libraries**: `exam-branching.ts` (214 lines), `exam-grader.ts` (254 lines), `exam-sanitizer.ts` (171 lines), `models.ts` (996 lines), `classroom/db/index.ts` lines 3579-5376.
- **Schema**: `migrations/0004` through `0008` and `0011` (`exams`, `exam_sections`, `exam_questions`, `exam_sessions`, `exam_question_responses`, `exam_integrity_events`, `question_bank`, `exam_branching_rules`, `seb_consumed_tokens`). Drift: `exam_sessions.submission_receipt` and `answer_digest` are added only at runtime (`db/index.ts:622-623,968-969`), missing from `migrations/`. Zero coupling with `tester.ts` / `assignments` beyond SEB column parity.

## 2. Subsystem Implementation Status Matrix

| Subsystem | Status | Key Evidence / Gaps |
| :--- | :--- | :--- |
| Core Exam Schema & CRUD APIs | Implemented but not fully verified | `POST /exams` allows direct `published`/`active`; `passingMarks: 0` defaults to `40` (`db/index.ts:3604-3606`); `sebQuitPasswordHash` accepted directly on create/update; `VALID_EXAM_TRANSITIONS` lacks `archived`/`cancelled`. |
| Exam Configuration (UI + API) | Partially implemented | No UI picker for `assignedStudentIds` or late rules (hardcoded 30s grace); API vs UI bounds mismatch (`durationMinutes` 5-600 vs 1-1440; `attemptsAllowed` 1-10 vs 1-100); questions editable on active/published exams. |
| Question Bank CRUD & Import | Broken or potentially insecure | **IDOR**: `duplicate/route.ts` lacks `teacher_id` ownership check; **Schema mismatch**: `QuestionBankModal.tsx:246-252` writes `correctOptionId`/`correctOptionIds`/`correctAnswer` vs `exam-grader.ts` expecting `optionId`/`optionIds`/`value` (bank-created items silently score 0/negative!). |
| Question Bank Sharing & Bulk Import/Export | Planned or missing | Per-teacher only; no bulk CSV/JSON import/export UI. |
| SQL Question Type & Exam Rubrics | Planned or missing | No SQL question type; `ExamRubric` is an unused type stub (`models.ts:989`). |
| Randomization & Adaptive Branching | Partially implemented | `Math.random()` Fisher-Yates persisted per session; fallback LCG in `exam-sanitizer.ts`. **Leak**: `sanitizeExamForStudent` does not strip `branchingRules`; `PUT /branching-rules/[ruleId]` saves cycles with 200 warning; `DELETE` returns 403 instead of 401. |
| Scheduling, Timing & Client Countdown | Partially implemented | Monotonic `performance.now()` + 15s heartbeat. Bugs: `start/route.ts:39-41` allows starting `ended`/`results_published` exams; stale `sessions` filter (`start/route.ts:224-239`) enables extra attempt/UNIQUE collision; `ExamRunnerModal.tsx:715` recreates `setInterval` every second. |
| Server-Side Auto-Submit & Section Timers | Planned or missing | No Worker cron/alarm; abandoned sessions stay `in_progress` indefinitely; `timeLimitMinutes` stored but never enforced. |
| Autosave, Offline Queue & Submit | Partially implemented | CAS update on `exam_sessions` prevents duplicate submit. Gaps: `lockdown/submit` & `sync-answers` auto-create missing `exam_sessions` (bypassing start/window/cohort/SEB/branching); no `questionId`->`examId` check; `submit` writes responses before CAS update; client clears `pendingQueueRef` before submit completes; no `submissionReceipt`/`answerDigest` on regular `submit`. |
| Objective Auto-Grading | Broken or potentially insecure | Works for `ExamQuestionsManagerModal` shape; broken for `QuestionBankModal` shape (`correctOptionId` vs `optionId`). |
| Programming Auto-Grading | Planned or missing | `options.trustedExecution` is never passed anywhere in `src/`, leaving all answered programming questions `pending` (0 pts). |
| Manual Grading & Grade Release | Partially implemented | Writes `EXAM_GRADE_OVERRIDE` audit entry; no upper-bound clamping against `q.points`/`totalMarks`; `ExamSubmissionsModal.tsx:125` hardcodes `isPublished: true` (no draft save). |
| Analytics API & CSV Export | Implemented but not fully verified | Formula-safe CSV route exists but is unused by UI; `getExamAnalytics` does not deduplicate attempts, skips `timed_out`, uses `passingMarks || 40`. |
| Live Monitoring & Terminate | Partially implemented | Full-table unscoped `GROUP BY` scans; includes inactive members; flags pure MCQ submissions as `requiresAttention`. |
| Time Extension (`extend-time`) | Broken or potentially insecure | `enforceTimeExtension` reads isolate-local `sessionBindings` Map; `bindSessionToPolicy()` is never called in `src/`, so `extend-time` always returns `403`. |
| Pause / Reset Attempt / Disqualify | Planned or missing | `terminate` maps to `timed_out`; no pause or reset-attempt endpoints. |

## 3. Verified Critical/High Security Findings (Module 5)

1. **[CRITICAL] Lockdown route bypass of exam lifecycle**: `src/app/api/v1/lockdown/submit/route.ts:134-155,187-244` and `sync-answers/route.ts:147-188` auto-create `exam_sessions` if missing and accept answers past `expiresAt` (audited deeply in Module 6).
2. **[CRITICAL] Cross-teacher Question Bank IDOR**: `src/app/api/v1/question-bank/[id]/duplicate/route.ts:1-25` (verified directly) performs zero ownership check on `id`, letting any teacher duplicate another teacher's bank items with answers and hidden test cases.
3. **[CRITICAL] Silent misgrading of Question Bank UI items**: `QuestionBankModal.tsx:246-252` vs `src/lib/classroom/exam-grader.ts:46-75` (verified directly).
4. **[HIGH] Adaptive branching rule leak**: `src/lib/classroom/exam-sanitizer.ts:132-145` (verified directly) spreads `...exam` without removing `branchingRules`.
5. **[HIGH] Broken `extend-time` enforcement**: `extend-time/route.ts:75-81` (verified directly) invokes `enforceTimeExtension`, which fails closed against an unpopulated isolate-local Map.
6. **[HIGH] Cross-exam `questionId` injection & uncapped manual scores**: `responses/route.ts`, `submit/route.ts`, `grade/route.ts` omit `question.examId === examId` checks and upper-bound score clamping.
7. **[HIGH] Missing CSRF & zero rate limiting** across most exam and all question-bank endpoints (`start`, `questions/**`, `sections/**`, `responses`, `submit`, `heartbeat`, `integrity-event`, `question-bank/**` lack CSRF; ALL exam/QB endpoints lack rate limiting).

## 4. Test Coverage & Blind Spots

- Extensive standalone scripts exist under `scripts/test-exam-*`, `scripts/test-phase3-*`, `scripts/test-phase4-*`, and CDP browser scripts, but **zero dedicated exam/QB unit suites live inside `tests/`** (run by `npm test`).
- Blind spots: Question Bank UI->grader key mismatch, `duplicate` IDOR, `branchingRules` leak, `extend-time` unpopulated policy binding, `lockdown/submit` session auto-creation, missing CSRF/rate limits, cross-exam `questionId`, `passingMarks: 0`, and upper-bound manual grade clamping.
