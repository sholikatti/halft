# Data Model: Progress Dashboard

## Schema Changes

**None.** This feature introduces no new Prisma models, enums, or columns, and requires no migration. See `research.md` Decision 1.

## API Response Changes

**None.** `GET /api/v1/runs` and `GET /api/v1/plans/current` are used exactly as they exist today. No fields are added, removed, or reshaped.

## New Client-Side Types

`apps/mobile/src/utils/progress-stats.ts` (new file) exports pure functions and their supporting types — no Zustand store changes needed, since this feature only *derives* from `plan-store.ts` and `run-store.ts`, it doesn't need to persist anything of its own.

```typescript
export interface WeeklyDistancePoint {
  weekId: string
  weekNumber: number
  label: string              // "Week 4", "Recovery", "Taper", "Race Week"
  plannedKm: number
  actualKm: number
  isRecoveryWeek: boolean
  isTaperWeek: boolean
}

export interface PaceTrendPoint {
  runId: string
  date: string
  pacePerKm: string           // original "m:ss" string, for display
  paceSeconds: number          // parsed, for comparison/sorting only
}

export interface ProgressStats {
  weeklyDistance: WeeklyDistancePoint[]     // elapsed weeks only, oldest first
  paceTrend: PaceTrendPoint[]               // most recent 10 runs, oldest first
  completionRate: number | null             // null when zero elapsed weeks
  streakWeeks: number                        // 0 when fewer than 1 elapsed week
  totalRunsLogged: number
  totalDistanceAllTimeKm: number
  hasAnyRuns: boolean                        // drives the empty state (FR-007)
}

export function computeProgressStats(
  weeks: TrainingWeek[],       // from plan-store.ts, already-loaded plan
  runs: LoggedRun[],           // from run-store.ts, already-loaded runs
  planStartDate: string
): ProgressStats
```

`computeProgressStats()` is a single pure function taking data already present in the two existing stores and returning everything the new screen needs to render — no side effects, no async, fully unit-testable in isolation (see `plan.md` for the corresponding test file).

## Existing Types Reused (no changes needed)

| Type / Field | Source | Used for |
|---|---|---|
| `TrainingWeek.totalDistanceKm` | `plan-store.ts` | Planned distance per week (US1) |
| `TrainingWeek.startDate` / `endDate` | `plan-store.ts` | Elapsed-week determination (FR-003), run-to-week bucketing |
| `TrainingWeek.isRecoveryWeek` / `isTaperWeek` | `plan-store.ts` | Visual labeling (FR-002) |
| `TrainingWeek.completionSummary` | `plan-store.ts` | Completion rate (US3) and streak (US4) |
| `LoggedRun.date`, `distanceKm`, `pacePerKm` | `run-store.ts` | Weekly actual distance (US1), pace trend (US2) |
| `TrainingPlan.startDate` | `plan-store.ts` | Excluding pre-plan runs (FR-009) |
