# Research: Quality Run Types

## Decision 1: Where to inject quality session logic in the plan generator

**Decision**: Add a `pickQualitySessionType()` helper inside `buildWeekSessions()` in `algorithm.ts`, called after the long-run slot is assigned but before remaining run days are filled with easy runs.

**Rationale**: The session assignment loop in `buildWeekSessions()` already iterates over available run days in priority order. The long run is always assigned first (day ≥5). The next available run day becomes the quality session slot. This minimises the change surface — no new loop or restructuring needed.

**How it works**:
```
For each run day after the long run:
  If weekNumber is in quality phase AND not recovery AND not (REGULARLY_5K + 2-day user):
    Assign quality session type (FARTLEK / TEMPO_RUN / INTERVAL_RUN per phase)
  Else:
    Assign EASY_RUN (existing behaviour)
```

**Alternatives considered**:
- Separate post-pass that replaces an EASY_RUN after session assignment — rejected because it requires a second loop over sessions and risks accidentally replacing sessions in recovery weeks.

---

## Decision 2: Quality session phase thresholds (week number formula)

**Decision**: Use percentage-of-plan thresholds so the logic scales to any plan length:

| Session Type | Starts at | Formula (16-week example) |
|---|---|---|
| FARTLEK | 31% into plan | `ceil(totalWeeks * 0.31)` = week 5 |
| TEMPO_RUN | 56% into plan | `ceil(totalWeeks * 0.56)` = week 9 |
| INTERVAL_RUN | 81% into plan | `ceil(totalWeeks * 0.81)` = week 13 |
| TEMPO_RUN (taper) | Last 2 weeks | Replaces interval; shortened by 40% |

For plans shorter than 6 weeks: quality sessions are skipped entirely (too short to build base first).

**Rationale**: Percentage-based thresholds are the standard approach in running periodisation literature. The 4-week base phase (31% of 13 weeks minimum plan) is the minimum before introducing quality work safely. Fixed week numbers (week 5, 9, 13) would break for plans shorter than 16 weeks.

**Alternatives considered**:
- Fixed week numbers regardless of plan length — rejected because it produces nonsensical plans for short plans (e.g., intervals in week 4 of a 6-week plan).

---

## Decision 3: LLM prompt update strategy for quality sessions

**Decision**: Keep a single system prompt but update it to be experience-level-aware. Add a `sessionTypeInstruction` field to the user prompt template that fires only for quality session types, providing effort communication guidelines (qualitative cue + effort %) per FR-008.

**Current system prompt says**: "plain-language running coach for beginner runners"

**Updated system prompt**: "plain-language running coach for runners at various experience levels, from first-timers to regular 5K runners."

**Quality session type instruction appended to user prompt**:
- FARTLEK: "This is a fartlek (speed play) session. Communicate effort as: a conversational analogy (e.g., 'you should be breathing harder but able to say a few words') AND an approximate effort percentage (e.g., 'around 70–80% of your maximum effort'). Describe alternating faster/slower efforts, not a sustained pace."
- TEMPO_RUN: "This is a tempo run. Communicate effort as: a conversational analogy (e.g., 'you can say a few words but not hold a full sentence') AND an approximate effort percentage (e.g., 'around 80–85% of your maximum effort'). Describe a sustained comfortably-hard effort for the full duration."
- INTERVAL_RUN: "This is an interval session. Communicate effort as: a conversational analogy (e.g., 'you should be breathing hard and only able to count to three') AND an approximate effort percentage (e.g., 'around 90–95% of your maximum effort'). Specify the number of repetitions and recovery period in the description."

**Rationale**: The session type is already passed as part of `SessionDescriptionInput`. Adding a computed `sessionTypeInstruction` string to the user prompt is the minimal change that unlocks type-specific guidance without restructuring the LLM service.

**Alternatives considered**:
- Separate system prompts per session type — rejected as over-engineering; the model can handle session-type instructions within a single user prompt.
- Hardcoded descriptions for quality sessions (no LLM) — rejected because the existing AI-generated descriptions for easy runs are already in use; consistency requires the same pipeline.

---

## Decision 4: Auto-mark eligibility for quality sessions

**Decision**: Add FARTLEK, TEMPO_RUN, and INTERVAL_RUN to the inline session type array in `logRun()` in `run-service.ts`. Extract to a named constant `RUNNING_SESSION_TYPES` to avoid the array being silently out of sync in future.

**Current code**: `sessionType: { in: ['WALK_RUN', 'EASY_RUN', 'LONG_RUN'] }` (inline at line 61)

**Updated**: Extract to `const RUNNING_SESSION_TYPES = ['WALK_RUN', 'EASY_RUN', 'LONG_RUN', 'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] as const` and reference in query.

**Rationale**: Quality sessions are runs. A user who logs a run on their fartlek day should have that session auto-marked just like an easy run. Not including them would break the core auto-mark feature for REGULARLY_5K users.

---

## Decision 5: 2-day exclusion notice — where to surface it

**Decision**: `formatPlanResponse()` in `plan-service.ts` adds two new optional fields to the plan object: `quality_sessions_excluded: boolean` and `quality_exclusion_reason: string | null`. The mobile `PlanOverviewScreen` reads these and renders an inline notice banner (similar to the "Adding coaching tips..." generating banner).

**Rationale**: The mobile app does not independently access the user profile during plan rendering — it uses the plan response. Putting the flag in the API response is the single source of truth and avoids a second API call to fetch profile data.

**Alternatives considered**:
- Derive from available_days_per_week stored in the plan-store — rejected because the plan store doesn't currently hold profile attributes, adding them just for this notice is scope creep.

---

## Decision 6: New SessionType enum values — migration safety

**Decision**: Add FARTLEK, TEMPO_RUN, INTERVAL_RUN to the `SessionType` enum in `schema.prisma` and generate a migration with `npx prisma migrate dev --name add_quality_session_types`. No backfill needed — existing Session rows use existing enum values; new values are only assigned by the updated plan generator going forward.

**Rationale**: PostgreSQL enums can have new values added with `ALTER TYPE ... ADD VALUE` without locking the table or requiring a full migration. Prisma generates this correctly for `enum` additions. No data migration is needed because no existing row should have these new values.
