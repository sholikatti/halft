# Halft — Project Context

Half-marathon training app for beginner runners. Generates a multi-week training plan from an onboarding flow, adapts it as the user logs runs, and uses Claude (Haiku) to generate session descriptions via BullMQ.

**Working directory:** `/Users/shreyaholikatti/my-project/`

---

## Stack

| Layer | Technology |
|---|---|
| Mobile | React Native 0.85 / Expo SDK 56 — runs as web via Metro bundler |
| State | Zustand |
| API | Fastify 5, Node.js 22, TypeScript |
| ORM | Prisma 7 + pg adapter (PrismaPg) |
| Database | PostgreSQL (`halft` DB locally) |
| Queue | BullMQ + Redis |
| AI | Anthropic SDK — Claude Haiku |

---

## Project Structure

```
my-project/
├── apps/
│   ├── api/                        # Fastify API
│   │   └── src/
│   │       ├── server.ts           # entry point, registers all routes
│   │       ├── routes/auth/        # POST /auth/register, /auth/login
│   │       ├── routes/onboarding/  # POST /onboarding/start, PATCH /onboarding/progress, POST /onboarding/complete
│   │       ├── routes/plans/       # GET /plans/current, GET /plans/current/weeks/:id, PATCH /plans/current/race-date
│   │       ├── routes/runs/        # CRUD for logged runs + session completion
│   │       ├── services/
│   │       │   ├── plan-generator/algorithm.ts   # rule-based plan generation
│   │       │   ├── plan-service.ts               # formatPlanResponse, formatWeekResponse
│   │       │   ├── onboarding-service.ts
│   │       │   ├── run-service.ts
│   │       │   ├── llm/llm-service.ts            # Claude session descriptions
│   │       │   └── queue/description-worker.ts   # BullMQ worker
│   │       ├── plugins/auth.ts     # @fastify/jwt
│   │       └── db/client.ts        # PrismaClient singleton
│   └── mobile/
│       └── src/
│           ├── navigation/
│           │   ├── RootNavigator.tsx    # auth gate → onboarding → 3-tab app
│           │   ├── PlanNavigator.tsx    # PlanOverview → WeekDetail → SessionDetail
│           │   └── LogNavigator.tsx
│           ├── screens/
│           │   ├── auth/AuthScreen.tsx
│           │   ├── home/HomeScreen.tsx           # default tab: greeting, today's session, race countdown
│           │   ├── onboarding/                   # 5 steps
│           │   ├── plan/                         # PlanOverview, WeekDetail, SessionDetail, AdjustmentHistory
│           │   ├── log/                          # LogRun, RunLog, Progress
│           │   └── settings/SettingsDrawer.tsx
│           ├── store/
│           │   ├── plan-store.ts
│           │   ├── run-store.ts
│           │   └── onboarding-store.ts
│           ├── services/api-client.ts   # fetch wrapper, token/email in localStorage (web) or memory (native)
│           └── theme.ts                 # warm off-white #FAF8F5, sage green #7A8C6E, Nunito font
└── specs/                          # one dir per feature: spec.md, plan.md, tasks.md
```

---

## How to Run

**API** — from `apps/api/`:
```bash
npx tsx src/server.ts
```
No watch mode — restart manually after changes. Routes under `/api/v1`.

**Mobile** — from `apps/mobile/`:
```bash
npx expo start   # press i for iOS Simulator
```
iOS Simulator: iPhone 16 Pro, iOS 18.3. Requires macOS Automation permission (Terminal → System Events).

For HealthKit (when implemented): requires `npx expo run:ios` (real device, can't use Simulator).

---

## Auth & Token Persistence

- `POST /api/v1/auth/register` + `/auth/login` — Node crypto.scrypt hashing, returns JWT
- Token stored in `localStorage` on web, in-memory on native (AsyncStorage was removed — caused native build failures)
- **Known issue:** token lost on iOS app restart (in-memory only on native)
- Storage keys: `@halft/auth_token`, `@halft/user_email`, `@halft/user_first_name`

---

## Plan Generation

- Rule-based algorithm in `algorithm.ts` — no LLM involvement in structure
- Session descriptions generated async via BullMQ + Claude Haiku after plan is created
- Quality sessions (FARTLEK, TEMPO_RUN, INTERVAL_RUN) unlock for REGULARLY_5K users with 3+ days/week
- 2-day/week users get easy runs only + a banner explaining why
- No week cap — plan spans full duration until race date
- Race week: REST all days except pre-race EASY_RUN shakeout day before + LONG_RUN "Race Day" on race day
- `formatWeekResponse` computes `is_race_week` at response time (no DB column) by checking if `raceDate` falls in the week's date range

---

## UI Design System (`theme.ts`)

- Background: `#FAF8F5` (warm off-white)
- Accent: `#7A8C6E` (sage green)
- Text: `#2C2C2A` (warm charcoal)
- Font: Nunito (400/600/700) via `useFonts` in `App.tsx`
- Icons: Lucide
- REST rows: flat, no card, Moon icon
- Active session rows: shadow-card with left sage accent border
- Onboarding option cards: white shadow-card, selected = accentLight + CheckCircle2 icon

---

## Features Built

| Feature | Status |
|---|---|
| 5-step onboarding flow | Complete |
| Rule-based plan generation | Complete |
| LLM session descriptions (BullMQ) | Complete |
| Quality run types (fartlek/tempo/interval) | Complete |
| Full UI redesign (mauvenco aesthetic) | Complete |
| Race date editing + race week generation | Complete |
| Real auth (register/login/JWT) | Complete |
| Home/Dashboard screen | Complete |
| iOS Simulator support | Complete |
| Run logging + session completion marking | Complete |
| HealthKit & Strava integrations | **Specced, not started** |

---

## Next Feature: HealthKit & Strava (Feature 004)

Spec + plan + tasks at `specs/004-healthkit-strava-integrations/`. 40 tasks across 4 phases.

- **P1 — HealthKit auto-sync** (iOS real device only, `react-native-health`, pull-based from mobile on foreground)
- **P2 — Strava auto-sync** (OAuth2 server-side token exchange, BullMQ polling every 15 min)
- **P3 — Write planned sessions to Apple Health**
- **P4 — Manage/disconnect integrations UI**

Key decisions already made:
- Strava `client_secret` server-side only — mobile posts auth code to API, API exchanges for tokens
- Deep link scheme: `halft://`
- Activity matching: same calendar day + distance ±20% of session target
- 3 new DB tables needed: `IntegrationConnection`, `ExternalActivity`, `ActivityMatch`
- New env vars: `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`

---

## Known Issues / Deferred

- Token not persisted on native iOS between app restarts (in-memory fallback)
- Integration tests must be run individually — pre-existing DB state conflicts between test files
