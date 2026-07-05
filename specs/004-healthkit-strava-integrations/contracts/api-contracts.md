# API Contracts: HealthKit & Strava Integrations

All endpoints require `Authorization: Bearer <token>` (existing auth).

---

## Strava Integration

### POST /api/v1/integrations/strava/connect

Exchange Strava authorization code for tokens and store the connection.

**Request**:
```json
{
  "code": "abc123"
}
```

**Response 201**:
```json
{
  "provider": "STRAVA",
  "status": "ACTIVE",
  "connected_at": "2026-06-27T17:00:00Z"
}
```

**Errors**:
- `400 INVALID_CODE` — code missing or already used
- `502 STRAVA_UNAVAILABLE` — Strava token endpoint unreachable

---

### DELETE /api/v1/integrations/strava

Disconnect Strava. Revokes tokens locally; does not call Strava revoke endpoint.

**Response 200**:
```json
{ "status": "DISCONNECTED" }
```

---

### POST /api/v1/integrations/strava/sync

Manually trigger a Strava sync for the authenticated user. (Also runs automatically via BullMQ every 15 min.)

**Response 202**:
```json
{
  "job_id": "uuid",
  "message": "Sync queued"
}
```

---

## HealthKit Integration

### POST /api/v1/integrations/healthkit/connect

Record that the user has granted HealthKit permission on their device. No tokens stored — this just marks the connection as ACTIVE.

**Request**: (empty body)

**Response 201**:
```json
{
  "provider": "HEALTHKIT",
  "status": "ACTIVE",
  "connected_at": "2026-06-27T17:00:00Z"
}
```

---

### DELETE /api/v1/integrations/healthkit

Mark HealthKit connection as DISCONNECTED. No on-device permission changes (user must revoke in iOS Settings).

**Response 200**:
```json
{ "status": "DISCONNECTED" }
```

---

### POST /api/v1/integrations/healthkit/sync

Mobile client submits HealthKit workouts for processing. The API deduplicates, matches, and creates LoggedRuns.

**Request**:
```json
{
  "workouts": [
    {
      "external_id": "hk-uuid-123",
      "activity_date": "2026-06-27T08:30:00Z",
      "distance_km": 8.2,
      "duration_minutes": 52
    }
  ]
}
```

**Response 200**:
```json
{
  "processed": 1,
  "matched_sessions": ["session-uuid-1"],
  "duplicates_skipped": 0,
  "runs_created": 1
}
```

---

## Shared: Integration Status

### GET /api/v1/integrations

Return connection status for all providers.

**Response 200**:
```json
{
  "integrations": [
    {
      "provider": "STRAVA",
      "status": "ACTIVE",
      "last_sync_at": "2026-06-27T16:45:00Z"
    },
    {
      "provider": "HEALTHKIT",
      "status": "DISCONNECTED",
      "last_sync_at": null
    }
  ]
}
```
