# Feature Specification: Run Tracking, Plan Completion & UI Redesign

**Feature Branch**: `002-run-tracking-ui-redesign`

**Created**: 2026-06-26

**Status**: Draft

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Log a Completed Run (Priority: P1)

A user finishes a run and wants to record it in PaceCoach. They open the app, go to the run log, and enter the details of the run: date, distance, and duration. The app saves the entry and shows it in their run history.

**Why this priority**: This is the foundational data-collection action. Without it, plan auto-marking and future Strava sync have nothing to work with. Delivers immediate standalone value as a personal run journal.

**Independent Test**: Can be fully tested by logging a run and verifying it appears in the run history with the correct date, distance, and duration.

**Acceptance Scenarios**:

1. **Given** the user is on the Run Log screen, **When** they tap "Log a Run" and enter a date, distance, and duration, **Then** the run is saved and appears at the top of their run history list.
2. **Given** the user has logged runs, **When** they view the Run Log screen, **Then** they see all past runs in reverse-chronological order with date, distance (km and miles), and duration displayed.
3. **Given** the user submits a run entry with missing required fields, **When** they tap save, **Then** they see a clear validation message indicating which fields are required.
4. **Given** the user wants to remove an entry, **When** they delete a logged run, **Then** it is removed from the history and any auto-applied plan completion is reversed for that session.

---

### User Story 2 — Auto-Mark Plan Sessions as Complete (Priority: P1)

When a user logs a run, PaceCoach automatically checks if there is a planned running session on that date and marks it as complete. The user can also manually mark any session as done or skip it without logging a run.

**Why this priority**: This closes the loop between the training plan and the user's actual activity — it's the core motivational mechanic that makes the plan feel alive and responsive.

**Independent Test**: Can be tested by logging a run on a date that has a planned session and verifying the session is marked complete on the Week Detail screen. Also testable by manually toggling completion on any session.

**Acceptance Scenarios**:

1. **Given** a user logs a run on a date that has a planned running session (Easy Run, Long Run, or Walk/Run), **When** the run is saved, **Then** that session is automatically marked as complete.
2. **Given** a session has been auto-marked complete via a logged run, **When** the user views the Week Detail screen, **Then** the session shows a visual completion indicator and the logged run details.
3. **Given** a user wants to mark a session done without logging a full run, **When** they tap a manual complete option on any session, **Then** the session is marked complete.
4. **Given** a user wants to skip a planned session, **When** they mark it as skipped, **Then** it shows a skipped state (distinct from complete) and does not count toward weekly completion.
5. **Given** a logged run is deleted, **When** the deletion is confirmed, **Then** the associated auto-completed session reverts to incomplete.
6. **Given** a user logs a run on a rest day or strength day, **When** the run is saved, **Then** it is recorded in the run log but no session is auto-marked (the run stands on its own).

---

### User Story 3 — Redesigned UI (Priority: P2)

Every screen in the app is redesigned to feel sleek and modern: clean typography, generous whitespace, dark/white contrast with a single orange brand accent, and fully centered onboarding questions. The experience should feel calm, premium, and motivating — similar to the aesthetic of mauvenco.com.

**Why this priority**: The current UI is functional but visually rough. A polished UI increases user trust and daily engagement. Delivered after tracking so design work is grounded in real screens.

**Independent Test**: Can be assessed by comparing each screen against the design principles checklist: centered onboarding, consistent typography scale, whitespace between elements, accent color used only for primary actions and highlights.

**Acceptance Scenarios**:

1. **Given** a user opens the onboarding flow, **When** they progress through each question, **Then** each question is horizontally and vertically centered, with the question text prominent and answer options clearly below it.
2. **Given** a user views the Plan Overview, Week Detail, or Session Detail screen, **When** they navigate the app, **Then** all screens use consistent typography (one sans-serif family), generous padding, and the brand accent color only for interactive elements and key stats.
3. **Given** a user views any screen, **When** they observe the color palette, **Then** they see only white/near-white backgrounds, dark (#111) text, and a single accent color (orange, matching the current #FF6B35 brand color) — no competing colors.
4. **Given** a user completes a session or logs a run, **When** the action is confirmed, **Then** they see a satisfying visual feedback (e.g., a checkmark animation or color change) consistent with the new design system.

---

### User Story 4 — Strava Connection (Priority: P3 — Future)

A user who uses Strava to track their runs can connect their Strava account to PaceCoach. Runs recorded in Strava are automatically synced into PaceCoach's run log and trigger the same auto-mark logic as manually logged runs.

**Why this priority**: High-value for engaged runners who already use Strava, but requires OAuth infrastructure and is non-trivial to implement. Deferred until core tracking is solid.

**Independent Test**: Can be tested by connecting a Strava account and verifying that a Strava activity appears in the PaceCoach run log and auto-marks the appropriate plan session.

**Acceptance Scenarios**:

1. **Given** a user taps "Connect Strava" in settings, **When** they complete the Strava OAuth flow, **Then** their account is linked and the app immediately syncs recent Strava runs into the run log.
2. **Given** a Strava account is connected and the user records a run in Strava, **When** the sync occurs, **Then** that run appears in PaceCoach's run log and auto-marks any matching plan session.
3. **Given** a Strava sync would create a duplicate of a manually logged run, **When** the sync occurs, **Then** the app detects the overlap (same date ± 30 minutes) and does not create a duplicate entry, prompting the user to confirm which record to keep.
4. **Given** a user wants to disconnect Strava, **When** they revoke access in settings, **Then** the connection is removed, existing synced runs remain in the log, and no future sync occurs.

---

### Edge Cases

- What happens if a user logs two runs on the same day that also has one planned session? The first run auto-marks the session; the second is logged but does not create a duplicate completion.
- What if a user edits a logged run's date to a different day after it auto-marked a session? The original session reverts to incomplete, and the new date's session (if any) is marked complete.
- What if the plan has no session on the day the user logs a run? The run is recorded normally; no auto-mark occurs.
- What if a Strength session falls on the same day as a logged run? The run is logged; only running-type sessions (Easy Run, Long Run, Walk/Run) are eligible for auto-mark.

## Requirements *(mandatory)*

### Functional Requirements

**Run Logging**
- **FR-001**: Users MUST be able to log a run with date, distance, and duration as required fields.
- **FR-002**: Users MUST be able to add optional notes and a perceived effort rating (Easy / Moderate / Hard) when logging a run.
- **FR-003**: The system MUST display all logged runs in reverse-chronological order with distance shown in both km and miles.
- **FR-004**: Users MUST be able to delete a logged run entry.
- **FR-005**: Pace (time per km and per mile) MUST be automatically calculated and displayed for each logged run.

**Plan Completion**
- **FR-006**: When a run is logged for a given date, the system MUST automatically mark any planned running session (Easy Run, Long Run, Walk/Run) on that same date as complete.
- **FR-007**: Users MUST be able to manually mark any session as complete without logging a run.
- **FR-008**: Users MUST be able to mark a session as skipped, with a visual state distinct from complete.
- **FR-009**: Deleting a logged run MUST revert any session that was auto-marked by that run back to incomplete.
- **FR-010**: Strength sessions MUST NOT be auto-marked by logged runs; they require manual completion.
- **FR-011**: The Week Detail screen MUST show a completion summary (e.g., "3 of 5 sessions done") for each week.

**Navigation**
- **FR-011b**: The app MUST present a persistent bottom tab bar with two tabs: "Plan" (the existing plan overview → week → session flow) and "Log" (run history and the log-a-run action). The tab bar MUST be visible on all post-onboarding screens.

**UI Redesign**
- **FR-012**: All onboarding question screens MUST center their content horizontally and vertically on the screen.
- **FR-013**: The app MUST use a single sans-serif typeface throughout, with a clear hierarchy of font sizes (heading, subheading, body, caption).
- **FR-014**: Backgrounds MUST be white or near-white; primary text MUST be near-black (#111); the brand accent color MUST be used exclusively for primary actions, key stats, and completion indicators.
- **FR-015**: All screens MUST apply consistent horizontal padding and vertical spacing between sections.
- **FR-016**: Interactive session rows and run log entries MUST display a visible completion/status indicator.

**Strava (Future — P3)**
- **FR-017**: Users MUST be able to connect a Strava account via OAuth from within the app settings.
- **FR-018**: Connected Strava runs MUST sync into the PaceCoach run log and trigger auto-mark logic identically to manually logged runs.
- **FR-019**: The sync MUST detect and prevent duplicate entries for runs on the same date within a 30-minute window.

### Key Entities

- **LoggedRun**: A user's record of a completed run. Attributes: date, distance (km), duration (minutes), notes (optional), effort (optional: Easy/Moderate/Hard). Derived: pace per km, pace per mile.
- **SessionCompletion**: The completion state of a plan session. States: Incomplete, Complete (manual), Complete (auto — linked to a LoggedRun), Skipped. Linked to both a Session and optionally a LoggedRun.
- **StravaConnection**: A user's linked Strava account. Attributes: Strava user ID, access token, refresh token, last sync timestamp. Scoped to the user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can log a completed run in under 60 seconds from tapping "Log a Run" to seeing it in their history.
- **SC-002**: Auto-marking of a plan session occurs within 2 seconds of a run being saved on a matching date.
- **SC-003**: 100% of onboarding screens have their content centered (verifiable by visual inspection against the design checklist).
- **SC-004**: Every screen uses only the approved color set (white background, #111 text, single accent) — zero unapproved colors in the component palette.
- **SC-005**: The plan completion summary on each week is always accurate within 1 second of a session state change.
- **SC-006**: Strava sync (P3) completes within 10 seconds for a history of up to 500 activities.

## Clarifications

### Session 2026-06-26

- Q: How does the user access the Run Log screen — tab bar, from Plan Overview, or floating action button? → A: Bottom tab bar with two tabs: "Plan" (existing flow) and "Log" (run history + log button).

## Assumptions

- Users are authenticated (no anonymous run logging; all data is tied to a user account).
- A "planned running session" eligible for auto-mark is one of: Easy Run, Long Run, Walk/Run. Strength and Rest sessions are not auto-markable.
- The auto-mark is date-based: the run date must exactly match the session's scheduled day-of-week calendar date.
- If multiple planned running sessions fall on the same date (edge case in current algorithm: unlikely), only the first unmatched session is auto-marked.
- The Strava integration (US4) is explicitly out of scope for the initial implementation and will be addressed in a follow-up feature branch.
- The UI redesign applies to all existing screens: onboarding steps, plan overview, week detail, session detail, and the new run log screen.
- Distance input defaults to kilometres; miles are displayed alongside but not the primary input unit.
- Perceived effort rating uses the same three-level scale already used in the plan (Easy / Moderate / Hard) for consistency.
