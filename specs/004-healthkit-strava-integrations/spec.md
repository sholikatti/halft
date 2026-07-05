# Feature Specification: HealthKit & Strava Integrations

**Feature Branch**: `004-healthkit-strava-integrations`

**Created**: 2026-06-27

**Status**: Draft

**Input**: User description: "Integrations feature: Apple HealthKit + Strava. HealthKit: Read workouts from Apple Health to auto-complete training sessions. Write planned sessions to Health as workouts. Native iOS only. Strava: OAuth 2.0 integration. Read activities to auto-complete sessions. Free API tier. Goal: users can track everything in one place without manual logging."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — Apple Health Auto-Sync on iOS (Priority: P1)

An iOS user who records runs with their Apple Watch, or any app that writes to Apple Health (Garmin, Nike Run Club, etc.), grants PaceCoach permission to read their Health data. PaceCoach automatically detects completed runs and marks matching training sessions complete.

**Why this priority**: HealthKit is the highest-priority integration — it is zero-friction for iOS users (no third-party account needed), works with any Health-connected app or wearable including Apple Watch, and covers the primary target platform.

**Independent Test**: Can be tested on a real iOS device by granting Health permission, recording a run (or adding a test workout to Health), and confirming the matching session is auto-completed.

**Acceptance Scenarios**:

1. **Given** an iOS user who has not granted Health permission, **When** they tap "Connect Apple Health" in Settings, **Then** the system permission prompt appears listing the data types PaceCoach will read and write.
2. **Given** Health permission granted, **When** a qualifying run is detected in Apple Health (same day, distance within 20% of session target), **Then** the corresponding session is marked complete and a run log entry is created.
3. **Given** Health permission denied, **When** the user views the integrations screen, **Then** they see a clear message explaining Health access is disabled and how to enable it in iOS Settings.
4. **Given** Health permission granted, **When** a run is logged both manually in PaceCoach and detected from Health, **Then** only one log entry exists (no duplicate).

---

### User Story 2 — Connect Strava & Auto-Complete Sessions (Priority: P2)

A user who already tracks their runs on Strava connects their account to PaceCoach. From that point on, when they complete a run on Strava, PaceCoach automatically detects it, matches it to the corresponding training session, and marks it complete — no manual logging required.

**Why this priority**: Strava is the most widely used running platform and provides cross-platform coverage (iOS and Android). Auto-completing sessions from Strava removes the friction of double-logging for users not on Apple Watch.

**Independent Test**: Can be fully tested by connecting a Strava account, completing a run on Strava, and confirming the matching PaceCoach session is marked complete and a run log entry is created.

**Acceptance Scenarios**:

1. **Given** a logged-in user with no Strava connection, **When** they tap "Connect Strava" in Settings, **Then** they are taken through the Strava authorization flow and returned to PaceCoach with a confirmed connection.
2. **Given** a connected Strava account, **When** the user completes a run on Strava that matches a planned session (same day, distance within 20% of target), **Then** the session is automatically marked complete and a run log entry is created.
3. **Given** a connected Strava account, **When** a Strava activity does not match any planned session (wrong type, no session that day, or distance too far off), **Then** a run log entry is still created but no session is auto-completed.
4. **Given** a connected Strava account, **When** the user manually logs a run that was already synced from Strava, **Then** a duplicate entry is NOT created.

---

### User Story 3 — Planned Sessions Written to Apple Health (Priority: P3)

When a user's training plan is generated or updated, their upcoming running sessions are written to Apple Health as planned workouts. This allows the sessions to appear in the Health app and on Apple Watch, giving users a reminder of what's planned.

**Why this priority**: Enhances the iOS experience and closes the loop with wearable users, but is not required for core auto-sync functionality.

**Independent Test**: Can be tested by verifying that after plan generation, upcoming sessions appear as planned workouts in the iOS Health or Fitness app.

**Acceptance Scenarios**:

1. **Given** a user with Health permission granted, **When** their training plan is generated or a race date change regenerates the plan, **Then** all future running sessions are written to Apple Health as planned workouts.
2. **Given** a user who changes their race date, **When** the plan is regenerated, **Then** old planned workouts in Health are removed and replaced with the new plan's sessions.

---

### User Story 4 — Manage & Disconnect Integrations (Priority: P4)

Users can view the status of their integrations (connected / not connected) and disconnect at any time. Disconnecting stops future syncing but does not delete previously synced run data.

**Why this priority**: Required for user trust and data control per the project constitution's privacy principles. Lower priority because it is a management flow, not a core sync flow.

**Independent Test**: Can be tested by connecting and then disconnecting Strava, confirming no new runs sync after disconnection while previously synced runs remain.

**Acceptance Scenarios**:

1. **Given** a connected integration, **When** the user taps "Disconnect" for that integration, **Then** the connection is removed, future syncing stops, and all previously synced run data is retained.
2. **Given** the integrations settings screen, **When** viewed, **Then** each integration clearly shows its status (Connected / Not Connected) and the last sync time (if connected).
3. **Given** a Strava token that has expired or been revoked by the user on Strava's side, **When** PaceCoach attempts to sync, **Then** the integration is marked as requiring reconnection and the user is notified.

---

### Edge Cases

- What happens when a single Strava/Health run matches more than one planned session on the same day? → Match the session whose target distance is closest to the actual run distance.
- What happens when a session has no target distance (e.g. REST, STRENGTH)? → These sessions are never auto-completed via sync; only running sessions with a distance target are eligible.
- What happens when the user records two runs in one day and there is only one planned session? → The run closest in distance to the session target auto-completes the session; the other run is logged without linking to a session.
- What happens when Strava's API is temporarily unavailable? → Sync retries automatically; no data is lost.
- What happens if the user revokes HealthKit permission mid-session? → Sync silently stops; user is notified on next app open.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to connect their Strava account via the standard Strava authorization flow from within the app.
- **FR-002**: Users MUST be able to grant Apple Health read and write permission from within the app (iOS only).
- **FR-003**: System MUST automatically detect new Strava activities and match them to planned sessions using date and distance proximity (same calendar day, distance within 20% of session target).
- **FR-004**: System MUST automatically detect new Apple Health workouts and apply the same matching logic as Strava.
- **FR-005**: System MUST mark a matched session as complete and create a corresponding run log entry when a qualifying activity is detected.
- **FR-006**: System MUST NOT create duplicate run log entries when the same run is detected from multiple sources (manual entry + Strava + Health).
- **FR-007**: System MUST write planned running sessions to Apple Health as planned workouts when a plan is generated or updated (iOS only).
- **FR-008**: System MUST allow users to disconnect any integration at any time without deleting previously synced run data.
- **FR-009**: System MUST display the connection status and last sync time for each integration in the Settings screen.
- **FR-010**: System MUST handle expired or revoked Strava tokens gracefully by notifying the user and prompting reconnection.
- **FR-011**: System MUST only request the minimum necessary permissions from Strava and Apple Health (run distance, duration, date; no location, no heart rate unless added later).
- **FR-012**: System MUST log all sync events (match found, no match, duplicate skipped, error) for observability.

### Key Entities

- **IntegrationConnection**: Represents a user's connection to an external provider (Strava or HealthKit). Tracks provider name, connection status, encrypted access/refresh tokens, token expiry, and last successful sync timestamp.
- **ExternalActivity**: A raw workout record pulled from Strava or HealthKit before matching. Holds external ID, provider, date, distance, duration, and activity type.
- **ActivityMatch**: The resolved link between an ExternalActivity and a PaceCoach Session (and its resulting LoggedRun). Prevents duplicate processing of the same external activity.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can complete the Strava connection flow in under 60 seconds.
- **SC-002**: Strava activities sync and auto-complete matching sessions within 5 minutes of the activity being recorded on Strava.
- **SC-003**: Apple Health workouts are detected and sessions auto-completed within 30 seconds of the app being opened on an iOS device.
- **SC-004**: Zero duplicate run log entries are created when the same run is ingested from multiple sources.
- **SC-005**: 95% of runs recorded on the same day as a planned session with a distance within 20% of the target are correctly matched and auto-completed.
- **SC-006**: Users can disconnect an integration and reconnect without losing any previously synced run data.
- **SC-007**: All sync events are observable via structured logs with enough detail to diagnose match failures.

---

## Assumptions

- Strava's free API tier provides sufficient access to activity data (distance, duration, date, activity type) without requiring a paid partner agreement.
- A "matching" run is defined as: same calendar day as a planned session, and actual distance within ±20% of the session's target distance. Sessions with no target distance are excluded from auto-matching.
- Apple HealthKit integration is iOS only; Android users can use Strava for equivalent functionality.
- Strava integration works on both iOS and Android.
- Previously manually logged runs in PaceCoach are compared against incoming sync data by date and distance to detect duplicates (no external ID available for manually entered runs).
- HealthKit testing requires a real iOS device; simulator testing is not possible for this integration.
- Strava tokens are stored with the same encryption and security standards as user auth tokens.
- Users must have an existing Strava account; account creation is out of scope.
- Planned workouts written to Apple Health are running sessions only (EASY_RUN, LONG_RUN, FARTLEK, TEMPO_RUN, INTERVAL_RUN, WALK_RUN); REST and STRENGTH sessions are not written to Health.
- The Strava webhook API (for real-time push notifications) is preferred over polling for timely sync, but polling is an acceptable fallback if webhook setup is not feasible in the initial version.
