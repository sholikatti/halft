# Research: Adaptive Feedback Loop

## Decision 1: Explanation copy is templated, not LLM-generated

**Decision**: All adjustment explanations (effort-divergence and pain-signal) are built from fixed, hardcoded string templates with values interpolated in (e.g., week distances, dates). No call to `llm-service.ts` is made for this feature.

**Rationale**: SC-005 requires that 100% of pain-signal explanations avoid diagnostic/clinical terms. That guarantee is only possible with deterministic, reviewed copy — an LLM call could plausibly generate "this sounds like it could be shin splints" under the right prompt drift, which is exactly the failure mode FR-010 exists to prevent. The existing LLM pipeline (`generateSessionDescription`) is appropriate for describing a *planned* workout, where creative variation is a feature; it is the wrong tool for a safety-sensitive, must-never-say-X message. This also makes the adjustment explanations trivially unit-testable against a banned-term list, which an LLM-generated string would not be.

**Alternatives considered**:
- LLM-generated explanation with a banned-term filter applied after generation — rejected. A post-hoc filter that strips or blocks output on match is more complex than just not generating the risk in the first place, and a blocked response still needs a fallback, which is the templated string anyway.

---

## Decision 2: Where to hook the two checks into existing services

**Decision**: Both checks run synchronously, inline, at the end of the existing request handlers that already touch the relevant data — no new queue or job.

- Effort-divergence check: called from `logRun()` in `run-service.ts`, after the existing auto-mark logic, only when the newly logged run has a non-null `effortLabel` and ends up linked to a session (via auto-mark) of type `EASY_RUN` or `LONG_RUN`.
- Pain-signal check: called from `updateSessionCompletion()` in `plan-service.ts`, after the session's `completionStatus`/`skipReason` are persisted, only when `status === 'SKIPPED'` and `skip_reason === 'MINOR_PAIN'`.

**Rationale**: Both triggers are already computed from data these functions just wrote. Piggybacking on the existing request/response cycle avoids introducing a new BullMQ queue (the app already uses BullMQ for description generation and, per spec 004, Strava polling — adding a third queue for a check that runs in milliseconds against a handful of rows is unwarranted complexity). This mirrors how the plan generator's own logging (`quality_session_assigned`) is emitted synchronously inline in `plan-service.ts` today.

**Alternatives considered**:
- A separate BullMQ worker triggered on every run log / skip event — rejected as over-engineering for a check that's a handful of indexed queries; would also add latency/complexity to an MVP feature whose whole value proposition is a fast, visible feedback loop.

---

## Decision 3: Querying "the last two qualifying runs" for effort divergence

**Decision**: Query the runner's `LoggedRun` rows joined to their linked `Session`, ordered by date descending, filtered to `sessionType IN (EASY_RUN, LONG_RUN)` and `effortLabel IS NOT NULL`, take the top 2. If both have `effortLabel = 'HARD'`, the divergence condition is met.

```sql
-- conceptual query, actual implementation via Prisma
SELECT lr.effort_label
FROM logged_run lr
JOIN session s ON s.logged_run_id = lr.id
WHERE lr.user_id = :userId
  AND s.session_type IN ('EASY_RUN', 'LONG_RUN')
  AND lr.effort_label IS NOT NULL
  AND lr.date >= :fourteenDaysAgo
ORDER BY lr.date DESC
LIMIT 2
```

**Rationale**: Runs without a linked session (free-form logs not matched to any planned session) have no `difficultyLabel` to compare against, so they're excluded per FR-001/Edge Cases. Runs without an effort label are excluded per FR-005 — they're "no signal," not "good signal," so they don't reset a streak either; they're just skipped when picking the "last two."

**Alternatives considered**:
- Maintaining a running streak counter on `UserProfile` — rejected. A derived query is simpler, avoids a migration for a mutable counter that could drift from the underlying data, and the volume here (a handful of runs per week) makes computing it fresh each time cheap.

---

## Decision 4: Applying the 10% reduction to a specific future week

**Decision**: "Next eligible week" = the earliest `TrainingWeek` for the active plan where `startDate` is in the future relative to today, `isRecoveryWeek = false`, and `isTaperWeek = false`. The reduction multiplies `totalDistanceKm` by 0.9 (floored at `STARTING_VOLUME_KM[experienceLevel][0]`), and scales every `EASY_RUN`/`LONG_RUN`/`WALK_RUN` session's `targetDistanceKm` (and recalculated `targetDurationMinutes`) in that week by the same 0.9 factor, floored so no single session goes below 1km. Quality and strength sessions in that week are untouched — the reduction targets aerobic volume, not intensity work, consistent with how the plan generator already treats "volume" as an easy/long-run concept (see `algorithm.ts` `easyVolume` calculation).

**Rationale**: The plan is generated in full, up front (`generatePlanSkeleton`) rather than week-by-week, so there's no natural "regenerate the next week" hook — the adjustment has to mutate already-persisted `Session` rows for that one future week. Reusing the same 0.9/floor pattern the generator already uses for taper multipliers keeps the math consistent with existing conventions rather than inventing a new scaling scheme.

**Alternatives considered**:
- Reducing every remaining week in the plan — rejected as overcorrection; the spec (FR-002) and constitution's "no more than ~10% weekly volume increase" precedent both point to a single-week, bounded response, not a wholesale replan.
- Re-running `generatePlanSkeleton()` from the adjusted week forward — rejected for MVP scope; it would need to reconcile already-logged runs and completion statuses against freshly generated sessions, a materially bigger change than mutating one week's target distances.

---

## Decision 5: Converting a quality session to an easy run (pain signal)

**Decision**: Find the runner's earliest `Session` with `sessionType IN (FARTLEK, TEMPO_RUN, INTERVAL_RUN)`, `sessionDate` between today and today+7 days, and `completionStatus = 'INCOMPLETE'`. Update it in place: `sessionType = 'EASY_RUN'`, `title = 'Easy Run'`, `difficultyLabel = 'EASY'`, `targetDistanceKm = null` (consistent with how quality sessions already carry a null distance), `targetDurationMinutes` unchanged (FR-008's "equivalent target duration"), and reset `descriptionStatus = 'PENDING'` so the existing description queue regenerates copy appropriate to an easy run rather than leaving a stale tempo/interval description on a now-easy session.

**Rationale**: Reusing the existing `descriptionStatus`/queue mechanism means no new LLM prompt path is needed — the session just re-enters the same pipeline every other `EASY_RUN` goes through, guaranteeing its description matches its new type without special-casing the LLM service for this feature.

**Alternatives considered**:
- Leaving `sessionType` as the original quality type but flagging it "skip if you want" — rejected; it doesn't satisfy FR-008's requirement to actually convert the session, and would keep showing a tempo/interval description that no longer matches what's being asked of the runner.

---

## Decision 6: Cooldown enforcement

**Decision**: Before applying either adjustment, query for an existing `AdaptiveAdjustment` row for the same `planId` and matching `triggerType` (`EFFORT_DIVERGENCE` or `PAIN_SIGNAL`) with `createdAt >= now - 14 days`. If one exists, skip the adjustment entirely (no new record, no plan change) — the underlying skip/run-log event itself is still saved normally.

**Rationale**: A simple existence query against an indexed `(planId, triggerType, createdAt)` column is sufficient; no separate "cooldown state" table or cron cleanup needed. This directly satisfies FR-004 and FR-008's independent-cooldown requirement (Decision matches Clarifications Session 2026-07-01).

---

## Decision 7: Skip reason values and storage

**Decision**: Add a `SkipReason` enum (`BUSY`, `FATIGUED`, `MINOR_PAIN`, `NOT_MOTIVATED`) and a nullable `skipReason` column directly on `Session`, rather than a separate table. The mobile copy maps these to "Busy" / "Tired" / "Minor ache or pain" / "Not feeling it" respectively.

**Rationale**: A skip reason is a 1:1 attribute of a single completion event on a single session — there's no need for a join table. This mirrors how `effortLabel` already lives directly on `LoggedRun` rather than in a separate table.
