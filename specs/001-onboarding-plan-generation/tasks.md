---
description: "Task list for Onboarding & Personalized Half-Marathon Plan Generation"
---

# Tasks: Onboarding & Personalized Half-Marathon Plan Generation

**Input**: Design documents from `specs/001-onboarding-plan-generation/`

**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/api-contracts.md ✅

**Tests**: Included — Test-First is NON-NEGOTIABLE per Constitution Principle III. All test
tasks must be written and confirmed failing before the corresponding implementation tasks begin.

**Organization**: Tasks grouped by user story. Each story is independently implementable and
testable as an MVP increment.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- File paths are relative to repository root

---

## Phase 1: Setup

**Purpose**: Monorepo and project initialization

- [x] T001 Initialize monorepo directory structure `apps/mobile/` and `apps/api/` at repository root
- [x] T002 [P] Initialize Expo SDK 52 managed workflow app with TypeScript in `apps/mobile/`
- [x] T003 [P] Initialize Fastify 5 + TypeScript project with `package.json`, `tsconfig.json`, and `src/` structure in `apps/api/`
- [x] T004 [P] Configure ESLint and Prettier with shared TypeScript rules in both `apps/mobile/` and `apps/api/`
- [x] T005 [P] Configure PostgreSQL 16 connection and initialize Prisma 6 in `apps/api/src/db/`
- [x] T006 [P] Configure Redis 7 connection and BullMQ 5 in `apps/api/src/services/queue/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before any user story begins

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Define Prisma schema for all entities (User, UserProfile, OnboardingState, TrainingPlan, TrainingWeek, Session) with all fields, enums, and indexes from `specs/001-onboarding-plan-generation/data-model.md` in `apps/api/src/db/schema.prisma`
- [x] T008 Generate and run initial Prisma migration to create all tables in `apps/api/src/db/migrations/`
- [x] T009 [P] Implement Fastify plugin architecture: auth guard (validates bearer token), structured JSON logger, and global error handler in `apps/api/src/plugins/`
- [x] T010 [P] Configure React Navigation 7 root stack with placeholder screens for onboarding and plan flows in `apps/mobile/src/navigation/RootNavigator.tsx`
- [x] T011 [P] Scaffold Zustand store modules for onboarding state and plan state in `apps/mobile/src/store/onboarding-store.ts` and `apps/mobile/src/store/plan-store.ts`
- [x] T012 [P] Implement typed API client with base fetch wrapper and auth header injection in `apps/mobile/src/services/api-client.ts`
- [x] T013 Set up Jest integration test infrastructure for API: real PostgreSQL test DB, Supertest, and DB reset utilities in `apps/api/tests/integration/setup.ts`
- [x] T014 [P] Set up Jest + React Native Testing Library for mobile component and screen tests in `apps/mobile/tests/setup.ts`

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 — New Runner Completes Onboarding (Priority: P1) 🎯 MVP

**Goal**: A new user completes the 5-step onboarding flow and receives a generated training
plan skeleton (rule-based structure) with LLM-enriched session descriptions (async).

**Independent Test**: Run quickstart.md Scenario 1 end-to-end — new user completes onboarding,
receives a 20-week plan (for NEVER experience level), all sessions populated with descriptions
after polling.

> **NOTE: Write and confirm ALL tests below FAIL before any implementation task begins**

### Tests for User Story 1 ⚠️

- [x] T015 [P] [US1] Write unit tests for plan-generator algorithm: volume progression formula, 3+1 periodization, session type assignment per experience level, taper logic in `apps/api/tests/unit/plan-generator.test.ts`
- [x] T016 [P] [US1] Write integration test for POST /onboarding/start (creates OnboardingState, idempotent) in `apps/api/tests/integration/onboarding.test.ts`
- [x] T017 [P] [US1] Write integration test for PATCH /onboarding/progress: all 5 steps in order, step 4 conditional on step 3, race date validation (10-week guard) in `apps/api/tests/integration/onboarding.test.ts`
- [x] T018 [P] [US1] Write integration test for POST /onboarding/complete: plan skeleton persisted, correct week count for NEVER level, status GENERATING in `apps/api/tests/integration/onboarding.test.ts`
- [x] T019 [P] [US1] Write integration test for BullMQ description worker: PENDING sessions updated to READY with non-null descriptions after worker processes queue in `apps/api/tests/integration/description-worker.test.ts`

### Implementation for User Story 1

- [x] T020 [US1] Implement plan-generator algorithm: volume progression (`min(current * 1.10, current + 3)`), 3-build + 1-recovery periodization, taper (weeks -2 and -1), session type layout per experience level in `apps/api/src/services/plan-generator/algorithm.ts` (depends on T015 failing)
- [x] T021 [US1] Implement OnboardingState service: start (idempotent), save step progress, validate step order and answer schemas, complete (validates all steps saved) in `apps/api/src/services/onboarding-service.ts`
- [x] T022 [US1] Implement POST /onboarding/start route using OnboardingState service in `apps/api/src/routes/onboarding/start.ts` (depends on T021)
- [x] T023 [US1] Implement PATCH /onboarding/progress route with Zod validation per step schema in `apps/api/src/routes/onboarding/progress.ts` (depends on T021)
- [x] T024 [US1] Implement POST /onboarding/complete route: create UserProfile, run plan generator, persist TrainingPlan + TrainingWeeks + Sessions, enqueue all sessions for LLM enrichment, return plan skeleton in `apps/api/src/routes/onboarding/complete.ts` (depends on T020, T021)
- [x] T025 [US1] Implement LLM service: Anthropic Haiku client with prompt caching on system prompt, per-session user prompt builder, response parser in `apps/api/src/services/llm/llm-service.ts`
- [x] T026 [US1] Implement BullMQ description worker: dequeues PENDING sessions, calls LLM service, writes description + coaching_tip, sets description_status to READY or FAILED in `apps/api/src/services/queue/description-worker.ts` (depends on T025)
- [x] T027 [P] [US1] Implement onboarding screens 1–5: StepExperienceLevelScreen, StepAvailableDaysScreen, StepStrengthTrainsScreen, StepStrengthFrequencyScreen, StepRaceDateScreen in `apps/mobile/src/screens/onboarding/`
- [x] T028 [US1] Connect onboarding screens to API: wire Zustand onboarding store to PATCH /onboarding/progress and POST /onboarding/complete calls, handle resume on app open via GET /onboarding/start in `apps/mobile/src/store/onboarding-store.ts` (depends on T027)
- [x] T029 [US1] Implement PlanOverviewScreen: week list with week number, total distance, and session count summary rows, polling loop until plan status = ACTIVE in `apps/mobile/src/screens/plan/PlanOverviewScreen.tsx` (depends on T028)

**Checkpoint**: User Story 1 fully functional — new user can complete onboarding and view their plan

---

## Phase 4: User Story 2 — Strength Training Background Incorporated (Priority: P2)

**Goal**: Users who already strength train receive a plan without added strength sessions; users
who don't receive 1–2 beginner strength sessions per week in early weeks, dropping to 1 in later
weeks.

**Independent Test**: Run quickstart.md Scenario 2 — two users (strength_trains=true vs false)
complete onboarding and receive observably different plans in the strength session component.

> **NOTE: Write and confirm ALL tests below FAIL before any implementation task begins**

### Tests for User Story 2 ⚠️

- [x] T030 [P] [US2] Write unit tests for strength service: no-trainer gets 2 sessions weeks 1–8 and 1 session weeks 9+, occasional trainer gets 1 optional session, regular trainer (2+ days) gets 0 sessions in `apps/api/tests/unit/strength.test.ts`
- [x] T031 [P] [US2] Write integration test for POST /onboarding/complete with strength_trains=true and strength_days_per_week=3: verify generated plan contains zero STRENGTH sessions in `apps/api/tests/integration/strength-plan.test.ts`

### Implementation for User Story 2

- [x] T032 [US2] Implement strength service: given UserProfile strength fields, returns per-week STRENGTH session count (0 for regular trainers, 1 optional for occasional, 2→1 for non-trainers) in `apps/api/src/services/plan-generator/strength.ts` (depends on T030 failing)
- [x] T033 [US2] Integrate strength service into plan-generator algorithm: inject STRENGTH sessions into weekly schedule on appropriate days (non-conflicting with LONG_RUN day) in `apps/api/src/services/plan-generator/algorithm.ts` (depends on T032, T020)
- [x] T034 [US2] Implement bodyweight exercise library (10–15 beginner exercises with sets, reps, notes) used by strength service to populate Session.exercises in `apps/api/src/services/plan-generator/exercise-library.ts`

**Checkpoint**: User Stories 1 AND 2 independently functional

---

## Phase 5: User Story 3 — User Reviews and Understands Their Plan (Priority: P3)

**Goal**: User can browse all weeks of their plan, tap into any session, and read a plain-language
description of what the session involves.

**Independent Test**: Run quickstart.md Scenario 5 — user navigates to week 1, taps a STRENGTH
session, sees exercise list with descriptions; taps a WALK_RUN session, sees duration and coaching tip.

> **NOTE: Write and confirm ALL tests below FAIL before any implementation task begins**

### Tests for User Story 3 ⚠️

- [x] T035 [P] [US3] Write integration test for GET /plans/current: returns active plan with all weeks and sessions, correct description_status per session in `apps/api/tests/integration/plans.test.ts`
- [x] T036 [P] [US3] Write integration tests for GET /plans/:id/weeks/:wid and GET /sessions/:id: correct data shape, 403 on wrong user, 404 on missing resource in `apps/api/tests/integration/plans.test.ts`

### Implementation for User Story 3

- [x] T037 [US3] Implement GET /plans/current route: returns active plan with nested weeks and sessions in `apps/api/src/routes/plans/current.ts` (depends on T035 failing)
- [x] T038 [US3] Implement GET /plans/:plan_id/weeks/:week_id route with ownership check in `apps/api/src/routes/plans/week.ts`
- [x] T039 [US3] Implement GET /sessions/:session_id route with ownership check and full exercise detail in `apps/api/src/routes/plans/session.ts`
- [x] T040 [US3] Implement WeekDetailScreen: session list with day label, session type icon, title, and target duration/distance in `apps/mobile/src/screens/plan/WeekDetailScreen.tsx` (depends on T029)
- [x] T041 [US3] Implement SessionDetailScreen: run sessions show type, duration, distance, coaching tip; strength sessions show exercise list with sets/reps/notes in `apps/mobile/src/screens/plan/SessionDetailScreen.tsx` (depends on T040)
- [x] T042 [US3] Wire plan navigation: PlanOverview → WeekDetail → SessionDetail with React Navigation and plan-store selectors in `apps/mobile/src/navigation/PlanNavigator.tsx` (depends on T040, T041)

**Checkpoint**: All user stories independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Observability, resilience, and edge case handling across all stories

- [x] T043 [P] Add structured log events for all onboarding answer submissions (per step) in `apps/api/src/routes/onboarding/` and all plan generation steps (plan skeleton created, LLM queue enqueued, session described, session failed) in `apps/api/src/services/` to fully satisfy FR-010
- [x] T044 [P] Add Zod validation schemas for all onboarding step answer payloads; wire to Fastify schema validation in `apps/api/src/routes/onboarding/`
- [x] T045 Add LLM failure handling in description worker: retry up to 3 times with exponential backoff, set description_status to FAILED after exhausted retries, write fallback description from session type + duration in `apps/api/src/services/queue/description-worker.ts`
- [x] T046 [P] Implement onboarding resume on mobile app launch: check for existing incomplete OnboardingState, redirect to correct step screen in `apps/mobile/src/navigation/RootNavigator.tsx`
- [x] T047 Run all quickstart.md validation scenarios (1–5) end-to-end against local environment
- [x] T048 [P] Code cleanup: extract magic numbers (10% cap, min 10 weeks, default 7:00/km pace) to named constants in `apps/api/src/services/plan-generator/constants.ts`
- [x] T049 Add data-use disclosure copy to onboarding step 1 screen explaining how fitness data (experience level, strength history, race date) is used to generate the training plan, per Constitution Principle V in `apps/mobile/src/screens/onboarding/StepExperienceLevelScreen.tsx`

---

## Phase 7: Convergence

- [x] T050 CRITICAL: Write all missing integration test files per Constitution Principles III and IV: `apps/api/tests/integration/onboarding.test.ts` (POST /onboarding/start idempotency, PATCH /onboarding/progress all 5 steps, step 4 conditional, race date guard), `apps/api/tests/integration/description-worker.test.ts` (PENDING → READY after worker processes queue), `apps/api/tests/integration/strength-plan.test.ts` (POST /onboarding/complete with strength_trains=true yields zero STRENGTH sessions), `apps/api/tests/integration/plans.test.ts` (GET /plans/current shape, GET week, GET session, 403 on wrong user, 404 on missing) (missing, Constitution III + IV)
- [x] T051 [P] Complete integration test infrastructure: add `buildTestApp()` Supertest helper that registers auth + route plugins, and a `createTestJwt(userId)` helper, to `apps/api/tests/integration/setup.ts` so all integration tests can authenticate and fire requests (partial, T013 / Constitution IV)
- [x] T052 [P] Generate and apply initial Prisma migration: run `npx prisma migrate dev --name init` in `apps/api/` to produce `apps/api/migrations/` with the initial SQL and lock file per T008 (missing, T008)
- [x] T053 Replace placeholder screens in `apps/mobile/src/navigation/RootNavigator.tsx`: register `OnboardingNavigator` on the `Onboarding` route and `PlanNavigator` on the `Plan` route; add a `useEffect` on mount that calls `GET /plans/current` and routes to `Plan` if onboarding is complete or to `Onboarding` if not, satisfying FR-007 / US1 AC4 (partial, T028 / T046 / FR-007)
- [x] T054 Set up mobile test infrastructure: add `jest`, `@types/jest`, `@testing-library/react-native`, `@testing-library/jest-native`, `jest-expo` to `apps/mobile/package.json`; create `apps/mobile/jest.config.ts` and `apps/mobile/tests/setup.ts` with RNTL configuration per T014 (missing, T014)
- [x] T055 [P] Add all required runtime dependencies to `apps/mobile/package.json`: `@react-navigation/native`, `@react-navigation/native-stack`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler`, `zustand`, per plan.md tech stack (missing, plan.md)
- [x] T056 [P] Replace `console.error` with structured logger in `apps/api/src/services/queue/description-worker.ts`: pass a logger instance into `startDescriptionWorker`; emit `logger.info` on session described (READY) and `logger.error` on session failed (FAILED) with `sessionId` and `sessionType` fields to satisfy FR-010 (partial, FR-010 / T043)
- [x] T057 [P] Add structured log events to `apps/api/src/routes/plans/index.ts`: emit `app.log.info` with `userId` and `planId` on GET /plans/current, with `userId`, `planId`, `weekId` on GET week, and with `userId`, `sessionId` on GET session to fully satisfy FR-010 (partial, FR-010 / T043)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately; all tasks in parallel
- **Foundational (Phase 2)**: Depends on Phase 1 completion — BLOCKS all user stories
- **User Stories (Phases 3–5)**: All depend on Foundational completion
  - Phase 3 (US1) must complete before Phase 4 (US2) — strength logic integrates into algorithm
  - Phase 5 (US3) can start in parallel with Phase 4 (different files)
- **Polish (Phase 6)**: Depends on all user stories being complete

### User Story Dependencies

- **US1 (P1)**: Can start immediately after Foundational — no story dependencies
- **US2 (P2)**: Depends on US1 algorithm (T020) — strength service integrates into it
- **US3 (P3)**: Depends on US1 plan data being in DB — otherwise independent of US2

### Within Each User Story

- Tests MUST be written and confirmed FAILING before any implementation begins
- API services before routes
- Routes before mobile screens
- Screens before navigation wiring
- Story complete before moving to next priority

### Parallel Opportunities

- All Phase 1 tasks marked [P] can run simultaneously
- All Phase 2 tasks marked [P] can run simultaneously after Phase 1
- US3 tests (T035, T036) can start in parallel with US2 implementation (different files)
- All tasks within a story marked [P] can run in parallel (different files)

---

## Parallel Example: User Story 1 Tests

```bash
# Launch all US1 test tasks together (all target different files):
Task: "Unit tests for plan-generator algorithm → apps/api/tests/unit/plan-generator.test.ts"
Task: "Integration test for POST /onboarding/start → apps/api/tests/integration/onboarding.test.ts"
Task: "Integration test for PATCH /onboarding/progress → apps/api/tests/integration/onboarding.test.ts"
Task: "Integration test for POST /onboarding/complete → apps/api/tests/integration/onboarding.test.ts"
Task: "Integration test for BullMQ worker → apps/api/tests/integration/description-worker.test.ts"
Task: "Onboarding screens 1–5 → apps/mobile/src/screens/onboarding/"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational
3. Write and fail US1 tests (T015–T019)
4. Complete Phase 3: User Story 1 (T020–T029)
5. **STOP and VALIDATE**: Run quickstart.md Scenario 1 end-to-end
6. Deploy/demo — core product promise is delivered

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. US1 complete → Onboarding + plan generation working (MVP!)
3. US2 complete → Strength training personalization added
4. US3 complete → Full plan browsing experience
5. Polish → Production-ready

---

## Notes

- `[P]` tasks target different files — safe to run in parallel
- `[Story]` label maps each task to its user story for traceability
- Tests MUST fail before implementation — Red before Green (Constitution Principle III)
- `apps/api/src/services/plan-generator/algorithm.ts` is a pure TypeScript module with no
  framework dependencies — unit-testable in isolation from the DB and LLM
- The LLM service is behind a clean interface — swappable without touching the rule engine
- Commit after each task or logical group; validate story independently at each checkpoint
