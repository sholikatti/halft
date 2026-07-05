# Tasks: HealthKit & Strava Integrations

**Input**: Design documents from `specs/004-healthkit-strava-integrations/`

**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/ ✅

**Tests**: Included — constitution principle III (Test-First) is NON-NEGOTIABLE. All test tasks must be written and confirmed FAILING before the implementation tasks they cover are started.

**Organization**: Tasks grouped by user story for independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no blocking dependencies)
- **[Story]**: Maps to user story from spec.md (US1–US4)

---

## Phase 1: Setup

**Purpose**: Install new dependencies and configure environment.

- [ ] T001 Add `"scheme": "pacecoach"` to `apps/mobile/app.json` for deep link handling
- [ ] T002 Install `expo-auth-session` in `apps/mobile/` via `npx expo install expo-auth-session expo-web-browser`
- [ ] T003 Install `react-native-health` in `apps/mobile/` via `npm install react-native-health`
- [ ] T004 Add `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET` to `apps/api/.env.example` with placeholder values

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, shared matching logic, and route skeleton — all user stories depend on these.

⚠️ **CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T005 Add `IntegrationConnection`, `ExternalActivity`, `ActivityMatch` models and `externalSource` field on `LoggedRun` to `apps/api/src/db/schema.prisma` (see data-model.md)
- [ ] T006 Run `prisma migrate dev --name add_integrations` from `apps/api/` to generate and apply migration
- [ ] T007 [P] Write failing unit tests for activity matching algorithm in `apps/api/tests/unit/matching-service.test.ts` — cover: same-day match, ±20% distance, no match, multi-session tie-break, skips REST/STRENGTH sessions, skips already-complete sessions
- [ ] T008 Implement `apps/api/src/services/integrations/matching-service.ts` — pure function: given a list of sessions and an activity (date, distanceKm), return the best-matching session or null (make T007 tests pass)
- [ ] T009 [P] Create `apps/api/src/routes/integrations/index.ts` with route skeleton registering all 7 endpoints from `contracts/api-contracts.md` (stubs returning 501)
- [ ] T010 Register integration routes in `apps/api/src/server.ts` under `/api/v1` prefix

**Checkpoint**: Foundation ready — matching logic tested, DB migrated, route skeleton registered.

---

## Phase 3: User Story 1 — Apple Health Auto-Sync (Priority: P1) 🎯 MVP

**Goal**: iOS users grant HealthKit permission; runs from any Health-connected app auto-complete matching sessions.

**Independent Test**: On a real iOS device, record a run in any Health-connected app, open PaceCoach, and confirm the matching session is marked complete and a LoggedRun entry exists.

### Tests — Write FIRST, confirm FAILING before implementing

- [ ] T011 [P] [US1] Write failing integration tests for `POST /api/v1/integrations/healthkit/connect` in `apps/api/tests/integration/integrations.test.ts` — covers: creates ACTIVE connection, duplicate connect returns existing, requires auth
- [ ] T012 [P] [US1] Write failing integration tests for `POST /api/v1/integrations/healthkit/sync` in `apps/api/tests/integration/integrations.test.ts` — covers: new workout matched → session COMPLETE_AUTO + LoggedRun created, unmatched workout → LoggedRun only, duplicate externalId skipped, empty payload returns 0 processed
- [ ] T013 [P] [US1] Write failing integration tests for `DELETE /api/v1/integrations/healthkit` in `apps/api/tests/integration/integrations.test.ts` — covers: status becomes DISCONNECTED, previously synced runs preserved

### Implementation

- [ ] T014 [US1] Implement `apps/api/src/services/integrations/healthkit-service.ts` — `ingestWorkouts(userId, workouts[])`: dedup by externalId, call matching-service, create LoggedRun + ActivityMatch, mark session COMPLETE_AUTO, return summary (make T011–T013 pass)
- [ ] T015 [US1] Implement `POST /api/v1/integrations/healthkit/connect` in `apps/api/src/routes/integrations/index.ts`
- [ ] T016 [US1] Implement `POST /api/v1/integrations/healthkit/sync` in `apps/api/src/routes/integrations/index.ts`
- [ ] T017 [US1] Implement `DELETE /api/v1/integrations/healthkit` in `apps/api/src/routes/integrations/index.ts`
- [ ] T018 [US1] Implement `apps/mobile/src/services/healthkit-service.ts` — `requestPermission()`, `readRecentWorkouts(since: Date)`, `writeWorkout(session)` using `react-native-health`
- [ ] T019 [US1] Create `apps/mobile/src/store/integrations-store.ts` — zustand store holding connection status for each provider and last sync timestamp
- [ ] T020 [US1] Create `apps/mobile/src/screens/settings/IntegrationsScreen.tsx` — shows both providers with connection status; includes "Connect Apple Health" button wired to `healthkit-service.requestPermission()` then `POST /integrations/healthkit/connect`
- [ ] T021 [US1] Add foreground sync trigger in `apps/mobile/src/navigation/RootNavigator.tsx` — on `AppState` change to `active`, if HealthKit connected, call `healthkit-service.readRecentWorkouts(since: lastSyncAt)` and POST to `/integrations/healthkit/sync`
- [ ] T022 [US1] Add "Integrations" menu item to `apps/mobile/src/screens/settings/SettingsDrawer.tsx` that navigates to IntegrationsScreen

**Checkpoint**: HealthKit auto-sync fully functional on real device. Sessions auto-complete when runs detected in Apple Health.

---

## Phase 4: User Story 2 — Strava Auto-Sync (Priority: P2)

**Goal**: Users connect Strava via OAuth; runs recorded on Strava auto-complete sessions within 15 minutes.

**Independent Test**: Connect a Strava account, record a run on Strava, wait ≤15 min, confirm matching session marked complete and LoggedRun exists.

### Tests — Write FIRST, confirm FAILING before implementing

- [ ] T023 [P] [US2] Write failing integration tests for `POST /api/v1/integrations/strava/connect` in `apps/api/tests/integration/integrations.test.ts` — covers: valid code → ACTIVE connection + tokens stored, invalid/used code → 400, requires auth
- [ ] T024 [P] [US2] Write failing integration tests for Strava sync pipeline in `apps/api/tests/integration/integrations.test.ts` — covers: fetches activities since lastSyncAt, matched activity → session complete + LoggedRun, unmatched → LoggedRun only, duplicate Strava ID skipped, expired token refreshed before sync

### Implementation

- [ ] T025 [US2] Implement `apps/api/src/services/integrations/strava-service.ts` — `exchangeCode(code)` (POST to Strava token endpoint), `refreshToken(connection)`, `fetchActivitiesSince(connection, since)`, `syncUser(userId)` (calls matching-service)
- [ ] T026 [US2] Implement `POST /api/v1/integrations/strava/connect` in `apps/api/src/routes/integrations/index.ts` — calls `strava-service.exchangeCode`, stores connection
- [ ] T027 [US2] Implement `DELETE /api/v1/integrations/strava` and `POST /api/v1/integrations/strava/sync` in `apps/api/src/routes/integrations/index.ts`
- [ ] T028 [US2] Implement `apps/api/src/services/queue/strava-sync-worker.ts` — BullMQ repeatable job running every 15 min per connected user; calls `strava-service.syncUser`; on 401 sets connection status to `NEEDS_RECONNECT`; start worker in `apps/api/src/server.ts`
- [ ] T029 [US2] Implement `apps/mobile/src/services/strava-auth.ts` — `connectStrava()`: uses `expo-auth-session` with PKCE, scheme `pacecoach`, opens Strava OAuth URL, receives code, POSTs to `/integrations/strava/connect`
- [ ] T030 [US2] Add Strava connect/disconnect UI and "Sync Now" button to `apps/mobile/src/screens/settings/IntegrationsScreen.tsx`

**Checkpoint**: Strava auto-sync functional. Runs on Strava auto-complete sessions within 15 minutes.

---

## Phase 5: User Story 3 — Write Planned Sessions to Apple Health (Priority: P3)

**Goal**: Upcoming running sessions written to Apple Health as planned workouts after plan generation or update.

**Independent Test**: After plan generation completes on a real iOS device, upcoming sessions appear as planned workouts in the iOS Health app.

- [ ] T031 [US3] Add `writePlannedWorkouts(sessions[])` to `apps/mobile/src/services/healthkit-service.ts` — writes only running session types (EASY_RUN, LONG_RUN, FARTLEK, TEMPO_RUN, INTERVAL_RUN, WALK_RUN) as HKWorkout objects; removes previously written planned workouts before writing new set
- [ ] T032 [US3] Call `writePlannedWorkouts` in `apps/mobile/src/screens/onboarding/OnboardingNavigator.tsx` after plan generation completes (if HealthKit connected)
- [ ] T033 [US3] Call `writePlannedWorkouts` in `apps/mobile/src/screens/plan/PlanOverviewScreen.tsx` after race-date change regeneration completes (if HealthKit connected)

**Checkpoint**: Planned sessions visible in Apple Health after plan generation on real device.

---

## Phase 6: User Story 4 — Manage & Disconnect Integrations (Priority: P4)

**Goal**: Users see real-time connection status for all integrations and can disconnect at any time.

**Independent Test**: Connect then disconnect Strava; confirm status updates immediately and no new runs sync after disconnect while previously synced runs remain.

- [ ] T034 [P] [US4] Write failing integration test for `GET /api/v1/integrations` — covers: returns both providers with status + lastSyncAt, unauthenticated returns 401
- [ ] T035 [US4] Implement `GET /api/v1/integrations` in `apps/api/src/routes/integrations/index.ts` (make T034 pass)
- [ ] T036 [US4] Load integration status on mount in `apps/mobile/src/screens/settings/IntegrationsScreen.tsx` via `GET /integrations`; show "Needs Reconnect" warning with re-auth button when Strava status is `NEEDS_RECONNECT`

**Checkpoint**: Integration management fully functional. Users can connect, view status, and disconnect from the Settings screen.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T037 [P] Add structured log statements to all sync operations in `apps/api/src/services/integrations/` — `strava_sync_started`, `activity_matched`, `activity_unmatched`, `duplicate_skipped`, `strava_sync_completed` (see quickstart.md observability check)
- [ ] T038 Add error states (network error, sync error, permission denied) to `apps/mobile/src/screens/settings/IntegrationsScreen.tsx`
- [ ] T039 Validate all 9 quickstart.md scenarios manually on real iOS device and Strava test account
- [ ] T040 [P] Update `specs/004-healthkit-strava-integrations/checklists/requirements.md` marking all items complete

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all user stories
- **Phase 3 (US1 HealthKit)**: Depends on Phase 2 — can start as soon as Foundational completes
- **Phase 4 (US2 Strava)**: Depends on Phase 2 — can run in parallel with Phase 3
- **Phase 5 (US3 Write Health)**: Depends on Phase 3 (needs healthkit-service.ts)
- **Phase 6 (US4 Management)**: Depends on Phase 3 + Phase 4 (IntegrationsScreen already built)
- **Phase 7 (Polish)**: Depends on all user story phases

### User Story Dependencies

- **US1 (HealthKit, P1)**: Independent after Foundational — no dependency on US2
- **US2 (Strava, P2)**: Independent after Foundational — no dependency on US1
- **US3 (Write to Health, P3)**: Depends on US1 (`healthkit-service.ts` must exist)
- **US4 (Management, P4)**: Depends on US1 + US2 (IntegrationsScreen built in those phases)

### Within Each Story

- Tests MUST be written and FAIL before corresponding implementation tasks
- `matching-service.ts` (T007–T008) is shared — must be complete before any sync implementation
- Models (T005–T006) before services before routes

---

## Parallel Opportunities

### Phase 2 parallel group
```
T007 (matching-service tests) ‖ T009 (route skeleton)
```

### Phase 3 parallel group (write tests first, then implement in parallel)
```
T011 (healthkit/connect test) ‖ T012 (healthkit/sync test) ‖ T013 (healthkit/delete test)
→ then →
T014 (healthkit-service API) ‖ T018 (healthkit-service mobile) ‖ T019 (IntegrationsScreen)
```

### Phase 4 parallel group
```
T023 (strava/connect test) ‖ T024 (strava sync test)
→ then →
T025 (strava-service API) ‖ T029 (strava-auth mobile)
```

---

## Implementation Strategy

### MVP First (US1 — HealthKit Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (T005–T010)
3. Complete Phase 3: US1 HealthKit (T011–T022)
4. **STOP and VALIDATE** on real iOS device using quickstart.md scenarios 6–7
5. Ship HealthKit sync — users immediately benefit

### Incremental Delivery

1. Foundation → US1 HealthKit → **validate** → deploy
2. → US2 Strava → **validate** → deploy
3. → US3 Write to Health → **validate** → deploy
4. → US4 Management polish → **validate** → deploy

---

## Notes

- HealthKit requires a real iOS device — simulator cannot be used for US1, US3, or US4 HealthKit testing
- `react-native-health` requires `expo run:ios` after installation — the Expo dev server alone is insufficient
- Strava `client_secret` must NEVER appear in mobile source code — token exchange is server-side only (see research.md Decision 1)
- BullMQ Strava sync jobs (T028) must be started in `server.ts` alongside the existing description worker
- The `matching-service.ts` is a pure function with no DB access — unit test it independently before wiring to routes
