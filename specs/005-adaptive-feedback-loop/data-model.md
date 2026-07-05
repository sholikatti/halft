# Data Model: Adaptive Feedback Loop

## Schema Changes

### 1. New enum: `SkipReason`

```prisma
enum SkipReason {
  BUSY
  FATIGUED
  MINOR_PAIN
  NOT_MOTIVATED
}
```

Mobile display copy (not stored, mapped client-side and in templated explanation strings):

| Value | Display Label |
|---|---|
| `BUSY` | "Busy" |
| `FATIGUED` | "Tired" |
| `MINOR_PAIN` | "Minor ache or pain" |
| `NOT_MOTIVATED` | "Not feeling it" |

### 2. New enum: `AdjustmentTriggerType`

```prisma
enum AdjustmentTriggerType {
  EFFORT_DIVERGENCE
  PAIN_SIGNAL
}
```

### 3. `Session` model — one new column

```prisma
model Session {
  // ...existing columns unchanged...
  skipReason SkipReason?
}
```

**Migration**: `npx prisma migrate dev --name add_skip_reason_and_adaptive_adjustment`

No backfill needed — nullable column, existing rows get `null`.

### 4. New model: `AdaptiveAdjustment`

```prisma
model AdaptiveAdjustment {
  id            String                @id @default(uuid())
  userId        String
  user          User                  @relation(fields: [userId], references: [id])
  planId        String
  plan          TrainingPlan          @relation(fields: [planId], references: [id])
  triggerType   AdjustmentTriggerType
  signalSummary Json
  changeSummary Json
  explanation   String
  createdAt     DateTime              @default(now())

  @@index([planId, triggerType, createdAt])
  @@index([userId, createdAt])
}
```

Add the inverse relations:

```prisma
model User {
  // ...existing fields...
  adaptiveAdjustments AdaptiveAdjustment[]
}

model TrainingPlan {
  // ...existing fields...
  adaptiveAdjustments AdaptiveAdjustment[]
}
```

**`signalSummary`** shape (varies by trigger type):

```typescript
// EFFORT_DIVERGENCE
{
  runIds: string[]           // the 2 LoggedRun ids that triggered it
  sessionIds: string[]       // their linked Session ids
  effortLabels: ['HARD', 'HARD']
}

// PAIN_SIGNAL
{
  skippedSessionIds: string[]  // the 2 Session ids skipped with MINOR_PAIN
  dates: string[]              // ISO dates of those skips
}
```

**`changeSummary`** shape (varies by trigger type):

```typescript
// EFFORT_DIVERGENCE
{
  weekId: string
  weekNumber: number
  volumeBeforeKm: number
  volumeAfterKm: number
  longRunBeforeKm: number
  longRunAfterKm: number
}

// PAIN_SIGNAL — session converted
{
  convertedSessionId: string
  fromType: 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN'
  toType: 'EASY_RUN'
  targetDurationMinutes: number
}

// PAIN_SIGNAL — no session to convert (FR-009)
{
  convertedSessionId: null
}
```

Both JSON shapes are internal/debuggable; the mobile app renders from `explanation` (already plain-language) plus a small set of formatted fields the adjustment-history endpoint exposes directly (see `contracts/api.md`) — mobile does not need to parse `signalSummary`/`changeSummary` itself.

---

## Existing Columns Reused (no changes needed)

| Column | Model | Used for |
|---|---|---|
| `effortLabel` | `LoggedRun` | Effort-divergence input signal (already exists, currently unused downstream) |
| `difficultyLabel` | `Session` | Compared against `effortLabel` to detect divergence |
| `completionStatus` | `Session` | `SKIPPED` status gates skip-reason capture |
| `totalDistanceKm` | `TrainingWeek` | Mutated by effort-divergence adjustment |
| `targetDistanceKm`, `targetDurationMinutes` | `Session` | Mutated by effort-divergence (scaled) and pain-signal (type conversion) adjustments |

---

## Plan Response — new field

`formatPlanResponse()` in `plan-service.ts` gains one new optional field:

```typescript
{
  plan_id: string
  // ...existing fields...
  latest_adjustment: {
    adjustment_id: string
    trigger_type: 'EFFORT_DIVERGENCE' | 'PAIN_SIGNAL'
    explanation: string
    created_at: string  // ISO date
  } | null
}
```

`latest_adjustment` is the most recent `AdaptiveAdjustment` row for the current plan (any trigger type), or `null` if none exist. This lets the Home/Plan Overview banner render from the existing plan fetch with no second network call, consistent with how `quality_sessions_excluded` was added directly to the plan response in spec 003.

---

## Session Response — new field

`formatSessionResponse()` in `plan-service.ts` gains one new field:

```typescript
{
  session_id: string
  // ...existing fields...
  skip_reason: 'BUSY' | 'FATIGUED' | 'MINOR_PAIN' | 'NOT_MOTIVATED' | null
}
```

---

## Affected Services

| Service | Change |
|---|---|
| `run-service.ts` | After auto-mark succeeds and `effortLabel` is set, call `checkEffortDivergence(userId, planId)` from the new adaptive-adjustment service |
| `plan-service.ts` | `updateSessionCompletion()` accepts optional `skipReason`; when `status === 'SKIPPED' && skipReason === 'MINOR_PAIN'`, calls `checkPainSignal(userId, planId)`. `formatPlanResponse()` adds `latest_adjustment`. `formatSessionResponse()` adds `skip_reason`. New `getAdjustmentHistory(userId, planId)` function. |
| `services/adaptive/adaptive-adjustment-service.ts` (new file) | `checkEffortDivergence()`, `checkPainSignal()` — the two trigger evaluators described in `research.md` |
| `routes/plans/index.ts` | `PATCH /sessions/:id/completion` accepts `skip_reason` in body; new `GET /plans/current/adjustments` route |

---

## Mobile Type Changes

`apps/mobile/src/store/plan-store.ts`:

```typescript
// New types
export type SkipReason = 'BUSY' | 'FATIGUED' | 'MINOR_PAIN' | 'NOT_MOTIVATED'
export type AdjustmentTriggerType = 'EFFORT_DIVERGENCE' | 'PAIN_SIGNAL'

export interface LatestAdjustment {
  adjustmentId: string
  triggerType: AdjustmentTriggerType
  explanation: string
  createdAt: string
}

// Session gains:
skipReason: SkipReason | null

// TrainingPlan gains:
latestAdjustment: LatestAdjustment | null
```

`apps/mobile/src/screens/plan/SessionDetailScreen.tsx`: skip flow presents the 4 reason options as a lightweight action sheet after tapping "Skip," consistent with the existing manual-complete tap target.

`apps/mobile/src/screens/home/HomeScreen.tsx` and/or `PlanOverviewScreen.tsx`: render an `AdjustmentBanner` when `plan.latestAdjustment` is present (see `plan.md` for placement decision).

New screen: `apps/mobile/src/screens/plan/AdjustmentHistoryScreen.tsx` — lists all adjustments for the current plan via the new endpoint.
