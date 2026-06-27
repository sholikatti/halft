# API Contract Changes: Quality Run Types

This feature adds no new endpoints. All changes are extensions to existing response shapes.

---

## `GET /api/v1/plans/current` — Plan Response (extended)

Two new top-level fields added to the plan object:

```json
{
  "plan_id": "...",
  "status": "ACTIVE",
  "total_weeks": 12,
  "start_date": "2026-06-26",
  "race_date": "2026-12-31",
  "quality_sessions_excluded": true,
  "quality_exclusion_reason": "Quality workouts like tempo runs and fartlek sessions aren't included in your plan because training 2 days a week doesn't leave enough recovery time between hard efforts. Adding them would increase your injury risk. Focus on building your aerobic base — you're making great progress.",
  "weeks": [ ... ]
}
```

**`quality_sessions_excluded`**: `boolean`. `true` only when the user is REGULARLY_5K with `availableDaysPerWeek === 2`. `false` for all other users.

**`quality_exclusion_reason`**: `string | null`. Plain-language explanation when `quality_sessions_excluded` is `true`; `null` otherwise. Must not reference technical terms (no "periodisation", "VO2 max", etc.).

---

## Session Object — new `session_type` values

The `session_type` field in session responses now accepts three additional values:

| Value | Title | Difficulty | Target Distance |
|---|---|---|---|
| `"FARTLEK"` | "Fartlek Run" | `"MODERATE"` | `null` |
| `"TEMPO_RUN"` | "Tempo Run" | `"HARD"` | `null` |
| `"INTERVAL_RUN"` | "Interval Run" | `"HARD"` | `null` |

Example session object (Tempo Run):

```json
{
  "session_id": "abc-123",
  "week_number": 7,
  "day_of_week": 3,
  "session_type": "TEMPO_RUN",
  "title": "Tempo Run",
  "description": "Today you'll run for 28 minutes at a comfortably hard effort — around 80–85% of your maximum. You should be able to say a few words but not hold a full sentence.",
  "coaching_tip": "Start 10% slower than you think you need to. The second half of a tempo run should feel harder than the first.",
  "target_duration_minutes": 28,
  "target_distance_km": null,
  "difficulty_label": "HARD",
  "description_status": "READY",
  "completion_status": "INCOMPLETE",
  "linked_run_id": null
}
```

---

## Auto-Mark Behaviour — quality sessions eligible

`POST /api/v1/runs` auto-mark logic now considers FARTLEK, TEMPO_RUN, and INTERVAL_RUN as eligible session types in addition to WALK_RUN, EASY_RUN, and LONG_RUN.

No change to the request or response shape of `POST /runs`. The `auto_marked_session` field in the response will now include quality sessions when matched:

```json
{
  "run_id": "...",
  "date": "2026-08-15",
  "distance_km": 9.5,
  "distance_miles": 5.9,
  "duration_minutes": 42,
  "pace_per_km": "4:25",
  "pace_per_mile": "7:07",
  "effort_label": "HARD",
  "notes": null,
  "auto_marked_session": {
    "session_id": "xyz-789",
    "title": "Tempo Run",
    "week_number": 7
  }
}
```

---

## Structured Log Events (new)

Two new structured log events per FR-014 and FR-015:

**Plan generator — quality session assigned:**
```json
{
  "event": "quality_session_assigned",
  "sessionType": "TEMPO_RUN",
  "weekNumber": 7,
  "experienceLevel": "REGULARLY_5K",
  "planId": "..."
}
```

**Session completion — quality session completed:**
```json
{
  "event": "session_completed",
  "sessionId": "...",
  "sessionType": "TEMPO_RUN",
  "completionStatus": "COMPLETE_AUTO",
  "userId": "..."
}
```

(The session completion log is the same existing structure; `sessionType` is already included in current session completion logs via the existing `session_completed` event.)
