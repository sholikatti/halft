# Quickstart Validation Guide: Run Tracking, Plan Completion & UI Redesign

## Prerequisites

- API server running: `cd apps/api && npm run dev`
- Mobile/web app running: `cd apps/mobile && npx expo start --web`
- A user with a completed onboarding and an active training plan (user-web-002)
- Valid JWT token set in `App.tsx`

## Scenario 1: Log a Run and Auto-Mark a Session

**Goal**: Verify that logging a run on a day with a planned session auto-marks it.

1. Open the app. Confirm the bottom tab bar shows **Plan** and **Log** tabs.
2. Tap the **Plan** tab → tap into any week → find a future Easy Run or Long Run session. Note the date.
3. Tap the **Log** tab → tap **Log a Run**.
4. Enter:
   - Date: the date of that session
   - Distance: any value (e.g., 8 km)
   - Duration: any value (e.g., 50 minutes)
5. Tap **Save**.

**Expected**:
- The run appears in the Log tab history with distance in km and miles, and calculated pace.
- Tap the Plan tab → navigate to that week → the session shows a ✓ completion indicator and "Logged run" badge.
- The week shows an updated completion summary (e.g., "1 of 4 sessions done").

---

## Scenario 2: Manual Session Completion and Skip

**Goal**: Verify manual complete and skip work independently of run logging.

1. In the Plan tab, navigate to any week with upcoming sessions.
2. Tap a Strength session → tap **Mark as Done**.

**Expected**: Session shows a ✓ indicator. Completion summary updates.

3. Tap an Easy Run session → tap **Skip**.

**Expected**: Session shows a distinct skipped indicator (e.g., strikethrough or grey). Skip does not count as "completed" in the summary.

---

## Scenario 3: Delete a Logged Run Reverts Session

**Goal**: Verify that deleting a run un-marks the auto-completed session.

1. Using the run logged in Scenario 1, go to the **Log** tab.
2. Delete that run entry (swipe or tap delete).

**Expected**:
- Run disappears from the log.
- The previously auto-marked session reverts to INCOMPLETE in the Plan tab.

---

## Scenario 4: Run on a Rest Day (No Auto-Mark)

**Goal**: Verify a logged run on a rest day is saved but does not mark anything.

1. Find a week with a REST day. Note the date.
2. Log a run on that date via the Log tab.

**Expected**:
- Run appears in the log.
- No session is auto-marked. The `auto_marked_session` field in the API response is `null`.

---

## Scenario 5: UI Redesign Checklist

**Goal**: Verify the redesigned UI meets the design spec.

1. **Onboarding** — clear the DB and go through onboarding:
   - Each question screen: content is centered both horizontally and vertically.
   - Only one question visible at a time with ample breathing room.

2. **Plan Overview** — verify:
   - White background, #111 dark text.
   - Orange (#FF6B35) used only for accent (stats, primary buttons, completion indicators).
   - No competing colors (no blue links, no grey buttons with color).

3. **Week Detail** — verify:
   - Completion summary visible at the top.
   - Sessions show status indicators (complete ✓, skipped, incomplete).
   - Consistent padding on all rows.

4. **Session Detail** — verify:
   - Clean type hierarchy: title large, description body, coaching tip in accent-tinted box.

5. **Log Tab** — verify:
   - Run list entries are clean, show km + miles + pace.
   - "Log a Run" is a prominent accent-colored primary button.

---

## API Smoke Tests (curl)

```bash
TOKEN="<your-jwt>"
BASE="http://localhost:3000/api/v1"

# Log a run
curl -s -X POST $BASE/runs \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"date":"2026-06-28","distance_km":8.5,"duration_minutes":55,"effort_label":"EASY"}'

# List runs
curl -s $BASE/runs -H "Authorization: Bearer $TOKEN"

# Manually complete a session (replace SESSION_ID)
curl -s -X PATCH $BASE/sessions/SESSION_ID/completion \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"COMPLETE_MANUAL"}'

# Delete a run (replace RUN_ID)
curl -s -X DELETE $BASE/runs/RUN_ID -H "Authorization: Bearer $TOKEN"
```

See [contracts/api.md](contracts/api.md) for full request/response shapes.
See [data-model.md](data-model.md) for schema details.
