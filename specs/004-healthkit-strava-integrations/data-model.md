# Data Model: HealthKit & Strava Integrations

## New Entities

### IntegrationConnection

Represents a user's active connection to an external fitness provider.

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| userId | UUID FK → User | unique per provider per user |
| provider | Enum | `STRAVA`, `HEALTHKIT` |
| status | Enum | `ACTIVE`, `DISCONNECTED`, `NEEDS_RECONNECT` |
| accessToken | String (encrypted) | Strava only; null for HealthKit |
| refreshToken | String (encrypted) | Strava only; null for HealthKit |
| tokenExpiresAt | DateTime | Strava only |
| lastSyncAt | DateTime? | timestamp of last successful sync |
| createdAt | DateTime | |
| updatedAt | DateTime | |

**Constraints**:
- Unique index on `(userId, provider)` — one connection per provider per user
- HealthKit rows have null tokens (permission is device-local)
- `status` transitions: ACTIVE → NEEDS_RECONNECT (on 401 from Strava) → ACTIVE (on reconnect) → DISCONNECTED (on explicit disconnect)

---

### ExternalActivity

A raw workout record received from Strava or HealthKit before matching. Stored for deduplication and audit.

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| userId | UUID FK → User | |
| provider | Enum | `STRAVA`, `HEALTHKIT` |
| externalId | String | Strava activity ID or HealthKit UUID |
| activityDate | DateTime | start date of the workout |
| distanceKm | Decimal(6,2) | converted to km |
| durationMinutes | Int | |
| createdAt | DateTime | when PaceCoach ingested it |

**Constraints**:
- Unique index on `(userId, provider, externalId)` — prevents duplicate processing
- Only `Run` type activities are stored (others discarded on ingestion)

---

### ActivityMatch

Links an ExternalActivity to a PaceCoach Session (and its resulting LoggedRun). Allows tracing which external source completed a session.

| Field | Type | Notes |
|-------|------|-------|
| id | UUID PK | |
| externalActivityId | UUID FK → ExternalActivity | |
| sessionId | UUID FK → Session | nullable — null if no session matched |
| loggedRunId | UUID FK → LoggedRun | the LoggedRun created from this activity |
| matchConfidence | Enum | `EXACT` (within 10%), `CLOSE` (within 20%), `UNMATCHED` |
| createdAt | DateTime | |

**Constraints**:
- Unique on `externalActivityId` — one ExternalActivity produces at most one ActivityMatch

---

## Modified Entities

### User (existing)

No schema changes. IntegrationConnections are linked via `userId`.

### LoggedRun (existing)

Add optional field `externalSource` (Enum: `MANUAL`, `STRAVA`, `HEALTHKIT`) to indicate how the run was created. Defaults to `MANUAL`.

### Session (existing)

No schema changes. The `completionStatus` field is already `COMPLETE_AUTO` for auto-completed sessions — this is reused for sync-triggered completions.

---

## State Transitions

### IntegrationConnection.status

```
(not exists) → ACTIVE        [user connects]
ACTIVE → NEEDS_RECONNECT     [Strava 401 on sync]
NEEDS_RECONNECT → ACTIVE     [user reconnects]
ACTIVE → DISCONNECTED        [user disconnects]
DISCONNECTED → ACTIVE        [user reconnects later]
```

### ExternalActivity processing

```
received → dedup check → (already exists: skip) | (new: store + match)
match → session found → create LoggedRun + mark session COMPLETE_AUTO
match → no session found → create LoggedRun (unlinked) + ActivityMatch(UNMATCHED)
```
