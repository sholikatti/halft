# Feature Specification: Progress Dashboard

**Feature Branch**: `006-progress-dashboard`

**Created**: 2026-07-02

**Status**: Draft

**Input**: User description: "Runners can log runs and see a flat, reverse-chronological list of them, but nothing shows whether they're actually improving or on track. Add a progress view: weekly planned-vs-actual distance, a pace trend, an overall completion rate, and a simple consistency streak — reusing data the app already fetches (logged runs, plan weeks with completion summaries) rather than building new backend aggregation."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Planned vs. Actual Distance, Week by Week (Priority: P1)

A runner opens a new "Progress" view and sees, for every week of their plan that has already started, how much distance was planned versus how much they actually logged. Recovery and taper weeks are clearly labeled as such, so a lighter week doesn't read as falling behind.

**Why this priority**: This is the single most requested kind of feedback in any training app — "am I keeping up with my plan?" — and today there is no way to answer it without manually comparing the plan screen to the run log by hand.

**Independent Test**: Log runs across a few weeks of an active plan, open the Progress view, and confirm each elapsed week shows both the planned distance and the actual logged distance, with recovery/taper weeks visually marked.

**Acceptance Scenarios**:

1. **Given** a runner has completed at least one full week of their plan, **When** they open the Progress view, **Then** they see each elapsed week listed with its planned distance and actual logged distance side by side.
2. **Given** a week is marked as a recovery or taper week, **When** it appears in the Progress view, **Then** it is visually labeled as such, distinct from a regular build week.
3. **Given** a week has not yet started or is still in progress with future days remaining, **When** the Progress view is rendered, **Then** that week does not appear as a completed comparison — only elapsed weeks are shown as planned-vs-actual.
4. **Given** a runner logged a run before their current plan started (e.g., under a previous, archived plan after a race-date change), **When** the Progress view is rendered, **Then** that run is excluded from the weekly planned-vs-actual comparison.

---

### User Story 2 - Pace Trend (Priority: P1)

A runner can see, at a glance, how their average pace has moved across their most recent runs — without doing the math themselves.

**Why this priority**: Pace is the metric runners care about most after "did I do the run," and today it only exists per-run, buried in a list. Surfacing the trend is what turns a log into a progress signal.

**Independent Test**: Log several runs with varying pace, open the Progress view, and confirm a pace trend is shown reflecting the most recent runs in chronological order.

**Acceptance Scenarios**:

1. **Given** a runner has logged at least 2 runs, **When** they open the Progress view, **Then** they see a pace trend covering their most recent runs (bounded to a reasonable recent window), in chronological order.
2. **Given** a runner has logged only 1 run, **When** they open the Progress view, **Then** the pace trend shows that single data point without error, rather than requiring a minimum count to render anything.
3. **Given** a runner has logged zero runs, **When** they open the Progress view, **Then** no pace trend is shown, replaced by the empty state (see User Story 4).

---

### User Story 3 - Overall Completion Rate (Priority: P1)

A runner sees one clear number representing how much of their plan, across all elapsed weeks, they've actually completed — not just this week's fraction (already visible elsewhere), but the whole journey so far.

**Why this priority**: The app already computes a per-week completion summary; nothing today rolls it up into a single "here's how you're doing overall" figure, which is the number that best answers "should I feel good about my training so far?"

**Independent Test**: Complete and skip a mix of sessions across multiple elapsed weeks, open the Progress view, and confirm the displayed completion rate matches completed active sessions divided by total active sessions across those weeks.

**Acceptance Scenarios**:

1. **Given** a runner has elapsed weeks with a mix of completed, skipped, and incomplete sessions, **When** they view their overall completion rate, **Then** it equals the sum of completed active sessions divided by the sum of active sessions across all elapsed weeks.
2. **Given** no weeks have elapsed yet (a runner just started their plan today), **When** they view the Progress screen, **Then** the completion rate section shows an encouraging "just getting started" message rather than a 0% figure.

---

### User Story 4 - Consistency Streak (Priority: P2)

A runner sees a simple, positively-framed count of consecutive recent elapsed weeks in which they completed a solid portion of their planned sessions — a small motivational number, not a shaming one.

**Why this priority**: A single rolled-up completion percentage doesn't reward recent consistency the way a streak does. This is lower priority than the P1 stories because it's a motivational nice-to-have layered on top of data the other stories already surface.

**Independent Test**: Complete a high proportion of sessions across 3 consecutive elapsed weeks, then let one week drop below the threshold, and confirm the streak count reflects only the consecutive qualifying weeks, resetting (not turning negative or alarming) when broken.

**Acceptance Scenarios**:

1. **Given** a runner completed at least 80% of active sessions in each of the last 3 elapsed weeks, **When** they view the Progress screen, **Then** they see a streak count of 3, described positively (e.g., "3-week streak").
2. **Given** the most recent elapsed week fell below the 80% threshold, **When** the streak is calculated, **Then** it resets to count only consecutive qualifying weeks going backward from the most recent one, with no negative or alarming framing.
3. **Given** a runner has fewer than 1 elapsed week, **When** they view the Progress screen, **Then** no streak is shown (not a streak of 0).

---

### Edge Cases

- What happens with zero logged runs at all? The whole Progress view shows one encouraging empty state (e.g., "Log your first run to start seeing your progress") rather than a collection of individually-broken or zeroed-out sections.
- What happens if a runner regenerates their plan (race date change) partway through? Only weeks belonging to the *current* active plan are used for the weekly comparison, completion rate, and streak — an archived plan's history isn't blended in, avoiding confusing week-number collisions.
- What happens to runs that aren't linked to any planned session (e.g., an extra cross-training-adjacent run logged on a rest day)? They still count toward that week's actual logged distance (User Story 1) since they represent real training volume, even though they don't affect completion rate (which is about planned sessions specifically).
- What happens during the current, still-in-progress week? It's excluded from the elapsed-week list used for completion rate/streak (User Story 1, Scenario 3) but the existing per-week progress card on the Plan Overview screen already covers "how am I doing this week" — Progress is deliberately about the weeks behind you, not the one you're in.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST display, for every week of the current plan whose end date has passed, both the planned total distance and the actual logged distance for that week.
- **FR-002**: Weeks marked as recovery or taper MUST be visually labeled as such wherever they appear in the Progress view.
- **FR-003**: Weeks that have not yet elapsed (end date in the future, including the current in-progress week) MUST be excluded from the elapsed-week comparison, completion-rate, and streak calculations.
- **FR-004**: The app MUST display a pace trend covering the runner's most recent logged runs, bounded to a reasonable window (10 most recent), rendering correctly with as few as 1 logged run.
- **FR-005**: The app MUST display an overall completion rate computed as the sum of completed active sessions (COMPLETE_MANUAL + COMPLETE_AUTO) divided by the sum of active (non-REST) sessions across all elapsed weeks of the current plan.
- **FR-006**: The app MUST display a consistency streak counting consecutive elapsed weeks, most-recent-backward, in which at least 80% of that week's active sessions were completed; the streak MUST be framed positively and MUST NOT display negative counts or alarming language when broken.
- **FR-007**: When zero runs have been logged, the Progress view MUST show a single encouraging empty state rather than multiple broken or zeroed sections.
- **FR-008**: The Progress view MUST be reachable from the existing Log tab via a toggle between "History" and "Progress," without adding a new item to the bottom tab bar.
- **FR-009**: Runs logged before the current active plan's start date MUST be excluded from the weekly planned-vs-actual comparison (User Story 1) even though they remain visible in the existing run history list.
- **FR-010**: All calculations for this feature MUST be derived entirely from data already available in the existing plan and run client-side stores; this feature MUST NOT introduce a new API endpoint, a new database table or column, or any additional network request beyond what the app already performs when opening the Log tab and Plan tab today.

### Key Entities

- **Elapsed Week**: A training week belonging to the current active plan whose end date is on or before today. The unit all completion-rate, streak, and weekly-comparison calculations are scoped to.
- **Planned-vs-Actual Distance**: A per-elapsed-week comparison of the plan's target total distance against the sum of logged-run distances whose dates fall within that week's date range.
- **Pace Trend**: A bounded, chronologically-ordered sequence of the runner's most recent logged runs' pace values.
- **Completion Rate**: A single ratio — completed active sessions over total active sessions — aggregated across all elapsed weeks of the current plan.
- **Consistency Streak**: A count of consecutive elapsed weeks (most recent backward) each meeting an 80%-completed-active-sessions threshold.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a plan with at least one elapsed week, the Progress view shows planned and actual distance for every elapsed week, with recovery/taper weeks visually distinguished — verified by manual/automated comparison against the plan API's existing week data.
- **SC-002**: The displayed pace trend renders correctly with 1, 2, and 10+ logged runs without error, and never includes more than the 10 most recent runs.
- **SC-003**: The displayed overall completion rate exactly matches sum(completed_sessions) / sum(active_sessions) across elapsed weeks, computed from the plan API's existing `completion_summary` field per week.
- **SC-004**: The consistency streak count only ever reflects consecutive elapsed weeks at or above the 80% threshold, verified by a test that breaks a streak and confirms the count resets to the correct smaller consecutive run.
- **SC-005**: A runner with zero logged runs sees exactly one empty state, not partial/broken sections.
- **SC-006**: Opening the Progress view triggers zero additional network requests beyond what the Log and Plan tabs already make — verified by confirming no new API route was added and no new call sites were introduced.

## Clarifications

### Session 2026-07-02

- Q: Should this feature introduce a new backend aggregation endpoint (e.g., `GET /stats`) or be computed client-side from existing data? → A: Client-side only. The plan store already holds every week's `completion_summary` and `total_distance_km`; the run store already holds every logged run. A new endpoint would duplicate work the client can already do with data it has in memory (FR-010).
- Q: What completion percentage should count as a "consistent" week for the streak? → A: 80%. High enough to mean "you basically did what was planned," low enough that skipping one session in a 5-6 session week doesn't unfairly break the streak (FR-006).
- Q: Should the in-progress current week count toward completion rate/streak? → A: No — only fully elapsed weeks. The current week's progress is already visible via the existing per-week progress card on Plan Overview; Progress is about the weeks behind you (Edge Cases, FR-003).
- Q: Where should this live in the navigation? → A: A toggle inside the existing Log tab ("History" / "Progress"), not a new bottom-tab-bar item — keeps the 3-tab structure intact (FR-008).

## Assumptions

- "Most recent 10 runs" for the pace trend is a reasonable default window; it is not user-configurable in this version.
- The 80% consistency-streak threshold applies uniformly regardless of experience level or available days per week; if this needs to vary per runner in the future, that's a separate spec.
- A week's "actual logged distance" sums all runs whose date falls within that week's start/end range, regardless of whether they were linked to a planned session — this matches how a runner would intuitively total up their week.
- This feature only reads existing client-side state (plan store, run store); it does not need to handle the loading/error states of those stores itself, since the Log and Plan tabs already handle fetching. If a runner reaches the Progress toggle before the plan or runs have finished loading, it shows the same loading indicator pattern already used elsewhere in the app.
- No new backend work of any kind (schema, service, route) is required for this feature. This is a deliberate scope choice — see `research.md` Decision 1.
