# Tasks: Quality Run Types

**Input**: Design documents from `/specs/003-quality-run-types/`

**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/api.md ✅

**Tests**: Included — Constitution Principle III (TDD) is mandatory. Integration tests MUST be written and confirmed failing before plan generator implementation.

**Organization**: US1 (varied plan) and US2 (beginners unaffected) share the same plan generator implementation and are tested together in Phase 3. US3 (descriptions) and US4 (visual distinction) are independent of each other and can proceed in parallel after Phase 3.

---

## Phase 1: Setup (Schema)

**Purpose**: Add new enum values to the database. MUST complete before any other work.

- [X] T001 Add `FARTLEK`, `TEMPO_RUN`, `INTERVAL_RUN` to `SessionType` enum in `apps/api/src/db/schema.prisma`
- [X] T002 Generate Prisma migration: run `npx prisma migrate dev --name add_quality_session_types` from `apps/api/`

**Checkpoint**: `npx prisma studio` shows `Session.sessionType` accepts `FARTLEK`, `TEMPO_RUN`, `INTERVAL_RUN`. No existing rows affected.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Update shared type definitions and the auto-mark constant that both API and mobile depend on. BLOCKS all user story phases.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 [P] Update `SessionType` union in `apps/mobile/src/store/plan-store.ts` — add `'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN'` to the existing union type
- [X] T004 [P] Extract `RUNNING_SESSION_TYPES` constant in `apps/api/src/services/run-service.ts` — replace the inline `['WALK_RUN', 'EASY_RUN', 'LONG_RUN']` array at line 61 with `export const RUNNING_SESSION_TYPES = ['WALK_RUN', 'EASY_RUN', 'LONG_RUN', 'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] as const` and use it in the auto-mark query

**Checkpoint**: API compiles cleanly; mobile TypeScript compiles without errors.

---

## Phase 3: US1+US2 — Plan Generator (Priority: P1) 🎯 MVP

**Goal**: REGULARLY_5K plans contain fartlek → tempo → interval in the correct week ranges. NEVER/OCCASIONALLY plans and 2-day REGULARLY_5K plans are unaffected. Plan response includes the exclusion notice when applicable.

**Independent Test**: Generate a REGULARLY_5K 16-week plan and inspect sessions — quality types appear in the right weeks. Generate a NEVER plan and confirm zero quality sessions. Run `npm test` and see all quality-sessions.test.ts tests pass.

### Integration Tests for US1+US2 (write first — must FAIL before implementation)

- [X] T005 Write integration tests in `apps/api/tests/integration/quality-sessions.test.ts` covering:
  - REGULARLY_5K 16-week plan: fartlek appears at week 5+, tempo at week 9+, intervals at week 13+
  - REGULARLY_5K plan: no quality sessions in recovery weeks
  - REGULARLY_5K plan: taper weeks contain TEMPO_RUN (not INTERVAL_RUN), duration ≤ 60% of peak tempo
  - REGULARLY_5K plan with `availableDaysPerWeek = 2`: zero quality sessions, plan response has `quality_sessions_excluded: true`
  - NEVER plan: zero quality sessions across all weeks
  - OCCASIONALLY plan: zero quality sessions across all weeks
  - Auto-mark: `POST /runs` on a fartlek session date returns `auto_marked_session` referencing that session
  - Confirm all tests **fail** before implementation

### API Implementation for US1+US2

- [X] T006 Add `QUALITY_PHASE_THRESHOLDS`, `MIN_PLAN_WEEKS_FOR_QUALITY`, and `QUALITY_SESSION_DURATIONS` constants to `apps/api/src/services/plan-generator/constants.ts` per `data-model.md` Duration Constants section
- [X] T007 Implement `pickQualitySessionType()` helper in `apps/api/src/services/plan-generator/algorithm.ts` — returns `'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | null` based on weekNumber, totalWeeks, isRecoveryWeek, isTaperWeek, experienceLevel, availableDaysPerWeek per `plan.md` Key Design Decision 2
- [X] T008 Update `buildWeekSessions()` in `apps/api/src/services/plan-generator/algorithm.ts` — call `pickQualitySessionType()` when assigning non-long-run days; if it returns non-null, assign that type to the first non-long-run day instead of EASY_RUN; set correct title ("Fartlek Run" / "Tempo Run" / "Interval Run") and `difficultyLabel` per `data-model.md`
- [X] T009 Add quality session duration calculation inside `buildWeekSessions()` in `apps/api/src/services/plan-generator/algorithm.ts` — linearly interpolate `targetDurationMinutes` between start and peak values within each quality phase; taper tempo uses peak × taperMultiplier
- [X] T010 Update `formatPlanResponse()` in `apps/api/src/services/plan-service.ts` — add `quality_sessions_excluded: boolean` and `quality_exclusion_reason: string | null` fields; set to `true` / exclusion message when `experienceLevel === 'REGULARLY_5K'` and `availableDaysPerWeek === 2`, otherwise `false` / `null` per `contracts/api.md`

**Checkpoint**: Run `npm test` in `apps/api/` — all quality-sessions.test.ts tests pass. `GET /plans/current` for a REGULARLY_5K user returns quality sessions at expected weeks.

---

## Phase 4: US3 — Quality Session Descriptions (Priority: P2)

**Goal**: AI-generated descriptions for FARTLEK, TEMPO_RUN, INTERVAL_RUN include a conversational effort analogy AND an effort percentage. Fallbacks exist for all three types.

**Independent Test**: Trigger AI description generation for a tempo run session; confirm the description contains both a percentage ("80–85%") and a conversational cue ("few words but not a full sentence"). Disable AI and confirm fallback description is returned.

### API Implementation for US3

- [X] T011 Update system prompt in `apps/api/src/services/llm/llm-service.ts` — change "beginner runners" to "runners at various experience levels, from first-timers to regular 5K runners" per `plan.md` Key Design Decision 4
- [X] T012 Add `sessionTypeInstruction` logic in `apps/api/src/services/llm/llm-service.ts` — compute the per-type effort instruction string based on `input.sessionType` and append it to the user prompt when sessionType is `FARTLEK`, `TEMPO_RUN`, or `INTERVAL_RUN` per `plan.md` Key Design Decision 5; no instruction appended for other session types
- [X] T013 [P] Add fallback descriptions for `FARTLEK`, `TEMPO_RUN`, `INTERVAL_RUN` in `getFallbackDescription()` in `apps/api/src/services/queue/description-worker.ts` — each must reference the session type's effort character (e.g., "alternating faster/slower efforts" for fartlek)

**Checkpoint**: Start a new REGULARLY_5K plan; wait for description generation; open a tempo run session in the app and verify the description contains both a conversational analogy and an effort percentage. Open a fartlek session and verify the description differs meaningfully from an easy run.

---

## Phase 5: US4 — Mobile Visual Distinction (Priority: P2)

**Goal**: Quality sessions are visually distinguishable from easy runs in the week detail screen. The 2-day exclusion notice is visible on the plan overview for affected users.

**Independent Test**: Open Week 7 of a REGULARLY_5K plan in the browser — the tempo run row should show 🔥 icon and "Tempo Run" label, with the orange left-border accent. Open plan overview for a 2-day REGULARLY_5K user and confirm the notice banner is visible.

### Mobile Implementation for US4

- [X] T014 [P] Update `apps/mobile/src/screens/plan/WeekDetailScreen.tsx` — add `FARTLEK: '⚡'`, `TEMPO_RUN: '🔥'`, `INTERVAL_RUN: '⏱️'` to `SESSION_ICONS`; add all three to the `RUN_TYPES` set so they receive the orange left-border accent and accentLight background styling
- [X] T015 [P] Update `apps/mobile/src/screens/plan/PlanOverviewScreen.tsx` — render an info banner (same visual style as the "Adding coaching tips…" generating banner) below the plan header when `plan.quality_sessions_excluded === true`, displaying `plan.quality_exclusion_reason` text; store must expose these new fields from the plan response

**Checkpoint**: Open the app in the browser. Navigate to Week 7 of a REGULARLY_5K plan — tempo run row shows 🔥, left-border accent, and "Tempo Run" label. Open plan overview for a 2-day user — exclusion notice banner is visible.

---

## Phase 6: Polish & Observability

- [X] T016 [P] Add structured log event for quality session generation in `apps/api/src/services/plan-generator/algorithm.ts` — emit `{ event: 'quality_session_assigned', sessionType, weekNumber, experienceLevel, planId }` each time `pickQualitySessionType()` returns a non-null value (FR-014)
- [X] T017 [P] Verify quality session completion logging in `apps/api/src/routes/plans/index.ts` — confirm the existing `session_completed` structured log event already includes `sessionType`; if not, add it so TEMPO_RUN/FARTLEK/INTERVAL_RUN completions are logged (FR-015)
- [X] T018 Run all integration tests: `cd apps/api && npm test` — confirm all pass including quality-sessions.test.ts
- [X] T019 Run quickstart.md Scenarios 1–6 end-to-end in the browser and confirm all expected outcomes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS all user story phases
- **Phase 3 (US1+US2)**: Depends on Phase 2 — write tests first, then implement
- **Phase 4 (US3)**: Depends on Phase 2 — can proceed in parallel with Phase 5 once Phase 2 is done
- **Phase 5 (US4)**: Depends on Phase 2 — can proceed in parallel with Phase 4 once Phase 2 is done
- **Phase 6 (Polish)**: Depends on Phases 3–5

### Within Phase 3 (US1+US2)

- T005 (tests) MUST be written and confirmed **failing** before T006–T010 (Constitution Principle III)
- T006 (constants) → T007 (pickQualitySessionType) → T008 (buildWeekSessions) → T009 (duration calc)
- T010 (plan-service notice) can be done in parallel with T006–T009 (different file)

### Parallel Opportunities

- T003 + T004: Both foundational, different files
- T014 + T015: Both mobile UI, different files
- T016 + T017: Both observability, different files
- T013: description-worker.ts fallbacks, independent of T011+T012 in llm-service.ts
- T010 + T006–T009: plan-service.ts vs algorithm.ts — different files, no blocking dependency

---

## Parallel Example: Phase 5 (Mobile UI)

```
# Both mobile tasks are in different files, no dependencies:
Task: "Update SESSION_ICONS and RUN_TYPES in WeekDetailScreen.tsx" (T014)
Task: "Add exclusion notice banner in PlanOverviewScreen.tsx" (T015)
```

---

## Implementation Strategy

### MVP (US1+US2 only — Phases 1–3)

1. Phase 1: Schema migration
2. Phase 2: Foundational types + auto-mark constant
3. Phase 3: Write tests (confirm failing), then implement plan generator
4. **Validate**: Generate a REGULARLY_5K plan, inspect sessions — quality types at correct weeks
5. Ship MVP — experienced runners get varied plans, beginners unaffected

### Full Delivery (add Phases 4–6)

6. Phase 4: LLM descriptions (can start immediately after Phase 2 in parallel with Phase 5)
7. Phase 5: Mobile UI (in parallel with Phase 4)
8. Phase 6: Polish + observability + full test suite
9. Run quickstart.md Scenarios 1–6 end-to-end

---

## Notes

- [P] = different files, no blocking dependencies — safe to parallelize
- Constitution Principle III (TDD): T005 tests MUST be written and confirmed failing before T006–T010
- Quality session types MUST also appear in `RUNNING_SESSION_TYPES` (T004) for auto-mark to work — verify this before testing Scenario 4 in quickstart.md
- The `SessionDetailScreen.tsx` label for quality sessions uses `.replace(/_/g, ' ')` — no changes needed; "TEMPO_RUN" → "TEMPO RUN" automatically
- US4 out-of-scope note: Strides (short accelerations added to easy runs) are explicitly excluded — they require a sub-session data structure not present in the current model
