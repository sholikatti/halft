# API Contracts: Run Tracking & Plan Completion

All endpoints require `Authorization: Bearer <jwt>` header. All request/response bodies are `application/json`. Errors follow the existing `{ error: { code, message } }` shape.

---

## Run Logging Endpoints

### POST /runs
Log a completed run.

**Request body**:
```json
{
  "date": "2026-06-26",
  "distance_km": 8.5,
  "duration_minutes": 55,
  "effort_label": "EASY",
  "notes": "Felt good, kept it conversational."
}
```
- `date`: ISO 8601 date string (YYYY-MM-DD). Must not be in the future.
- `distance_km`: number, required, > 0, ≤ 200
- `duration_minutes`: integer, required, > 0, ≤ 1440
- `effort_label`: optional, one of `"EASY" | "MODERATE" | "HARD"`
- `notes`: optional string, max 500 chars

**Response 201**:
```json
{
  "run_id": "uuid",
  "date": "2026-06-26",
  "distance_km": 8.5,
  "distance_miles": 5.3,
  "duration_minutes": 55,
  "pace_per_km": "6:28",
  "pace_per_mile": "10:24",
  "effort_label": "EASY",
  "notes": "Felt good, kept it conversational.",
  "auto_marked_session": {
    "session_id": "uuid",
    "title": "Easy Run",
    "week_number": 3
  }
}
```
- `auto_marked_session`: present if a plan session was auto-marked; `null` otherwise.

**Errors**:
- `400 INVALID_RUN_DATE` — date is in the future
- `400 INVALID_DISTANCE` — distance out of range
- `400 INVALID_DURATION` — duration out of range

---

### GET /runs
List all logged runs for the authenticated user, reverse-chronological.

**Response 200**:
```json
{
  "runs": [
    {
      "run_id": "uuid",
      "date": "2026-06-26",
      "distance_km": 8.5,
      "distance_miles": 5.3,
      "duration_minutes": 55,
      "pace_per_km": "6:28",
      "pace_per_mile": "10:24",
      "effort_label": "EASY",
      "notes": "...",
      "linked_session_id": "uuid | null"
    }
  ]
}
```

---

### DELETE /runs/:run_id
Delete a logged run. If the run auto-marked a plan session, that session reverts to `INCOMPLETE`.

**Response 200**:
```json
{
  "deleted": true,
  "reverted_session_id": "uuid | null"
}
```

**Errors**:
- `404 RUN_NOT_FOUND` — run does not exist or does not belong to user

---

## Session Completion Endpoints

### PATCH /sessions/:session_id/completion
Manually set the completion status of a session.

**Request body**:
```json
{
  "status": "COMPLETE_MANUAL"
}
```
- `status`: one of `"COMPLETE_MANUAL" | "SKIPPED" | "INCOMPLETE"`

**Response 200**:
```json
{
  "session_id": "uuid",
  "completion_status": "COMPLETE_MANUAL"
}
```

**Errors**:
- `404 SESSION_NOT_FOUND` — session does not exist or does not belong to user
- `400 INVALID_STATUS` — status value not in allowed set
- `409 SESSION_AUTO_COMPLETED` — session was auto-completed by a logged run; delete the run to revert it

---

## Updated Session Response Shape

The existing `GET /plans/current`, `GET /plans/:plan_id/weeks/:week_id`, and `GET /sessions/:session_id` responses gain two new fields on each session object:

```json
{
  "session_id": "...",
  "completion_status": "INCOMPLETE | COMPLETE_MANUAL | COMPLETE_AUTO | SKIPPED",
  "linked_run_id": "uuid | null",
  ...existing fields...
}
```

---

## Updated Week Response Shape

The existing week response gains a completion summary:

```json
{
  "week_id": "...",
  "completion_summary": {
    "total_sessions": 5,
    "active_sessions": 4,
    "completed_sessions": 2,
    "skipped_sessions": 1,
    "incomplete_sessions": 1
  },
  ...existing fields...
}
```
- `active_sessions`: excludes REST sessions
- `completed_sessions`: count of `COMPLETE_MANUAL` + `COMPLETE_AUTO`
