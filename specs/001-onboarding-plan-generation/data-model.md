# Data Model: Onboarding & Personalized Half-Marathon Plan Generation

**Feature**: 001-onboarding-plan-generation
**Date**: 2026-06-25

---

## Entities

### User

Represents an authenticated account. Authentication is a prerequisite; this entity is assumed
to exist before onboarding begins.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| email | string | unique, not null |
| created_at | timestamp | not null, default now() |

---

### UserProfile

Stores the user's onboarding answers. Created on onboarding completion. One-to-one with User.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| user_id | UUID | FK → User.id, unique, not null |
| experience_level | enum | `NEVER` / `OCCASIONALLY` / `REGULARLY_5K`, not null |
| available_days_per_week | integer | 2–7, not null |
| goal_race_date | date | not null, must be ≥ 10 weeks from created_at |
| strength_trains | boolean | not null |
| strength_days_per_week | integer | 0–7, nullable (null when strength_trains = false) |
| created_at | timestamp | not null, default now() |

**Validation rules**:
- `goal_race_date` must be at least 70 days (10 weeks) after the date the profile is created.
- `strength_days_per_week` must be null when `strength_trains = false`.
- `available_days_per_week` minimum 2 (below 2 cannot support a safe half-marathon plan).

---

### OnboardingState

Tracks progress through the onboarding flow. Enables resume on app re-open. Created when a
user starts onboarding. Deleted or archived on completion.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| user_id | UUID | FK → User.id, unique, not null |
| current_step | integer | 1–5 (step index), not null |
| answers | jsonb | partial answers collected so far, not null, default `{}` |
| completed_at | timestamp | nullable, set on onboarding completion |
| updated_at | timestamp | not null, updated on each step save |

**Onboarding steps** (in order):
1. Experience level
2. Available days per week
3. Strength training status
4. Strength training frequency (conditional — only shown if step 3 = yes)
5. Goal race date

---

### TrainingPlan

The full personalized schedule from plan creation to race day. One user has at most one active
plan at a time.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| user_id | UUID | FK → User.id, not null |
| status | enum | `GENERATING` / `ACTIVE` / `COMPLETED` / `ARCHIVED`, default `GENERATING` |
| start_date | date | not null |
| race_date | date | not null |
| total_weeks | integer | not null, ≥ 10 |
| experience_level | enum | snapshot of UserProfile.experience_level at generation time |
| created_at | timestamp | not null, default now() |

**State transitions**:
- `GENERATING` → `ACTIVE` (once all sessions are persisted and LLM descriptions are complete)
- `ACTIVE` → `COMPLETED` (after race_date passes or user marks complete)
- `ACTIVE` → `ARCHIVED` (if user regenerates a new plan)

---

### TrainingWeek

A 7-day block within a plan. Ordered by week_number.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| plan_id | UUID | FK → TrainingPlan.id, not null |
| week_number | integer | 1-based, not null |
| start_date | date | not null |
| end_date | date | not null (= start_date + 6 days) |
| total_distance_km | decimal(5,2) | not null |
| is_recovery_week | boolean | not null, default false |
| is_taper_week | boolean | not null, default false |

---

### Session

A single training unit within a week. Ordered by day_of_week within its week.

| Field | Type | Constraints |
|-------|------|-------------|
| id | UUID | PK, generated |
| week_id | UUID | FK → TrainingWeek.id, not null |
| day_of_week | integer | 1 (Mon) – 7 (Sun), not null |
| session_type | enum | `WALK_RUN` / `EASY_RUN` / `LONG_RUN` / `STRENGTH` / `REST`, not null |
| title | string | not null (e.g., "Easy Run", "Long Run", "Rest Day") |
| description | text | nullable — populated async by LLM |
| coaching_tip | text | nullable — populated async by LLM |
| target_duration_minutes | integer | nullable (null for REST) |
| target_distance_km | decimal(5,2) | nullable (null for STRENGTH and REST) |
| exercises | jsonb | nullable — array of exercise objects for STRENGTH sessions |
| difficulty_label | enum | `EASY` / `MODERATE` / `HARD`, nullable (null for REST) |
| description_status | enum | `PENDING` / `READY` / `FAILED`, not null, default `PENDING` |
| created_at | timestamp | not null, default now() |

**Exercise object structure** (within `exercises` jsonb array):
```json
{
  "name": "Glute Bridge",
  "sets": 3,
  "reps": 12,
  "notes": "Keep hips level throughout"
}
```

**Validation rules**:
- `target_duration_minutes` and `target_distance_km` must be null when `session_type = REST`.
- `exercises` must be a non-empty array when `session_type = STRENGTH`.
- `description_status` tracks async LLM enrichment state per session.

---

## Relationships

```
User
 └── UserProfile (1:1)
 └── OnboardingState (1:1, exists only during onboarding)
 └── TrainingPlan (1:many, at most one ACTIVE at a time)
       └── TrainingWeek (1:many, ordered by week_number)
             └── Session (1:many, ordered by day_of_week)
```

---

## Key Indexes

- `UserProfile.user_id` — unique index (enforces 1:1)
- `OnboardingState.user_id` — unique index (one active onboarding per user)
- `TrainingPlan(user_id, status)` — for querying a user's active plan
- `TrainingWeek(plan_id, week_number)` — for ordered week retrieval
- `Session(week_id, day_of_week)` — for ordered session retrieval within a week
- `Session.description_status` — for the background queue worker to find pending sessions
