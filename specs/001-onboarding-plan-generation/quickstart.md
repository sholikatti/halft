# Quickstart Validation Guide: Onboarding & Plan Generation

**Feature**: 001-onboarding-plan-generation
**Date**: 2026-06-25

This guide describes how to validate that the feature works end-to-end once implemented.
It is not an implementation guide. See data-model.md and contracts/api-contracts.md for
schema and endpoint details.

---

## Prerequisites

- API server running locally (`apps/api`)
- PostgreSQL database running with migrations applied
- Redis running (for BullMQ session description queue)
- Valid Anthropic API key set in environment
- A registered test user account (email + password)
- An HTTP client (e.g., curl, Postman, or the mobile app in development mode)

---

## Scenario 1: Complete onboarding as a never-run beginner (P1 — Core Flow)

**Goal**: Verify a new user can complete all onboarding steps and receive a generated plan.

**Steps**:

1. Authenticate and obtain a bearer token for a fresh user account.

2. Start onboarding:
   ```
   POST /api/v1/onboarding/start
   ```
   Expect: `200` with `current_step: 1`, `answers: {}`

3. Submit each onboarding step in order:
   - Step 1: `{ "step": 1, "answer": { "experience_level": "NEVER" } }`
   - Step 2: `{ "step": 2, "answer": { "available_days_per_week": 4 } }`
   - Step 3: `{ "step": 3, "answer": { "strength_trains": false } }`
   - Step 4: (skipped — step 3 was false)
   - Step 5: `{ "step": 5, "answer": { "goal_race_date": "<date ~20 weeks from today>" } }`

   Each step: `PATCH /api/v1/onboarding/progress`, expect `200`.

4. Complete onboarding:
   ```
   POST /api/v1/onboarding/complete
   ```
   Expect: `202` with a plan containing 20 weeks, `status: "GENERATING"`, and sessions
   with `description_status: "PENDING"`.

5. Poll for plan readiness:
   ```
   GET /api/v1/plans/current
   ```
   Poll every 3 seconds. Expect `status` to change to `"ACTIVE"` within ~60 seconds.
   All sessions should have non-null `description` and `coaching_tip` fields.

**Pass criteria**:
- Plan has exactly 20 weeks (±1 for calendar alignment)
- Week 1 sessions are `WALK_RUN` type (not `EASY_RUN`)
- Week 1 total distance is 8–10 km
- No week exceeds the previous week's volume by more than 10% (check weeks 1–3)
- At least 1–2 `STRENGTH` sessions appear in week 1
- All sessions have non-null `description` after polling completes

---

## Scenario 2: Strength training user — plan differs (P2 — Strength Integration)

**Goal**: Verify that a user who already strength trains 3 days/week receives a plan without
added strength sessions.

**Steps**: Same as Scenario 1, but:
- Step 3: `{ "strength_trains": true }`
- Step 4: `{ "strength_days_per_week": 3 }`

**Pass criteria**:
- No `STRENGTH` sessions appear in the generated plan
- Plan contains a note or description acknowledging the user's existing routine (visible in
  week 1 or plan overview)

---

## Scenario 3: Race date too soon — blocked (Edge Case)

**Goal**: Verify the 10-week minimum guard works.

**Steps**:
- Complete steps 1–4 normally
- Step 5: `{ "goal_race_date": "<date 6 weeks from today>" }`

**Pass criteria**:
- `PATCH /api/v1/onboarding/progress` returns `400 RACE_DATE_TOO_SOON`
- No plan is generated

---

## Scenario 4: Onboarding resume after interruption (P1 — Resume Flow)

**Goal**: Verify that partial onboarding progress is saved and resumable.

**Steps**:
1. Complete steps 1 and 2 via `PATCH /api/v1/onboarding/progress`
2. Make a new `GET /api/v1/onboarding/start` (or equivalent check for existing state)
3. Expect: `current_step: 3`, `answers` contains step 1 and 2 responses

**Pass criteria**:
- Previously submitted answers are present
- User can continue from step 3 without re-answering steps 1–2

---

## Scenario 5: Plan browsing (P3 — Plan Readability)

**Goal**: Verify week and session detail endpoints return complete, readable data.

**Steps** (after Scenario 1 is complete):
1. `GET /api/v1/plans/current` — note a `week_id` from week 1
2. `GET /api/v1/plans/:plan_id/weeks/:week_id` — verify week data
3. Note a `session_id` from a `STRENGTH` session in week 1
4. `GET /api/v1/sessions/:session_id` — verify exercises array is non-empty and descriptions
   are populated

**Pass criteria**:
- Each exercise has `name`, `sets`, `reps`, and `notes`
- `description` and `coaching_tip` are present and use plain, jargon-free language
- Session `difficulty_label` is set (`EASY`, `MODERATE`, or `HARD`)
