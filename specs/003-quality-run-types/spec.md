# Feature Specification: Quality Run Types

**Feature Branch**: `003-quality-run-types`

**Created**: 2026-06-26

**Status**: Draft

**Input**: User description: "Add varied run session types (tempo runs, fartlek, intervals/strides) to the training plan generator. Currently all plans only use EASY_RUN, WALK_RUN, and LONG_RUN regardless of experience level. The new feature should introduce quality workouts for more experienced users (REGULARLY_5K) while keeping beginner plans (NEVER, OCCASIONALLY) simple. Requires new SessionType enum values, plan generator logic to assign them at the right weeks, LLM prompt updates for descriptions, and mobile UI updates to display them distinctly."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Experienced Runner Gets a Varied Plan (Priority: P1)

A runner who already runs regularly (selects "I run 5K regularly" during onboarding) receives a training plan that includes quality workouts — fartlek runs, tempo runs, and interval sessions — introduced progressively after an initial base-building phase. Their weekly schedule is no longer only easy runs and a long run; it has structured variety that reflects how experienced runners actually train.

**Why this priority**: This is the core value of the feature. Without it, experienced users have no reason to use the app — a flat diet of easy runs for 16 weeks is not a realistic training plan for someone already running 5Ks.

**Independent Test**: Generate a plan for a REGULARLY_5K user, inspect the session list across all weeks — week 1–4 should contain only easy/long runs, week 5+ should contain at least one quality session per week.

**Acceptance Scenarios**:

1. **Given** a user with experience level REGULARLY_5K completes onboarding, **When** their training plan is generated, **Then** the plan contains fartlek sessions starting no earlier than week 5.
2. **Given** a REGULARLY_5K plan, **When** viewing week 5 or later, **Then** at least one session per week is a quality run (fartlek, tempo, or interval).
3. **Given** a REGULARLY_5K plan, **When** viewing the full plan, **Then** quality session type follows a progression: fartlek first (weeks 5–8), tempo runs introduced mid-plan (weeks 9–12), interval sessions introduced late (weeks 13+), with taper weeks reverting to easy/long only.
4. **Given** a REGULARLY_5K plan with 4 available days per week, **When** sessions are assigned, **Then** no week contains more than 1 quality session alongside the long run.

---

### User Story 2 - Beginner Plans Remain Simple (Priority: P1)

A user who selects "I've never run before" or "I run occasionally" receives a plan that contains only walk/run intervals, easy runs, and a long run — exactly as before. The introduction of quality session types does not affect their experience at all.

**Why this priority**: The Beginner-First constitution principle is non-negotiable. Introducing tempo runs or intervals to a beginner is a common cause of injury and dropout. This story exists to make the constraint explicit and testable.

**Independent Test**: Generate plans for NEVER and OCCASIONALLY users, verify no quality session types appear anywhere in either plan.

**Acceptance Scenarios**:

1. **Given** a user with experience level NEVER, **When** their plan is generated, **Then** no session in the plan has type fartlek, tempo, or interval.
2. **Given** a user with experience level OCCASIONALLY, **When** their plan is generated, **Then** no session in the plan has type fartlek, tempo, or interval.
3. **Given** a NEVER plan, **When** any session is viewed, **Then** the session description uses plain beginner-friendly language with no references to pace zones or effort percentages.

---

### User Story 3 - Quality Sessions Are Clearly Explained (Priority: P2)

When an experienced runner views a fartlek, tempo, or interval session in the app, the session detail screen clearly explains what type of workout it is, what effort level is expected, and why it helps their race preparation — in plain language. The AI-generated description is specific to the session type, not a generic easy-run description.

**Why this priority**: A quality session without a clear explanation is worse than useless — the user won't know how hard to push. Getting the description right is what makes the feature trustworthy.

**Independent Test**: Open a tempo run session in the app and verify the description explains sustained hard effort; open a fartlek session and verify it explains speed play; both must differ meaningfully from an easy run description.

**Acceptance Scenarios**:

1. **Given** a fartlek session, **When** a user views the session detail, **Then** the description explains alternating faster and slower efforts in plain language, with no jargon.
2. **Given** a tempo run session, **When** a user views the session detail, **Then** the description explains a sustained comfortably-hard effort (conversational but challenging), with target duration clearly stated.
3. **Given** an interval session, **When** a user views the session detail, **Then** the description specifies the number of repetitions, the fast effort duration, and the recovery duration.
4. **Given** any quality session, **When** a coaching tip is shown, **Then** the tip is specific to that session type (e.g., "start slower than you think you need to" for tempo, not a generic tip).

---

### User Story 4 - Quality Sessions Are Visually Distinct (Priority: P2)

In the week detail screen, quality sessions (fartlek, tempo, interval) are visually distinguishable from easy runs and long runs so a runner can scan the week and immediately know which day is their "hard day."

**Why this priority**: Visual hierarchy reduces cognitive load. Experienced runners structure their week around their hard days; they need to see at a glance which sessions require more effort.

**Independent Test**: Open week 7 of a REGULARLY_5K plan in the app — the quality session should stand out visually from the easy run and long run on the same week.

**Acceptance Scenarios**:

1. **Given** a week containing a tempo run alongside easy runs, **When** the week detail is viewed, **Then** the tempo run row has a distinct visual treatment (different icon, label, or accent) that distinguishes it from easy runs.
2. **Given** a week containing a fartlek session, **When** the week detail is viewed, **Then** the session is labelled clearly as "Fartlek" not "Easy Run."
3. **Given** any quality session row, **When** a user reads the difficulty badge, **Then** it reflects the actual effort (HARD for intervals, MODERATE-HARD for tempo, MODERATE for fartlek).

---

### Edge Cases

- What happens if a REGULARLY_5K user only has 3 available days per week? Quality session should still appear (replacing one easy run), but the long run is always preserved.
- What happens if a REGULARLY_5K user only has 2 available days per week? No quality sessions are introduced — both days remain easy/long runs. The plan overview screen MUST display a plain-language notice explaining that quality workouts are not included because training only 2 days per week does not leave enough recovery time between hard efforts, and adding them would increase injury risk.
- What happens during a recovery week in a REGULARLY_5K plan? Quality sessions are dropped — recovery weeks revert to easy/long only regardless of experience level.
- What happens during taper weeks? Quality session volume is reduced (shorter reps or shorter tempo blocks), not eliminated — one brief quality session is retained to maintain sharpness.
- What if a REGULARLY_5K user has very few weeks until race day (e.g., 6 weeks)? Quality sessions should still be introduced in week 3 of a short plan (adjusted proportionally), not skipped entirely.
- What happens if the AI description generation fails for a quality session? A sensible fallback description must be provided for each quality session type (just as fallbacks exist for EASY_RUN, LONG_RUN, etc. today).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The plan generator MUST produce fartlek sessions for REGULARLY_5K users starting at the first non-recovery week after the initial base-building phase (default: week 5 of a 16-week plan, scaled proportionally for shorter/longer plans).
- **FR-002**: The plan generator MUST introduce tempo runs for REGULARLY_5K users after fartlek sessions are established (default: week 9 of a 16-week plan).
- **FR-003**: The plan generator MUST introduce interval sessions for REGULARLY_5K users in the final build phase (default: week 13 of a 16-week plan), before taper.
- **FR-004**: The plan generator MUST NOT assign more than one quality session per week to any user at any experience level.
- **FR-005**: The plan generator MUST NOT include any quality session type (fartlek, tempo, interval) in plans generated for NEVER or OCCASIONALLY experience levels.
- **FR-006**: Recovery weeks MUST contain only easy runs and long run — no quality sessions regardless of experience level.
- **FR-007**: Taper weeks MUST retain one shortened tempo run for REGULARLY_5K users regardless of which quality type was most recently introduced; the session's target duration MUST be reduced by at least 40% compared to the peak tempo session. Intervals are excluded from taper weeks due to fatigue risk.
- **FR-008**: The AI description system MUST generate session-type-specific descriptions and coaching tips for each new quality session type. Effort MUST be communicated using both a conversational analogy (e.g., "you can say a few words but not full sentences") and an approximate effort percentage (e.g., "around 80–85% of your maximum effort") in the same description. Heart rate zones and specific pace targets (min/km) MUST NOT be used.
- **FR-009**: Each new quality session type MUST have a hardcoded fallback description used when AI generation fails.
- **FR-010**: Quality sessions MUST be eligible for auto-mark when a logged run matches their date, following the same rules as EASY_RUN and LONG_RUN today.
- **FR-011**: The mobile app MUST display a visually distinct icon and label for each new session type in the week detail and session detail screens.
- **FR-012**: Quality sessions MUST carry an appropriate difficulty label: FARTLEK → MODERATE, TEMPO_RUN → HARD, INTERVAL_RUN → HARD.
- **FR-013**: REGULARLY_5K users with only 2 available training days per week MUST NOT receive quality sessions. Their plan MUST include a plain-language notice in the plan overview explaining that quality workouts are excluded due to insufficient recovery time between hard efforts and the associated injury risk.
- **FR-014**: The plan generator MUST emit a structured log event each time a quality session is assigned to a week, including the session type, week number, and experience level.
- **FR-015**: Quality session completion events (auto-mark and manual complete) MUST emit structured log events, consistent with existing session completion logging.

### Key Entities

- **Quality Session**: A training session requiring above-easy effort; sub-typed as Fartlek, Tempo Run, or Interval Run. Has a target duration, an effort description, and belongs to a specific week in a REGULARLY_5K plan.
- **Fartlek**: Unstructured speed play — alternating faster and slower efforts for a set total duration. Entry-level quality session.
- **Tempo Run**: A sustained effort at "comfortably hard" pace for a set duration. Intermediate quality session.
- **Interval Run**: Structured repetitions of fast effort followed by defined recovery periods. Advanced quality session, introduced latest in the plan.
- **Base-Building Phase**: The initial weeks of a plan (weeks 1–4 in a 16-week plan) during which only easy/long runs are used to establish aerobic foundation before quality work begins.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A REGULARLY_5K user's 16-week plan contains at least 8 quality sessions across the plan (roughly one per week from week 5 to week 14, excluding recovery weeks).
- **SC-002**: Zero quality sessions appear in any plan generated for NEVER or OCCASIONALLY experience levels — verified by automated test.
- **SC-003**: All three quality session types (fartlek, tempo, interval) appear in the correct order across a full REGULARLY_5K plan — fartlek before tempo, tempo before intervals.
- **SC-004**: Each quality session's AI-generated description is distinct from easy run descriptions — verified by confirming the description references effort level, pacing cues, or repetition structure specific to the session type.
- **SC-005**: Quality session auto-mark works correctly — logging a run on a quality session date marks that session complete, same as it does for easy/long runs today.
- **SC-006**: The app's week detail screen allows a user to identify the "hard day" at a glance without tapping into the session — verified by the visual distinction of the quality session row.

## Clarifications

### Session 2026-06-26

- Q: Should the spec add an explicit observability requirement for quality session generation and completion events? → A: Yes — both generation (when plan generator assigns a quality session type to a week) and completion (auto-mark and manual) must emit structured log events (FR-014, FR-015).
- Q: For REGULARLY_5K users with only 2 available days/week, should quality sessions still be introduced? → A: No — keep both sessions easy. The plan overview MUST show a plain-language notice explaining quality workouts are excluded due to insufficient recovery time and injury risk (FR-013).
- Q: How should effort be communicated in quality session descriptions? → A: Mix of qualitative conversational analogy (e.g., "you can say a few words but not full sentences") and effort percentage (e.g., "around 80–85% of your maximum effort") together in the same description. Heart rate zones and specific pace targets are excluded (FR-008).
- Q: Which quality session type should appear in taper weeks? → A: Always a shortened tempo run (duration reduced by at least 40%). Intervals excluded from taper due to fatigue risk; fartlek too unstructured to maintain race sharpness (FR-007).

## Assumptions

- Quality sessions are only introduced for REGULARLY_5K experience level. If a future experience level (e.g., "competitive club runner") is added, this feature's logic will need to be extended separately.
- The proportional scaling rule for short plans (e.g., "start quality at 30% into the plan") applies to plans of any length. A 10-week plan would start quality work at week 3.
- A "quality session" always replaces one easy run slot, never the long run or a strength session.
- Target distances for quality sessions are not prescribed — only durations. Pace is described qualitatively (e.g., "comfortably hard"), not as a specific km/min figure, consistent with the beginner-first principle.
- Auto-mark eligibility for quality sessions follows the same matching logic as existing run types (match by date). No new matching rules are needed.
- Strides (short accelerations tacked onto the end of easy runs) are out of scope for this feature — they would require a sub-session structure not present in the current data model.
- The OCCASIONALLY experience level will not receive quality sessions even in longer plans. If this assumption needs revisiting, it should be a separate spec amendment.
