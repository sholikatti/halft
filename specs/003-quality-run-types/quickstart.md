# Quickstart Validation Guide: Quality Run Types

## Prerequisites

- API server running: `cd apps/api && npm run dev`
- Mobile/web app running: `cd apps/mobile && npx expo start --web`
- A REGULARLY_5K user with a completed active plan (≥16 weeks)
- A NEVER/OCCASIONALLY user with an active plan (for negative validation)
- Valid JWT tokens for each user

---

## Scenario 1: REGULARLY_5K Plan Contains Quality Sessions in the Right Order

**Goal**: Confirm fartlek → tempo → intervals progression appears at the expected weeks.

```bash
TOKEN="<regularly_5k_jwt>"
BASE="http://localhost:3000/api/v1"

curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" | \
  python3 -c "
import json, sys
data = json.load(sys.stdin)
print('quality_sessions_excluded:', data['quality_sessions_excluded'])
for w in data['weeks']:
  quality = [s for s in w['sessions'] if s['session_type'] in ['FARTLEK','TEMPO_RUN','INTERVAL_RUN']]
  if quality:
    print(f\"Week {w['week_number']}: {quality[0]['session_type']}\")
"
```

**Expected output** (16-week plan):
```
quality_sessions_excluded: False
Week 5: FARTLEK
Week 6: FARTLEK
Week 7: FARTLEK
Week 8: FARTLEK
Week 9: TEMPO_RUN
...
Week 13: INTERVAL_RUN
...
Week 15: TEMPO_RUN   ← taper: reverts to tempo
Week 16: TEMPO_RUN   ← taper: reverts to tempo
```

No quality sessions in recovery weeks (typically week 4, 8, 12 depending on build cycle).

---

## Scenario 2: NEVER/OCCASIONALLY Plan Has No Quality Sessions

**Goal**: Confirm beginner plans are unaffected.

```bash
TOKEN="<never_or_occasionally_jwt>"
curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" | \
  python3 -c "
import json, sys
data = json.load(sys.stdin)
quality_types = {'FARTLEK','TEMPO_RUN','INTERVAL_RUN'}
found = [(w['week_number'], s['session_type'])
         for w in data['weeks']
         for s in w['sessions']
         if s['session_type'] in quality_types]
print('Quality sessions found:', found or 'None — PASS')
"
```

**Expected**: `Quality sessions found: None — PASS`

---

## Scenario 3: REGULARLY_5K User with 2 Available Days Sees Exclusion Notice

**Goal**: Confirm the plan response includes the exclusion flag and the app shows the notice.

```bash
TOKEN="<regularly_5k_2day_jwt>"
curl -s "$BASE/plans/current" -H "Authorization: Bearer $TOKEN" | \
  python3 -c "
import json, sys
data = json.load(sys.stdin)
print('excluded:', data['quality_sessions_excluded'])
print('reason:', data['quality_exclusion_reason'])
"
```

**Expected**:
```
excluded: True
reason: Quality workouts like tempo runs and fartlek sessions aren't included in your plan because training 2 days a week doesn't leave enough recovery time...
```

**In the app**: Open Plan tab → Plan Overview. A notice banner should be visible below the plan header, containing the exclusion reason text.

---

## Scenario 4: Quality Session Auto-Mark Works

**Goal**: Log a run on the date of a fartlek/tempo/interval session and confirm it auto-marks.

1. Find a REGULARLY_5K plan with a fartlek session in the current week. Note its date.
2. Log a run for that date:

```bash
curl -s -X POST "$BASE/runs" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"date\":\"<fartlek_date>\",\"distance_km\":8,\"duration_minutes\":40,\"effort_label\":\"MODERATE\"}" | \
  python3 -c "import json,sys; r=json.load(sys.stdin); print('auto_marked:', r.get('auto_marked_session'))"
```

**Expected**: `auto_marked_session` is not null and references the fartlek session.

3. Open the Plan tab → Week Detail → confirm fartlek session shows ✓ completion indicator.

---

## Scenario 5: Quality Session Detail Screen

**Goal**: Confirm quality sessions display correctly with effort cues.

1. Tap any TEMPO_RUN session in the Plan tab.

**Expected**:
- Session type label reads "TEMPO RUN" (not "EASY RUN" or generic).
- Description references a conversational effort analogy AND an effort percentage (e.g., "80–85%").
- Coaching tip is specific to tempo running (e.g., references sustained effort or starting conservatively).
- Difficulty badge shows "HARD".
- "Mark as Done" and "Skip" buttons are present.

2. Tap any INTERVAL_RUN session.

**Expected**:
- Description mentions repetitions and recovery period (e.g., "5 x 4 minutes").
- Effort percentage is higher (e.g., "90–95%").
- Difficulty badge shows "HARD".

3. Tap any FARTLEK session.

**Expected**:
- Description explains alternating faster/slower efforts.
- Effort percentage is lower (e.g., "70–80%").
- Difficulty badge shows "MODERATE".

---

## Scenario 6: Week Detail Visual Distinction

**Goal**: Confirm quality sessions stand out visually from easy runs.

1. Open Week 7 (or the first tempo week) in the Plan tab.

**Expected**:
- The TEMPO_RUN row has a distinct icon (🔥) different from the EASY_RUN icon (🏃).
- The TEMPO_RUN row has the same orange left-border accent as other running sessions.
- The TEMPO_RUN row label reads "Tempo Run", not "Easy Run".

See [contracts/api.md](contracts/api.md) for full request/response shapes.
See [data-model.md](data-model.md) for schema and duration details.
