# Data Model: Run Tracking, Plan Completion & UI Redesign

## New Model: LoggedRun

Represents a run the user has completed and manually recorded.

| Field | Type | Constraints | Notes |
|---|---|---|---|
| id | String (UUID) | PK | Auto-generated |
| userId | String | FK → User.id, indexed | Owner of the run |
| date | DateTime | NOT NULL | Calendar date of the run (stored as midnight UTC; only the date portion is used for matching) |
| distanceKm | Decimal(5,2) | NOT NULL, > 0 | Distance in kilometres |
| durationMinutes | Int | NOT NULL, > 0 | Total duration in minutes |
| effortLabel | DifficultyLabel? | nullable | Reuses existing enum: EASY / MODERATE / HARD |
| notes | String? | nullable, max 500 chars | Free-text runner notes |
| createdAt | DateTime | default now() | Record creation timestamp |

**Indexes**: `(userId, date)` — supports reverse-chronological list and date-based auto-match lookup.

**Derived (not stored)**: pace per km = `durationMinutes / distanceKm`; pace per mile = `durationMinutes / (distanceKm * 0.621371)`. Computed at response-format time.

---

## Changes to Existing Model: Session

Two fields added to the existing `Session` model.

| New Field | Type | Constraints | Notes |
|---|---|---|---|
| sessionDate | DateTime | NOT NULL | Concrete calendar date of the session. Set at plan-generation time as `week.startDate + (dayOfWeek - 1) days`. Enables direct date-based lookup. |
| completionStatus | CompletionStatus | NOT NULL, default INCOMPLETE | Current state of this session. |
| loggedRunId | String? | FK → LoggedRun.id, SET NULL on delete, nullable | Set when auto-marked via a logged run. Null for manual completions and incomplete sessions. |

**New enum: CompletionStatus**
```
INCOMPLETE    — not yet done (default)
COMPLETE_MANUAL — user tapped "Mark done" without logging a run
COMPLETE_AUTO   — auto-marked when a LoggedRun was saved on sessionDate
SKIPPED         — user explicitly skipped this session
```

**Index added**: `(sessionDate)` on Session — supports the auto-match query: find sessions where `sessionDate = loggedRun.date AND completionStatus = INCOMPLETE AND sessionType IN (WALK_RUN, EASY_RUN, LONG_RUN)`.

---

## State Transitions: Session.completionStatus

```
INCOMPLETE ──► COMPLETE_MANUAL   (user taps "Mark done")
INCOMPLETE ──► COMPLETE_AUTO     (LoggedRun saved on matching sessionDate)
INCOMPLETE ──► SKIPPED           (user taps "Skip")
COMPLETE_AUTO ──► INCOMPLETE     (linked LoggedRun deleted)
COMPLETE_MANUAL ──► INCOMPLETE   (user un-marks — future nice-to-have, not P1)
SKIPPED ──► INCOMPLETE           (user un-skips — future nice-to-have, not P1)
```

For MVP (P1): only the forward transitions are required. Reverting COMPLETE_AUTO on run deletion is required (FR-009).

---

## Relationships Summary

```
User
 ├── TrainingPlan[]
 │    └── TrainingWeek[]
 │         └── Session[]  (+ sessionDate, completionStatus, loggedRunId?)
 └── LoggedRun[]          (new)
          ↑
     Session.loggedRunId? ─────────────────────────────────────┘
```

A `LoggedRun` can be linked to zero or one `Session` (via `Session.loggedRunId`). One `Session` can be linked to zero or one `LoggedRun`. The relationship is maintained from the Session side (FK on Session, not on LoggedRun) so that deleting a LoggedRun automatically sets `Session.loggedRunId = NULL` via `onDelete: SetNull`.

---

## Validation Rules

**LoggedRun**
- `date` must not be in the future (server-side validation)
- `distanceKm` must be > 0 and ≤ 200 (reasonable marathon-plus upper bound)
- `durationMinutes` must be > 0 and ≤ 1440 (24 hours)
- `notes` max 500 characters

**Session (on completion)**
- Only `sessionType` in `[WALK_RUN, EASY_RUN, LONG_RUN]` is eligible for auto-mark (FR-010)
- Only the first INCOMPLETE matching session on a given date is auto-marked (spec edge case)
