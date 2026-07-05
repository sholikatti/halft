# Quickstart Validation Guide: HealthKit & Strava Integrations

## Prerequisites

- API running: `npx tsx src/server.ts` from `apps/api/`
- Mobile running: `npx expo start` from `apps/mobile/`
- Logged in as a user with an active training plan
- For Strava: a Strava developer account with a test app configured at https://www.strava.com/settings/api
- For HealthKit: a real iOS device (not Simulator)
- Environment variables set:
  - `STRAVA_CLIENT_ID`
  - `STRAVA_CLIENT_SECRET`

---

## Scenario 1: Check Integration Status (No Connections)

**Goal**: Confirm the integrations screen shows both providers as disconnected.

1. Open app → tap hamburger (⋮) → Settings
2. Tap "Integrations"
3. **Expected**: Both Strava and Apple Health show "Not Connected"

**API verification**:
```
GET /api/v1/integrations
→ both providers have status: "DISCONNECTED"
```

---

## Scenario 2: Connect Strava

**Goal**: Complete OAuth flow and confirm connection is stored.

1. On the Integrations screen, tap "Connect Strava"
2. System browser opens Strava login
3. Log in and authorize PaceCoach
4. App returns to Integrations screen
5. **Expected**: Strava shows "Connected" with a timestamp

**API verification**:
```
GET /api/v1/integrations
→ STRAVA: status: "ACTIVE", last_sync_at: <recent timestamp>
```

---

## Scenario 3: Strava Activity Auto-Completes a Session

**Goal**: A Strava run matching a planned session is synced and the session is marked complete.

**Setup**: Identify a planned session with a `targetDistanceKm` (e.g. 8 km Easy Run on today's date).

1. Record a run on Strava on the same day, distance within ±20% of target (e.g. 8.3 km)
2. Wait up to 15 minutes for background sync (or trigger manually via the sync button in Settings)
3. Open the session in PaceCoach
4. **Expected**: Session shows as complete, a LoggedRun entry appears in Run Log with source "Strava"

**API verification**:
```
GET /api/v1/plans/current
→ session completionStatus: "COMPLETE_AUTO"

GET /api/v1/runs
→ new run entry with distance ≈ 8.3 km
```

---

## Scenario 4: Strava Run With No Matching Session

**Goal**: A Strava run that doesn't match any session still creates a LoggedRun.

1. Record a Strava run on a day with no planned sessions (or very different distance)
2. Wait for sync
3. Check Run Log
4. **Expected**: Run appears in Run Log; no session is marked complete

---

## Scenario 5: No Duplicate on Manual + Strava Sync

**Goal**: Manually logging a run then syncing the same run from Strava doesn't create a duplicate.

1. Manually log a run in PaceCoach (same distance + date as a Strava activity)
2. Trigger Strava sync
3. Check Run Log
4. **Expected**: Only one run entry exists for that date/distance

---

## Scenario 6: Connect Apple Health (Real Device Required)

**Goal**: Grant HealthKit permission and confirm connection is recorded.

1. On Integrations screen, tap "Connect Apple Health"
2. iOS permission sheet appears listing "Read: Workouts, Write: Workouts"
3. Tap "Allow"
4. **Expected**: Apple Health shows "Connected"

---

## Scenario 7: HealthKit Workout Auto-Completes a Session (Real Device Required)

**Goal**: A workout recorded in any Health-connected app auto-completes a matching session.

1. Record a run via Apple Watch or any Health-connected app
2. Open PaceCoach (foreground trigger initiates sync)
3. **Expected**: Matching session marked complete, run in Run Log with source "Apple Health"

---

## Scenario 8: Disconnect Strava

**Goal**: Disconnecting stops future sync; existing runs are preserved.

1. Go to Integrations → tap "Disconnect Strava" → confirm
2. **Expected**: Strava shows "Not Connected"
3. Wait 15 minutes (or trigger sync) — no new runs appear from Strava
4. Previously synced runs remain in Run Log

---

## Scenario 9: Expired Strava Token Recovery

**Goal**: When Strava token expires, user is prompted to reconnect.

1. Manually expire the Strava token in the DB (set `tokenExpiresAt` to the past)
2. Trigger a sync
3. **Expected**: Integration status changes to "Needs Reconnect"; banner appears in app prompting re-auth

---

## Observability Check

After running any sync scenario, confirm structured logs appear in the API terminal:

```
INFO: strava_sync_started { userId, activitiesFetched }
INFO: activity_matched { externalId, sessionId, distanceDelta }
INFO: activity_unmatched { externalId, reason: "no_session_on_date" }
INFO: duplicate_skipped { externalId, provider }
INFO: strava_sync_completed { userId, matched, unmatched, duplicates }
```
