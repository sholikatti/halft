# Research: HealthKit & Strava Integrations

## Decision 1: Strava OAuth Flow Architecture

**Decision**: Server-side token exchange. Mobile initiates the OAuth flow via `expo-auth-session` (with PKCE), receives the short-lived authorization code, and immediately posts it to the PaceCoach API. The API exchanges the code for access/refresh tokens using the Strava `client_secret`, which never leaves the server.

**Rationale**: Strava requires a `client_secret` for the authorization code → token exchange. Embedding a client_secret in a mobile binary is insecure (extractable). Routing the exchange through the API keeps the secret server-side and is the recommended practice for mobile OAuth.

**Flow**:
1. Mobile calls `expo-auth-session` → opens Strava login in system browser
2. User grants access → Strava redirects to `pacecoach://` with `?code=ABC`
3. Mobile POSTs `{ code }` to `POST /api/v1/integrations/strava/connect`
4. API calls Strava token endpoint with `code` + `client_secret`
5. API stores `access_token`, `refresh_token`, `expires_at` in DB
6. API returns connection status to mobile

**Required config**:
- `app.json`: `"scheme": "pacecoach"` (enables deep linking)
- Strava developer dashboard: register `pacecoach://` as redirect URI
- API env vars: `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`

**Alternatives considered**:
- Client-side token exchange: rejected — exposes `client_secret` in app binary
- expo-auth-session proxy (`auth.expo.io`): rejected — unreliable in production, adds third-party dependency

---

## Decision 2: Strava Sync Strategy — Polling vs Webhooks

**Decision**: Polling for v1, webhooks as a future enhancement.

**Rationale**: Strava webhooks require a publicly accessible HTTPS endpoint with a verification challenge at registration time. This adds infrastructure complexity (public URL, ngrok for dev, webhook subscription management). For an indie app in early development, polling every 15 minutes via BullMQ (already in stack) is simpler, reliable, and has acceptable latency. Webhooks can be added in v2 when production infrastructure is stable.

**Polling approach**: BullMQ repeatable job per connected user, runs every 15 minutes, calls `GET /athlete/activities?after={lastSyncTimestamp}`.

**Alternatives considered**:
- Strava webhooks: deferred — requires public URL, more complex subscription lifecycle, not needed for MVP

---

## Decision 3: HealthKit Package

**Decision**: `react-native-health` (community package).

**Rationale**: There is no official Expo SDK module for HealthKit as of SDK 56. `react-native-health` is the most widely maintained community package. It requires a native development build (`expo run:ios`) — it cannot run in Expo Go or the iOS Simulator (HealthKit is not available on Simulator). Testing requires a real iOS device.

**Key capability**: Read `HKWorkoutActivityTypeRunning` workouts (startDate, duration, totalDistance). Write `HKWorkoutActivityTypeRunning` planned workouts.

**Alternatives considered**:
- `expo-health`: not available for SDK 56 at this time
- Building native module from scratch: unnecessary given `react-native-health`

---

## Decision 4: HealthKit Sync Architecture

**Decision**: Pull-based sync from the mobile client. The mobile app reads HealthKit workouts and pushes them to the API.

**Rationale**: HealthKit data lives on-device and is not accessible from the server. The only option is for the mobile client to read it and forward to the API. The mobile app checks for new HealthKit workouts on each foreground event (app open) and posts any unseen workouts to `POST /api/v1/integrations/healthkit/sync`.

**Flow**:
1. App comes to foreground → check HealthKit for workouts since `lastSyncTimestamp`
2. For each new running workout → POST to API with distance, duration, startDate
3. API performs matching + creates LoggedRun + marks session complete
4. API returns which sessions were auto-completed

---

## Decision 5: Activity Matching Algorithm

**Decision**: Match by (1) same calendar day and (2) distance within ±20% of session target.

**Strava activity fields**: `distance` (meters), `elapsed_time` (seconds), `start_date` (ISO 8601), `type` ("Run"), `id` (external dedup key)

**HealthKit workout fields**: `totalDistance` (HKQuantity, convert to km), `duration` (seconds), `startDate` (Date), `workoutActivityType` (HKWorkoutActivityTypeRunning)

**Matching rules**:
- Convert all distances to km for comparison
- Same calendar day (UTC): `date(start_date) == date(session.sessionDate)`
- Distance within ±20%: `|actual_km - target_km| / target_km ≤ 0.2`
- Sessions with no `targetDistanceKm` (REST, STRENGTH) are excluded
- If multiple sessions match → pick the one with smallest distance delta
- If a session is already `COMPLETE_*` → skip (don't overwrite)

**Deduplication**: Each ExternalActivity stores the provider's native ID (`strava_activity_id` or a HealthKit UUID). Before processing, check if that ID already exists → skip if so.

---

## Decision 6: Strava Token Refresh

**Decision**: Proactive refresh in the BullMQ polling job. Before calling Strava API, check if `expires_at < now + 5min`. If so, call Strava token refresh endpoint and update the stored tokens.

**Rationale**: Strava access tokens expire every 6 hours. Refresh tokens do not expire. The polling job is the natural place to check and refresh before each sync cycle.

---

## Decision 7: Write Planned Sessions to HealthKit

**Decision**: Write planned running sessions to HealthKit as `HKWorkout` objects when a plan is generated or updated. Only running session types are written (EASY_RUN, LONG_RUN, FARTLEK, TEMPO_RUN, INTERVAL_RUN, WALK_RUN).

**Trigger**: After `POST /onboarding/complete` and after `PATCH /plans/current/race-date` — both already call `createPlan`. The mobile app listens for plan generation completion and writes sessions to HealthKit.

**Rationale**: Writing happens client-side (HealthKit is device-local). The mobile app receives the new plan from the API and writes upcoming sessions to HealthKit in a background pass.
