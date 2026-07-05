# Quickstart Validation Guide: Adaptive Feedback Loop

## Prerequisites

- API server running: `cd apps/api && npm run dev`
- Mobile/web app running: `cd apps/mobile && npx expo start --web`
- A test user with an active plan containing at least one upcoming non-recovery, non-taper week and at least one upcoming quality session (FARTLEK/TEMPO_RUN/INTERVAL_RUN) within 7 days
- Valid JWT token for that user

```bash
TOKEN="<test_user_jwt>"
BASE="http://localhost:3000/api/v1"
```

---

## Scenario 1: Effort Divergence Eases Next Week's Volume

**Goal**: Confirm two consecutive HARD-effort easy/long runs reduce the next eligible week by 10%.

```bash
# Log two easy runs on dates matching planned EASY_RUN sessions, both effort HARD
curl -s -X POST "$BASE/runs" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"date":"2026-07-01","distance_km":6,"duration_minutes":40,"effort_label":"HARD"}'

curl -s -X POST "$BASE/runs" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"date":"2026-07-03","distance_km":8,"duration_minutes":52,"effort_label":"HARD"}'
```

**Expected**: The second response includes a `triggered_adjustment` object with `trigger_type: "EFFORT_DIVERGENCE"` and an explanation naming the before/after distances.

```bash
curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" | python3 -c "
import json, sys
data = json.load(sys.stdin)
print(data['latest_adjustment'])
"
```

**Expected output**: A non-null object with `trigger_type: "EFFORT_DIVERGENCE"` and a plain-language `explanation`.

---

## Scenario 2: Cooldown Prevents a Second Effort-Divergence Adjustment

**Goal**: Confirm no second adjustment fires within 14 days of the first.

```bash
# Log two more HARD-effort easy runs shortly after Scenario 1
curl -s -X POST "$BASE/runs" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"date":"2026-07-05","distance_km":6,"duration_minutes":40,"effort_label":"HARD"}'

curl -s -X POST "$BASE/runs" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"date":"2026-07-07","distance_km":6,"duration_minutes":40,"effort_label":"HARD"}' | python3 -c "
import json, sys
data = json.load(sys.stdin)
print('triggered_adjustment' in data)
"
```

**Expected output**: `False` — no second adjustment within the 14-day window.

---

## Scenario 3: Pain-Signal Converts the Next Quality Session

**Goal**: Confirm two "minor ache or pain" skips within 14 days convert the next quality session to an easy run.

```bash
# Find an upcoming quality session id and an INCOMPLETE session id to skip
curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" > /tmp/plan.json

# Skip two sessions with reason MINOR_PAIN
curl -s -X PATCH "$BASE/sessions/<session_id_1>/completion" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"SKIPPED","skip_reason":"MINOR_PAIN"}'

curl -s -X PATCH "$BASE/sessions/<session_id_2>/completion" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"SKIPPED","skip_reason":"MINOR_PAIN"}'
```

**Expected**: The second response includes `triggered_adjustment` with `trigger_type: "PAIN_SIGNAL"`.

```bash
curl -s "$BASE/plans/current/adjustments" -H "Authorization: Bearer $TOKEN"
```

**Expected output**: A list containing the pain-signal adjustment, with an explanation that does not name any injury or condition.

```bash
curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" | python3 -c "
import json, sys
data = json.load(sys.stdin)
for w in data['weeks']:
  for s in w['sessions']:
    if s['session_type'] == 'EASY_RUN' and s.get('title') == 'Easy Run':
      pass  # confirm previously-quality session now shows EASY_RUN
"
```

**Expected**: The session that was previously FARTLEK/TEMPO_RUN/INTERVAL_RUN now has `session_type: "EASY_RUN"` and `difficulty_label: "EASY"`.

---

## Scenario 4: Logistics Skips Never Change the Plan

**Goal**: Confirm "Busy" and "Not feeling it" skips never trigger an adjustment.

```bash
curl -s -X PATCH "$BASE/sessions/<session_id_3>/completion" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"SKIPPED","skip_reason":"BUSY"}' | python3 -c "
import json, sys
print('triggered_adjustment' in json.load(sys.stdin))
"
```

**Expected output**: `False`.

---

## Scenario 5: Adjustment Banner Visible in the App

**Goal**: Confirm the runner sees the adjustment without navigating anywhere.

1. Open the web app, log in as the test user from Scenario 1 or 3.
2. Land on the Home screen — confirm a banner is visible summarizing the most recent adjustment with a plain-language explanation.
3. Tap the banner — confirm it navigates to the Adjustment History screen, listing all adjustments most-recent-first.
4. For a user with no adjustments, confirm the history screen shows an encouraging empty state, not an error.

---

## Scenario 6: Skip Without a Reason Still Works

**Goal**: Confirm a skip reason is never required.

```bash
curl -s -X PATCH "$BASE/sessions/<session_id_4>/completion" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"SKIPPED"}'
```

**Expected**: `200 OK`, `skip_reason: null` in the response, no error.
