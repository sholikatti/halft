# Tasks: Progress Dashboard

**Feature**: 006-progress-dashboard
**Generated**: 2026-07-04

## Phase 1 — Tests (TDD)

- [X] T1.1: Write failing unit tests for `isElapsed` helper
- [X] T1.2: Write failing unit tests for `paceStringToSeconds` helper
- [X] T1.3: Write failing unit tests for `computeStreak` helper
- [X] T1.4: Write failing unit tests for `computeProgressStats` (weekly distance bucketing, pre-plan exclusion, pace trend window, completion rate, empty state)

## Phase 2 — Stats Utility

- [X] T2.1: Implement `progress-stats.ts` with all types and `computeProgressStats()`
- [X] T2.2: Verify all Phase 1 tests pass (26/26)

## Phase 3 — Screen

- [X] T3.1: Build `ProgressScreen.tsx` (empty state, weekly distance list, pace trend, completion rate, streak)

## Phase 4 — Navigation

- [X] T4.1: Add History/Progress toggle to `LogNavigator.tsx`; render `ProgressScreen` when selected

## Phase 5 — Polish

- [X] T5.1: Confirm zero new network requests (SC-006), verify TypeScript clean (0 errors)
