# Research: Progress Dashboard

## Decision 1: No new backend — pure client-side aggregation

**Decision**: This feature adds zero new API endpoints, zero new database schema, and zero new network requests. Every stat is computed from data the app already fetches: `run-store.ts`'s `runs` array (populated by `LogNavigator`'s existing `GET /runs` call) and `plan-store.ts`'s `plan.weeks` array (populated by `PlanOverviewScreen`/`HomeScreen`'s existing `GET /plans/current` call, which already includes each week's `completion_summary` and `total_distance_km`).

**Rationale**: Every number this feature needs already exists in memory on the client by the time a runner would open a Progress view — `total_distance_km` per week, `completion_summary.completed_sessions`/`active_sessions` per week (added for the Plan Overview's per-week progress bar), and `distance_km`/`pace_per_km`/`date` per logged run. Building a `GET /stats` endpoint would mean re-deriving, server-side, exactly what the client can already compute from data it holds — that's duplicated logic for no capability gain, and it's the kind of complexity the constitution's "no complexity without clear benefit" spirit argues against. Contrast with spec 005, where the *coach's decisions* had to live server-side (they mutate the plan and must be traceable/auditable) — this feature only *displays* data, so there's no equivalent need to centralize it.

**Alternatives considered**:
- A `GET /plans/current/stats` endpoint returning pre-aggregated numbers — rejected. It would need the same inputs (runs + plan weeks) the client already has, and would need to stay in sync with any future change to completion-rate or streak logic in two places instead of one.
- Computing stats in a background job and caching them — rejected as unwarranted for numbers this cheap to compute (a handful of weeks, a handful of runs) on every screen open.

---

## Decision 2: "Elapsed week" definition and where distance bucketing happens

**Decision**: A week is "elapsed" when `week.endDate < today` (strict — the current in-progress week, where `startDate <= today <= endDate`, is excluded per FR-003). For each elapsed week, "actual logged distance" is the sum of every run in the run-store whose `date` falls within `[week.startDate, week.endDate]` inclusive, regardless of whether that run is linked to a session.

**Rationale**: This mirrors exactly how the existing Home/Plan screens already compute "is this the current week" (`today >= week.startDate && today <= week.endDate`, see `HomeScreen.tsx`'s `findTodaySession`) — reusing the same date-range logic keeps this feature consistent with patterns already in the codebase rather than inventing a new one.

**Where it runs**: A new pure-function module, `apps/mobile/src/utils/progress-stats.ts`, takes `(weeks: TrainingWeek[], runs: LoggedRun[], planStartDate: string)` and returns the derived stats object. Keeping this logic in plain functions (not inline in a component) makes it unit-testable without rendering React Native, matching how `plan-generator/algorithm.ts` on the backend is a pure function tested directly in `tests/unit/`.

---

## Decision 3: Excluding pre-plan runs from the weekly comparison (FR-009)

**Decision**: Any run whose `date` is earlier than the current plan's `startDate` is excluded from the per-week planned-vs-actual comparison (User Story 1) and from the elapsed-week completion/streak math (which is plan-week-scoped anyway), but is still included in a separate, simple lifetime total ("all-time distance logged") if the UI chooses to show one.

**Rationale**: After a race-date change, `updateRaceDate()` archives the old plan and calls `createPlan()` again — the new plan's `weeks` start counting from week 1 again, with a new `startDate`. Without this exclusion, a run logged three days before a plan regeneration could get bucketed into the new plan's "week 1" purely by date-range coincidence, comparing it against a planned distance it was never logged against.

---

## Decision 4: Pace trend — window, ordering, and internal comparison

**Decision**: Take the 10 most recent runs (already sorted `date desc` by the existing `GET /runs` response), reverse to chronological order for display, and convert each run's `pace_per_km` string (`"m:ss"` format, e.g. `"5:42"`) to total seconds internally for any comparison/sorting, while still displaying the original formatted string to the runner.

```typescript
// apps/mobile/src/utils/progress-stats.ts
function paceStringToSeconds(pace: string): number {
  const [min, sec] = pace.split(':').map(Number)
  return min * 60 + sec
}
```

**Rationale**: `run-service.ts` already formats pace as `"m:ss"` (see `formatPace()`); re-deriving seconds from `distance_km`/`duration_minutes` client-side would duplicate that formatting logic and risk drifting from the backend's rounding behavior. Parsing the already-formatted string back to seconds only for internal ordering keeps a single source of truth for the format while still allowing numeric comparison (e.g., for a future "getting faster" indicator).

---

## Decision 5: Completion rate and streak — reusing `completion_summary`

**Decision**: Both the overall completion rate (US3) and the consistency streak (US4) are computed purely from each elapsed week's existing `completionSummary` (`completed_sessions`, `active_sessions`) — no need to inspect individual sessions.

```typescript
// Completion rate
const elapsed = weeks.filter(isElapsed)
const totalCompleted = elapsed.reduce((sum, w) => sum + (w.completionSummary?.completed_sessions ?? 0), 0)
const totalActive = elapsed.reduce((sum, w) => sum + (w.completionSummary?.active_sessions ?? 0), 0)
const completionRate = totalActive > 0 ? totalCompleted / totalActive : null

// Streak (80% threshold, most-recent elapsed week backward)
function computeStreak(elapsedWeeksMostRecentFirst: TrainingWeek[]): number {
  let streak = 0
  for (const week of elapsedWeeksMostRecentFirst) {
    const summary = week.completionSummary
    if (!summary || summary.active_sessions === 0) break
    const rate = summary.completed_sessions / summary.active_sessions
    if (rate >= 0.8) streak++
    else break
  }
  return streak
}
```

**Rationale**: `completion_summary` was added to the week response in spec 002/003 specifically so screens wouldn't need to re-derive completion counts from raw session lists — this feature is simply the second consumer of that same field, at a rolled-up-across-weeks granularity instead of per-week.

**Alternatives considered**:
- Iterating individual `session.completion_status` values instead of using the week-level summary — rejected as redundant; the summary already exists and is guaranteed consistent with it (both computed by the same `formatWeekResponse()` on the backend).

---

## Decision 6: Placement — toggle inside the existing Log tab

**Decision**: `LogNavigator.tsx` gains a small segmented control ("History" / "Progress") above its existing content, toggling between the current `RunLogScreen` and a new `ProgressScreen`. `RootNavigator.tsx`'s 3-item bottom tab bar (Home / Plan / Log) is unchanged.

**Rationale**: Progress is conceptually "another view of your run log," not a fourth top-level destination — placing it as a toggle inside the tab that already owns run data avoids growing the tab bar and matches how `PlanNavigator` already handles multiple sub-screens (`overview` / `week` / `session` / `adjustments`) within a single tab.
