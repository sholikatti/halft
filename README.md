# PaceCoach

A personalized half-marathon training app for beginner runners. PaceCoach generates a multi-week training plan tailored to your experience level, availability, and goal race date — then adapts alongside you as you log runs and progress toward race day.

## Features

- **Personalized plan generation** — onboarding flow collects your running experience, days available, strength training habits, and goal race date. A rule-based algorithm builds a safe, progressive plan; an LLM (Claude) generates session descriptions and coaching tips.
- **Quality run types** — FARTLEK, TEMPO, and INTERVAL sessions unlock for runners with a 5k+ base and 3+ training days per week.
- **Run logging** — log completed sessions and track weekly progress with a visual completion bar.
- **Race week & taper** — the final weeks automatically shift to a taper structure, ending with a pre-race shakeout and race day session.
- **Dynamic race date** — edit your goal race date at any time; the plan regenerates to fit the new timeline.
- **Home dashboard** — time-aware greeting, today's session card, race countdown, and weekly progress at a glance.
- **Auth** — email/password registration and login with JWT.
- **HealthKit & Strava integrations** *(in development)* — automatically detect completed runs and mark sessions complete without manual double-logging.

## Tech Stack

| Layer | Technology |
|---|---|
| Mobile | React Native 0.85 / Expo SDK 56 (iOS + Android) |
| State | Zustand |
| API | Fastify 5, Node.js 22, TypeScript |
| ORM | Prisma 7 |
| Database | PostgreSQL |
| Queue | BullMQ |
| AI | Anthropic SDK — Claude Haiku |

## Project Structure

```
my-project/
├── apps/
│   ├── api/          # Fastify API server
│   │   ├── src/
│   │   │   ├── routes/       # HTTP route handlers
│   │   │   ├── services/     # Business logic, plan generator, queue workers
│   │   │   └── db/           # Prisma schema + migrations
│   │   └── tests/
│   └── mobile/       # React Native / Expo app
│       ├── src/
│       │   ├── screens/      # All app screens
│       │   ├── services/     # API client, HealthKit, Strava auth
│       │   └── store/        # Zustand stores
│       └── tests/
└── specs/            # Feature specs, plans, and tasks (one directory per feature)
```

## Getting Started

### Prerequisites

- Node.js 22+
- PostgreSQL
- Expo CLI (`npm install -g expo-cli`)
- For iOS: Xcode with iOS Simulator runtime

### API

```bash
cd apps/api
npm install
# Copy .env.example to .env and fill in DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY
npx prisma migrate dev
npx tsx src/server.ts
```

The API runs on `http://localhost:3000` with all routes under `/api/v1`.

### Mobile

```bash
cd apps/mobile
npm install
npx expo start        # opens Expo dev menu
# press i for iOS Simulator, a for Android
```

For HealthKit support, a native build is required:

```bash
npx expo run:ios
```

## Running Tests

```bash
# API
cd apps/api && npm test

# Mobile
cd apps/mobile && npm test
```

> API integration tests must be run individually (not with `--runInBand`) due to pre-existing DB state between test files.

## Environment Variables

| Variable | Where | Description |
|---|---|---|
| `DATABASE_URL` | API | PostgreSQL connection string |
| `JWT_SECRET` | API | Secret for signing auth tokens |
| `ANTHROPIC_API_KEY` | API | Claude API key for plan generation |
| `STRAVA_CLIENT_ID` | API | Strava OAuth app client ID *(feature 004)* |
| `STRAVA_CLIENT_SECRET` | API | Strava OAuth app client secret *(feature 004)* |
