# Data Model: Quality Run Types

## Schema Changes

### 1. `SessionType` enum — new values

```prisma
enum SessionType {
  WALK_RUN
  EASY_RUN
  LONG_RUN
  FARTLEK       // NEW: unstructured speed play
  TEMPO_RUN     // NEW: sustained comfortably-hard effort
  INTERVAL_RUN  // NEW: structured fast repetitions with recovery
  STRENGTH
  REST
}
```

**Migration**: `npx prisma migrate dev --name add_quality_session_types`

No backfill needed. Existing `Session` rows retain their existing `SessionType` values. New enum values are only used by the updated plan generator for plans created after this feature ships.

### 2. `Session` model — no new columns

The three new session types use all existing `Session` columns:

| Column | FARTLEK | TEMPO_RUN | INTERVAL_RUN |
|---|---|---|---|
| `sessionType` | `FARTLEK` | `TEMPO_RUN` | `INTERVAL_RUN` |
| `title` | "Fartlek Run" | "Tempo Run" | "Interval Run" |
| `targetDurationMinutes` | 30–45 min | 25–40 min | 35–50 min (includes recovery) |
| `targetDistanceKm` | null | null | null |
| `difficultyLabel` | `MODERATE` | `HARD` | `HARD` |
| `descriptionStatus` | `PENDING` → `READY` | same | same |
| `completionStatus` | `INCOMPLETE` | same | same |
| `exercises` | null | null | null |

`targetDistanceKm` is null for all quality sessions — effort is communicated qualitatively per FR-008, not as a pace/distance target.

### 3. `TrainingPlan` response — new optional fields

The formatted plan response (from `plan-service.ts`) gains two optional fields:

```typescript
{
  plan_id: string
  // ... existing fields ...
  quality_sessions_excluded: boolean        // NEW
  quality_exclusion_reason: string | null   // NEW
}
```

`quality_sessions_excluded` is `true` only for REGULARLY_5K users with `availableDaysPerWeek === 2`. When `true`, `quality_exclusion_reason` contains a plain-language explanation (see contracts/api.md). For all other users, both fields are `false` / `null`.

---

## Quality Session Duration Constants

Durations scale linearly with week number within each phase. These are target ranges:

### FARTLEK
- Start: 30 min (first fartlek week)
- Peak: 45 min (at tempo introduction week)
- Structure: total session duration, not split into segments (fartlek is self-directed)

### TEMPO_RUN
- Start: 25 min (first tempo week)
- Peak: 40 min (at interval introduction week)
- Taper: peak × 0.6 (≥40% reduction per FR-007)

### INTERVAL_RUN
- Start: 35 min total (including warm-up, reps, cool-down)
- Peak: 50 min total
- Taper: none — replaced by TEMPO_RUN in taper weeks (FR-007)

---

## Affected Services

| Service | Change |
|---|---|
| `plan-generator/algorithm.ts` | Assigns FARTLEK / TEMPO_RUN / INTERVAL_RUN to run days for REGULARLY_5K |
| `plan-generator/constants.ts` | Duration constants for each quality session type and phase thresholds |
| `run-service.ts` | `RUNNING_SESSION_TYPES` constant extended with 3 new types |
| `plan-service.ts` | `formatPlanResponse()` adds `quality_sessions_excluded` + reason |
| `llm/llm-service.ts` | System prompt updated; user prompt includes `sessionTypeInstruction` for quality types |
| `queue/description-worker.ts` | Fallback descriptions added for 3 new types |

---

## Mobile Type Changes

`apps/mobile/src/store/plan-store.ts`:

```typescript
// Before
export type SessionType = 'WALK_RUN' | 'EASY_RUN' | 'LONG_RUN' | 'STRENGTH' | 'REST'

// After
export type SessionType = 'WALK_RUN' | 'EASY_RUN' | 'LONG_RUN' | 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | 'STRENGTH' | 'REST'
```

`apps/mobile/src/screens/plan/WeekDetailScreen.tsx`:

```typescript
// SESSION_ICONS additions
FARTLEK: '⚡',
TEMPO_RUN: '🔥',
INTERVAL_RUN: '⏱️',

// RUN_TYPES additions (for accent border + accentLight background)
const RUN_TYPES = new Set(['WALK_RUN', 'EASY_RUN', 'LONG_RUN', 'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'])
```

Session labels in `SessionDetailScreen.tsx` are already derived from `session.sessionType.replace(/_/g, ' ')` — "TEMPO_RUN" → "TEMPO RUN", "INTERVAL_RUN" → "INTERVAL RUN", "FARTLEK" → "FARTLEK". No label mapping needed.
