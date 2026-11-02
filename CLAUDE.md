# Halft

Half-marathon training app for beginner runners. Generates a progressive multi-week training plan from a 5-step onboarding flow, lets users log runs, and uses Claude Haiku (via BullMQ) to write session descriptions async.

**Monorepo:** `apps/api/` (Fastify) + `apps/mobile/` (Expo). Specs live in `specs/`.

---

## Stack

| Layer | Tech |
|---|---|
| Mobile | React Native 0.85 / Expo SDK 56 — runs as web via Metro |
| State | Zustand |
| API | Fastify 5, Node.js 22, TypeScript |
| ORM | Prisma 7 with PrismaPg adapter |
| DB | PostgreSQL (local DB: `halft`) |
| Queue | BullMQ + Redis |
| AI | Anthropic SDK — Claude Haiku |

---

## Setup

1. PostgreSQL and Redis must be running locally.
2. Copy `apps/api/.env.example` to `apps/api/.env` and fill in `ANTHROPIC_API_KEY`. The example uses DB name `halft`.
3. From `apps/api/`: `npx prisma migrate dev` to apply migrations.

---

## Running things

**API** — from `apps/api/`:
```bash
npx tsx src/server.ts        # no watch mode — restart manually after changes
npm run test:unit            # unit tests
npm run test:integration     # integration tests — run files individually, not together (DB state conflicts)
```

**Mobile** — from `apps/mobile/`:
```bash
npx expo start               # press i for iOS Simulator (iPhone 16 Pro, iOS 18.3)
```
HealthKit requires a real device + `npx expo run:ios` (not available in Simulator or Expo Go).

---

## Where things live

```
apps/api/src/
  server.ts                          # registers all routes under /api/v1
  routes/auth/                       # POST /auth/register, /auth/login
  routes/onboarding/                 # POST /start, PATCH /progress, POST /complete
  routes/plans/                      # GET /plans/current
                                     # GET /plans/:id/weeks/:id
                                     # PATCH /plans/current/race-date
                                     # PATCH /sessions/:id/completion
                                     # GET /plans/current/adjustments
  routes/runs/                       # POST /runs, GET /runs, DELETE /runs/:id
  services/plan-generator/algorithm.ts   # rule-based plan logic
  services/plan-service.ts               # formatPlanResponse, formatWeekResponse
  services/queue/description-worker.ts   # Claude session description generation
  db/schema.prisma                   # ← non-standard path (not prisma/schema.prisma)

apps/mobile/src/
  navigation/RootNavigator.tsx       # auth gate → onboarding → 3-tab app (Home/Plan/Log)
  screens/home/HomeScreen.tsx        # default tab: greeting, today's session, race countdown
  screens/auth/, onboarding/, plan/, log/, settings/
  services/api-client.ts             # fetch wrapper; token in localStorage (web) / memory (native)
  theme.ts                           # design tokens — edit here, not inline
```

---

## Feature status

| Spec | Feature | Status |
|---|---|---|
| 001 | Onboarding + plan generation | Done |
| 002 | Run tracking + UI redesign | Done |
| 003 | Quality run types (fartlek/tempo/interval) | Done |
| 004 | HealthKit + Strava integrations | **Next** — specced, not started |
| 005 | Adaptive feedback loop | Specced, not started |
| 006 | Progress dashboard | Specced, not started |

---

## Conventions

- **Design tokens:** all colors/spacing/typography come from `theme.ts`. Never hardcode values inline.
- **API responses:** snake_case JSON. Use `formatPlanResponse` / `formatWeekResponse` in `plan-service.ts` — don't build response objects ad hoc.
- **`is_race_week`** is computed at response time in `formatWeekResponse` (no DB column). Don't add one.
- **Token storage keys:** `@halft/auth_token`, `@halft/user_email`, `@halft/user_first_name`.
- **Spec workflow:** new features follow speckit — `spec.md` → `plan.md` → `tasks.md` in `specs/<feature>/`.

---

## Known bugs

- **iOS token loss on restart** — auth token is in-memory on native (AsyncStorage was removed due to native build failures). User must log in again after every app restart. This is a **launch blocker**. A fix is planned — discuss the approach before touching `api-client.ts` or auth storage.

---

## Rules

- **Ask before changing `apps/api/src/db/schema.prisma`** — migrations affect production data.
- **Run `npm run test:unit` and `npm run test:integration` from `apps/api/` before marking any API task done.**
- Don't add AsyncStorage back without first discussing the native build implications.
- Don't add an `is_race_week` column to the DB — intentionally derived at response time.

<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan:
specs/004-healthkit-strava-integrations/plan.md
<!-- SPECKIT END -->
