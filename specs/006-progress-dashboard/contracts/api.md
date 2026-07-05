# API Contract Changes: Progress Dashboard

**None.** This feature makes no changes to any API endpoint, request shape, or response shape.

It consumes exactly the responses already returned today by:

- `GET /api/v1/runs` — unchanged. Already returns `run_id`, `date`, `distance_km`, `distance_miles`, `duration_minutes`, `pace_per_km`, `pace_per_mile`, `effort_label`, `notes`, `linked_session_id` per run.
- `GET /api/v1/plans/current` — unchanged. Already returns, per week, `week_id`, `week_number`, `start_date`, `end_date`, `total_distance_km`, `is_recovery_week`, `is_taper_week`, `is_race_week`, and `completion_summary` (`total_sessions`, `active_sessions`, `completed_sessions`, `skipped_sessions`, `incomplete_sessions`).

No new structured log events are introduced — this feature has no server-side component to log from (per `research.md` Decision 1). If a future iteration adds server-computed stats, that would be the point to introduce observability for it; this version has nothing running server-side to observe.
