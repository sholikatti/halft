# API Contracts: Onboarding & Plan Generation

**Feature**: 001-onboarding-plan-generation
**Date**: 2026-06-25
**Base URL**: `/api/v1`

All endpoints require a valid `Authorization: Bearer <token>` header.
All responses use `Content-Type: application/json`.
Error responses follow: `{ "error": { "code": string, "message": string } }`

---

## Onboarding

### POST /onboarding/start

Initializes an onboarding session for the authenticated user. Idempotent — if an incomplete
OnboardingState already exists, returns it.

**Request**: (no body)

**Response 200**:
```json
{
  "onboarding_id": "uuid",
  "current_step": 1,
  "total_steps": 5,
  "answers": {}
}
```

**Errors**:
- `409 ONBOARDING_ALREADY_COMPLETE` — user has already completed onboarding

---

### PATCH /onboarding/progress

Saves progress for one or more completed steps. Steps must be saved in order.

**Request**:
```json
{
  "step": 1,
  "answer": {
    "experience_level": "NEVER" | "OCCASIONALLY" | "REGULARLY_5K"
  }
}
```

Step answer schemas by step number:
- Step 1: `{ "experience_level": "NEVER" | "OCCASIONALLY" | "REGULARLY_5K" }`
- Step 2: `{ "available_days_per_week": 2–7 }`
- Step 3: `{ "strength_trains": boolean }`
- Step 4: `{ "strength_days_per_week": 1–7 }` (only valid if step 3 answer was `true`)
- Step 5: `{ "goal_race_date": "YYYY-MM-DD" }` (must be ≥ 70 days from today)

**Response 200**:
```json
{
  "current_step": 2,
  "total_steps": 5,
  "answers": { "experience_level": "NEVER" }
}
```

**Errors**:
- `400 INVALID_ANSWER` — answer fails validation for the given step
- `400 STEP_OUT_OF_ORDER` — step submitted before previous step is complete
- `400 RACE_DATE_TOO_SOON` — goal_race_date is fewer than 10 weeks from today
- `404 ONBOARDING_NOT_FOUND` — no active onboarding session for this user

---

### POST /onboarding/complete

Submits the final step and triggers plan generation. Returns the structural plan immediately;
session descriptions are populated asynchronously.

**Request**: (no body — all answers must already be saved via PATCH /onboarding/progress)

**Response 202**:
```json
{
  "plan_id": "uuid",
  "status": "GENERATING",
  "total_weeks": 16,
  "start_date": "2026-06-25",
  "race_date": "2026-10-11",
  "weeks": [
    {
      "week_id": "uuid",
      "week_number": 1,
      "start_date": "2026-06-25",
      "end_date": "2026-07-01",
      "total_distance_km": 16.5,
      "is_recovery_week": false,
      "is_taper_week": false,
      "sessions": [
        {
          "session_id": "uuid",
          "day_of_week": 1,
          "session_type": "WALK_RUN",
          "title": "Walk/Run Intervals",
          "description": null,
          "coaching_tip": null,
          "target_duration_minutes": 25,
          "target_distance_km": null,
          "exercises": null,
          "difficulty_label": "EASY",
          "description_status": "PENDING"
        }
      ]
    }
  ]
}
```

**Errors**:
- `400 ONBOARDING_INCOMPLETE` — not all required steps are saved
- `409 PLAN_ALREADY_EXISTS` — user already has an active plan

---

## Plans

### GET /plans/current

Returns the authenticated user's active training plan with all weeks and sessions. Sessions
with `description_status: "PENDING"` have null descriptions — clients should poll until READY.

**Response 200**: Same shape as POST /onboarding/complete response, with `status` field
reflecting current plan status (`GENERATING` | `ACTIVE`).

**Errors**:
- `404 NO_ACTIVE_PLAN` — user has no active plan

---

### GET /plans/:plan_id/weeks/:week_id

Returns a single week with its sessions. Useful for deep-linking to a specific week.

**Response 200**:
```json
{
  "week_id": "uuid",
  "week_number": 3,
  "start_date": "2026-07-09",
  "end_date": "2026-07-15",
  "total_distance_km": 19.8,
  "is_recovery_week": false,
  "is_taper_week": false,
  "sessions": [ ... ]
}
```

**Errors**:
- `403 FORBIDDEN` — week does not belong to the requesting user's plan
- `404 NOT_FOUND` — week_id not found

---

### GET /sessions/:session_id

Returns full detail for a single session including exercises (for strength sessions).

**Response 200**:
```json
{
  "session_id": "uuid",
  "week_number": 3,
  "day_of_week": 2,
  "session_type": "STRENGTH",
  "title": "Strength Training",
  "description": "A focused bodyweight session targeting your running muscles...",
  "coaching_tip": "Move through each exercise slowly and with control...",
  "target_duration_minutes": 30,
  "target_distance_km": null,
  "exercises": [
    { "name": "Glute Bridge", "sets": 3, "reps": 12, "notes": "Keep hips level" },
    { "name": "Single-Leg Deadlift", "sets": 3, "reps": 10, "notes": "Use a wall for balance" }
  ],
  "difficulty_label": "MODERATE",
  "description_status": "READY"
}
```

**Errors**:
- `403 FORBIDDEN` — session does not belong to the requesting user's plan
- `404 NOT_FOUND` — session_id not found

---

## Plan Status Polling

Clients poll `GET /plans/current` until `status` changes from `GENERATING` to `ACTIVE`,
indicating all session descriptions have been populated by the background worker.

Recommended polling interval: 3 seconds. Timeout after 2 minutes (description generation
for a full plan should complete well within 60 seconds in practice).
