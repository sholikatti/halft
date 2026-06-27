# Tasks: Run Tracking, Plan Completion & UI Redesign

**Input**: Design documents from `/specs/002-run-tracking-ui-redesign/`

**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/api.md ✅

**Tests**: Included — Constitution Principle III (TDD) is mandatory for this project. Integration tests must be written and confirmed failing before service implementation.

**Organization**: Tasks are grouped by user story. US1 and US2 share the same API foundation (schema + run-service) but are independently testable. US3 (redesign) builds on top of US1+US2 screens.

---

## Phase 1: Setup (Schema & Plan Generator)

**Purpose**: Database schema changes and plan-generator update. MUST complete before any user story work.

- [X] T001 Add `CompletionStatus` enum, `LoggedRun` model, and three new `Session` fields (`sessionDate`, `completionStatus`, `loggedRunId`) to `apps/api/src/db/schema.prisma`
- [X] T002 Generate Prisma migration: run `npx prisma migrate dev --name add_run_tracking` from `apps/api/`
- [X] T003 Update `apps/api/src/services/plan-generator/algorithm.ts` — add `sessionDate: Date` to `SessionSkeleton` interface and compute it in `buildWeekSessions` as `weekStart + (dayOfWeek - 1) days`
- [X] T004 Update `apps/api/src/services/plan-service.ts` — pass `sessionDate` when creating each `Session` in the DB (in the `createPlan` function's session-insert loop)
- [X] T005 Write and run a one-off backfill: for all existing `Session` rows compute `sessionDate = week.startDate + (session.dayOfWeek - 1) days` and update (raw SQL or a small Node script)

**Checkpoint**: `npx prisma studio` shows `LoggedRun` table and `Session.sessionDate` populated for existing rows.

---

## Phase 2: Foundational (Shared API Infrastructure)

**Purpose**: Wire new routes into the server; extend mobile store types. Blocks US1 and US2.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 Register the new runs router in `apps/api/src/server.ts` (import and `app.register(runsRoutes, { prefix: '/api/v1' })`)
- [X] T007 Update `apps/mobile/src/store/plan-store.ts` — add `completionStatus: 'INCOMPLETE' | 'COMPLETE_MANUAL' | 'COMPLETE_AUTO' | 'SKIPPED'` and `linkedRunId: string | null` to the `Session` interface

**Checkpoint**: API server starts without errors; mobile TypeScript compiles cleanly.

---

## Phase 3: US1 — Log a Completed Run (Priority: P1) 🎯 MVP

**Goal**: Users can log a run (date, distance, duration), view their run history, and delete entries.

**Independent Test**: POST a run → appears in GET /runs with correct km/miles/pace. DELETE it → gone from list. No plan interaction yet.

### Integration Tests for US1 (write first — must FAIL before implementation)

- [X] T008 [US1] Write integration tests for `POST /runs`, `GET /runs`, `DELETE /runs/:id` (CRUD only, no auto-mark assertions yet) in `apps/api/tests/integration/runs.test.ts` — confirm tests fail

### API Implementation for US1

- [X] T009 [US1] Implement `apps/api/src/services/run-service.ts` — `logRun()` (insert LoggedRun, return formatted response with pace, no auto-mark yet), `listRuns()` (reverse-chrono), `deleteRun()` (ownership check + delete, no session revert yet)
- [X] T010 [US1] Implement `apps/api/src/routes/runs/index.ts` — `POST /runs`, `GET /runs`, `DELETE /runs/:run_id` per `contracts/api.md`; add input validation and structured logs

### Mobile Implementation for US1

- [X] T011 [P] [US1] Create `apps/mobile/src/store/run-store.ts` — Zustand store with `runs: LoggedRun[]`, `isLoading`, `error`, `setRuns`, `addRun`, `removeRun`, `setLoading`, `setError`
- [X] T012 [US1] Create `apps/mobile/src/screens/log/RunLogScreen.tsx` — flat list of logged runs (reverse-chrono), each row shows date / distance km+mi / duration / pace / effort badge; "Log a Run" button at top; swipe-to-delete or delete icon; empty state message
- [X] T013 [US1] Create `apps/mobile/src/screens/log/LogRunScreen.tsx` — form with date picker (web: `<input type="date">`, native: text input), distance field (km), duration field (minutes), effort selector (Easy/Moderate/Hard chips), optional notes; Save and Cancel buttons; calls `POST /runs`
- [X] T014 [US1] Create `apps/mobile/src/navigation/LogNavigator.tsx` — state machine with `'list'` and `'log'` screens; renders `RunLogScreen` or `LogRunScreen`; fetches runs from `GET /runs` on mount

**Checkpoint**: Run `POST /runs` via curl, see it in `GET /runs` with pace. Open Log tab in app, tap "Log a Run", fill form, save — entry appears in list.

---

## Phase 4: US2 — Auto-Mark Plan Sessions (Priority: P1)

**Goal**: Logging a run auto-marks the matching plan session. Users can also manually complete or skip any session. Deleting a run reverts its auto-mark.

**Independent Test**: Log a run on a date with a planned Easy Run → session shows COMPLETE_AUTO. Delete the run → session reverts to INCOMPLETE. Tap "Skip" on a Strength session → shows skipped state.

### Integration Tests for US2 (write first — must FAIL before implementation)

- [X] T015 [US2] Extend `apps/api/tests/integration/runs.test.ts` — add assertions: POST run on session date → session becomes COMPLETE_AUTO; DELETE run → session reverts to INCOMPLETE
- [X] T016 [US2] Add integration tests for `PATCH /sessions/:id/completion` (manual complete, skip, invalid status) in `apps/api/tests/integration/runs.test.ts`

### API Implementation for US2

- [X] T017 [US2] Extend `logRun()` in `apps/api/src/services/run-service.ts` — after insert, find first INCOMPLETE running session (WALK_RUN/EASY_RUN/LONG_RUN) where `DATE(sessionDate) = run.date` and `session.week.plan.userId = userId`; if found, set `completionStatus = COMPLETE_AUTO` and `loggedRunId = run.id`; include `auto_marked_session` in response
- [X] T018 [US2] Extend `deleteRun()` in `apps/api/src/services/run-service.ts` — find session with `loggedRunId = run.id`; if found, set `completionStatus = INCOMPLETE` and `loggedRunId = null` before deleting the run
- [X] T019 [US2] Add `PATCH /sessions/:session_id/completion` to `apps/api/src/routes/plans/index.ts` — accepts `{ status: 'COMPLETE_MANUAL' | 'SKIPPED' | 'INCOMPLETE' }`; returns 409 if session is COMPLETE_AUTO (must delete run to revert); structured log on each state change
- [X] T020 [US2] Update `apps/api/src/services/plan-service.ts` `formatSessionResponse()` — add `completion_status` and `linked_run_id` fields; update `formatWeekResponse()` — add `completion_summary` object (total/active/completed/skipped/incomplete counts) per `contracts/api.md`

### Mobile Implementation for US2

- [X] T021 [US2] Update `apps/mobile/src/navigation/RootNavigator.tsx` — replace direct `<PlanNavigator />` / `<OnboardingNavigator />` renders with a bottom tab bar (`View` + `TouchableOpacity`) showing Plan and Log tabs; render `PlanNavigator` or `LogNavigator` based on active tab; tab bar hidden during onboarding
- [X] T022 [US2] Update `apps/mobile/src/screens/plan/WeekDetailScreen.tsx` — add completion summary bar at the top ("X of Y sessions done"); update `SessionRow` to show status indicator: ✓ (COMPLETE_AUTO/MANUAL in accent color), strikethrough grey (SKIPPED), empty circle (INCOMPLETE); show linked run distance for auto-completed sessions
- [X] T023 [US2] Update `apps/mobile/src/screens/plan/SessionDetailScreen.tsx` — add "Mark as Done" and "Skip" buttons for INCOMPLETE sessions; show "Logged run: 8.5 km" for COMPLETE_AUTO sessions; call `PATCH /sessions/:id/completion`; update plan store on success
- [X] T024 [US2] Update `apps/mobile/src/screens/plan/PlanOverviewScreen.tsx` — fix camelCase bug (`plan.totalWeeks`, `plan.raceDate` not `plan.total_weeks`, `plan.race_date`); add per-week completion progress indicator on each week row

**Checkpoint**: Log a run via the Log tab for a date with a planned session → switch to Plan tab → session shows ✓. Tap Skip on a Strength session → shows skipped. Verify week summary updates.

---

## Phase 5: US3 — Redesigned UI (Priority: P2)

**Goal**: All screens use the design system from `theme.ts`: white backgrounds, #111 text, single #FF6B35 accent, generous whitespace, centered onboarding, consistent type hierarchy.

**Independent Test**: Each screen passes the design checklist from `quickstart.md` Scenario 5.

- [X] T025 [P] [US3] Create `apps/mobile/src/theme.ts` — export `colors`, `typography`, `spacing`, `radius` constants per plan.md Key Design Decision 4
- [X] T026 [P] [US3] Redesign `apps/mobile/src/screens/onboarding/StepExperienceLevelScreen.tsx` — import theme; `flex:1, justifyContent:'center', alignItems:'center'` wrapper; large centered question text (h2), options as full-width accent-bordered cards, selected option fills with accent
- [X] T027 [P] [US3] Redesign `apps/mobile/src/screens/onboarding/StepAvailableDaysScreen.tsx` — same centered layout pattern as T026
- [X] T028 [P] [US3] Redesign `apps/mobile/src/screens/onboarding/StepStrengthTrainsScreen.tsx` — same centered layout pattern
- [X] T029 [P] [US3] Redesign `apps/mobile/src/screens/onboarding/StepStrengthFrequencyScreen.tsx` — same centered layout pattern
- [X] T030 [P] [US3] Redesign `apps/mobile/src/screens/onboarding/StepRaceDateScreen.tsx` — same centered layout; clean date input with accent underline on web
- [X] T031 [US3] Redesign `apps/mobile/src/screens/plan/PlanOverviewScreen.tsx` — apply theme; header with h1 title, caption subtitle, generous padding; week rows as clean cards with accent chevron; generating banner minimal
- [X] T032 [US3] Redesign `apps/mobile/src/screens/plan/WeekDetailScreen.tsx` — apply theme (builds on T022 functional changes); session rows with clean left-border accent for run sessions, grey for rest; difficulty badge minimal
- [X] T033 [US3] Redesign `apps/mobile/src/screens/plan/SessionDetailScreen.tsx` — apply theme (builds on T023); stat row with accent values; coaching tip box uses accentLight background; exercise rows with clear description typography
- [X] T034 [US3] Redesign `apps/mobile/src/screens/log/RunLogScreen.tsx` — apply theme (builds on T012); run rows as clean cards; pace in accent; prominent "Log a Run" primary button with accent fill
- [X] T035 [US3] Redesign `apps/mobile/src/screens/log/LogRunScreen.tsx` — apply theme (builds on T013); form fields with bottom-border only style; effort chips as accent-outlined/filled; clean Save button
- [X] T036 [US3] Style the tab bar in `apps/mobile/src/navigation/RootNavigator.tsx` — apply theme: white background, border-top, accent color for active tab icon/label, muted color for inactive

**Checkpoint**: Walk through all screens and verify the Scenario 5 design checklist from `quickstart.md`.

---

## Phase 6: Polish & Observability

- [X] T037 [P] Verify structured logs are emitted for: run logged, run deleted, session auto-marked, session manually completed/skipped — check `apps/api/src/routes/runs/index.ts` and `apps/api/src/routes/plans/index.ts`
- [X] T038 Run all integration tests: `cd apps/api && npm test` — confirm all pass including T008/T015/T016 test suites
- [X] T039 Run quickstart.md Scenarios 1–5 end-to-end in the browser and confirm all expected outcomes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all user story phases
- **Phase 3 (US1)**: Depends on Phase 2 — can start as soon as Phase 2 is complete
- **Phase 4 (US2)**: Depends on Phase 3 (extends run-service.ts, needs LoggedRun in DB)
- **Phase 5 (US3)**: Depends on Phase 4 (redesigns screens that Phase 4 adds functionality to)
- **Phase 6 (Polish)**: Depends on Phases 3–5

### Parallel Opportunities

- T026–T030: All five onboarding screen redesigns are fully parallel (different files)
- T008/T009/T010/T011: API test + service + mobile store can be parallelized
- T025 (theme.ts) can be written in parallel with any Phase 3/4 task

---

## Parallel Example: Phase 5 (UI Redesign)

```
# All onboarding redesigns in parallel (T026-T030):
Task: "Redesign StepExperienceLevelScreen.tsx"
Task: "Redesign StepAvailableDaysScreen.tsx"
Task: "Redesign StepStrengthTrainsScreen.tsx"
Task: "Redesign StepStrengthFrequencyScreen.tsx"
Task: "Redesign StepRaceDateScreen.tsx"
```

---

## Implementation Strategy

### MVP (US1 + US2 only — Phases 1–4)

1. Phase 1: Schema + plan-generator update
2. Phase 2: Wire routes, update mobile types
3. Phase 3: Log a run (API + mobile)
4. **Validate**: curl POST /runs, open Log tab, log a run
5. Phase 4: Auto-mark + manual complete/skip
6. **Validate**: log a run, see session auto-marked in Plan tab
7. Ship MVP — full tracking loop works

### Full Delivery (add Phase 5–6)

8. Phase 5: UI redesign (can be done in parallel once Phase 4 screens exist)
9. Phase 6: Polish + full test suite
10. Run quickstart.md end-to-end

---

## Notes

- [P] = different files, no blocking dependencies — safe to parallelize
- Constitution Principle III (TDD): T008, T015, T016 tests MUST be written and confirmed failing before T009, T017, T018, T019
- `sessionDate` backfill (T005) must complete before any auto-mark logic is tested
- The camelCase bug in PlanOverviewScreen (`plan.total_weeks` → `plan.totalWeeks`) is fixed in T024/T031
- US4 (Strava) is explicitly out of scope — no tasks generated for it
