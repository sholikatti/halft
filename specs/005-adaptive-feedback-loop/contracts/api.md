# API Contract Changes: Adaptive Feedback Loop

## `PATCH /api/v1/sessions/:session_id/completion` — request body extended

```json
{
  "status": "SKIPPED",
  "skip_reason": "MINOR_PAIN"
}
```

**`skip_reason`**: optional string, one of `"BUSY"`, `"FATIGUED"`, `"MINOR_PAIN"`, `"NOT_MOTIVATED"`. Only accepted when `status` is `"SKIPPED"` — if present with any other status, the request is rejected with `400 INVALID_SKIP_REASON`. Omitting it is always valid; a skip never requires a reason.

Response shape gains one field:

```json
{
  "session_id": "abc-123",
  "completion_status": "SKIPPED",
  "session_type": "EASY_RUN",
  "skip_reason": "MINOR_PAIN"
}
```

If a pain-signal adjustment is triggered by this request, the response additionally includes:

```json
{
  "session_id": "abc-123",
  "completion_status": "SKIPPED",
  "session_type": "EASY_RUN",
  "skip_reason": "MINOR_PAIN",
  "triggered_adjustment": {
    "adjustment_id": "adj-456",
    "trigger_type": "PAIN_SIGNAL",
    "explanation": "You've mentioned some minor aches on your last two skipped sessions. We swapped Thursday's interval session for an easy run so you can keep moving without pushing through discomfort. If it's still bothering you in a few days, it's worth getting checked out by a professional."
  }
}
```

When no adjustment fires, `triggered_adjustment` is omitted entirely (not `null`) — existing clients that don't expect the field are unaffected.

---

## `POST /api/v1/runs` — response extended (existing endpoint, no request change)

If logging this run triggers an effort-divergence adjustment, the existing response gains a `triggered_adjustment` field, same shape as above:

```json
{
  "run_id": "...",
  "date": "2026-07-01",
  "distance_km": 6.0,
  "duration_minutes": 40,
  "effort_label": "HARD",
  "auto_marked_session": { "session_id": "...", "title": "Easy Run", "week_number": 6 },
  "triggered_adjustment": {
    "adjustment_id": "adj-789",
    "trigger_type": "EFFORT_DIVERGENCE",
    "explanation": "Your last two easy runs came in at a harder effort than planned. We've eased next week's distance from 32km to 29km so your training catches up with how your legs are actually feeling."
  }
}
```

---

## `GET /api/v1/plans/current` — response extended

One new top-level field:

```json
{
  "plan_id": "...",
  "status": "ACTIVE",
  "latest_adjustment": {
    "adjustment_id": "adj-789",
    "trigger_type": "EFFORT_DIVERGENCE",
    "explanation": "Your last two easy runs came in at a harder effort than planned. We've eased next week's distance from 32km to 29km so your training catches up with how your legs are actually feeling.",
    "created_at": "2026-07-01T14:32:00.000Z"
  },
  "weeks": [ ... ]
}
```

`latest_adjustment` is `null` when no adjustment has ever fired for this plan.

---

## `GET /api/v1/sessions/:session_id` — response extended

One new field:

```json
{
  "session_id": "...",
  "skip_reason": "MINOR_PAIN"
}
```

`skip_reason` is `null` unless the session's current `completion_status` is `SKIPPED` and a reason was given.

---

## `GET /api/v1/plans/current/adjustments` — new endpoint

Returns the full adjustment history for the runner's current plan, most-recent-first.

**Request**: none (authenticated user + their current plan is implied)

**Response** (200):

```json
{
  "adjustments": [
    {
      "adjustment_id": "adj-789",
      "trigger_type": "EFFORT_DIVERGENCE",
      "explanation": "Your last two easy runs came in at a harder effort than planned. We've eased next week's distance from 32km to 29km so your training catches up with how your legs are actually feeling.",
      "created_at": "2026-07-01T14:32:00.000Z"
    },
    {
      "adjustment_id": "adj-456",
      "trigger_type": "PAIN_SIGNAL",
      "explanation": "You've mentioned some minor aches on your last two skipped sessions. We swapped Thursday's interval session for an easy run so you can keep moving without pushing through discomfort. If it's still bothering you in a few days, it's worth getting checked out by a professional.",
      "created_at": "2026-06-28T09:10:00.000Z"
    }
  ]
}
```

**Response** (200, no adjustments yet):

```json
{ "adjustments": [] }
```

**Errors**:
- `404 NO_ACTIVE_PLAN` — same as other plan-scoped endpoints, when the runner has no active plan.

---

## Structured Log Events (new)

Per FR-014, one new structured log event, emitted once per triggered adjustment (either type):

```json
{
  "event": "adaptive_adjustment_applied",
  "triggerType": "EFFORT_DIVERGENCE",
  "userId": "...",
  "planId": "...",
  "weekNumber": 6,
  "explanation": "Your last two easy runs came in at a harder effort than planned. We've eased next week's distance from 32km to 29km so your training catches up with how your legs are actually feeling."
}
```

For `PAIN_SIGNAL` events, `weekNumber` is replaced with `sessionId` (the converted session, or `null` if none was available to convert):

```json
{
  "event": "adaptive_adjustment_applied",
  "triggerType": "PAIN_SIGNAL",
  "userId": "...",
  "planId": "...",
  "sessionId": "xyz-999",
  "explanation": "You've mentioned some minor aches on your last two skipped sessions. We swapped Thursday's interval session for an easy run so you can keep moving without pushing through discomfort. If it's still bothering you in a few days, it's worth getting checked out by a professional."
}
```
