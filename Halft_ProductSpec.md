# Halft — Product Specification

**Author**: Shreya Holikatti
**Last Updated**: July 2026
**Status**: Active development

---

## Overview

Halft is a mobile training app that generates personalized half-marathon plans for beginner runners and adapts those plans based on how training is actually going. Most training apps are static schedulers — they hand you a plan and assume you'll execute it. Halft treats the plan as a living document: it reacts to how your runs felt, why you skipped sessions, and whether you're trending in the right direction.

**Target user**: A beginner or intermediate runner preparing for their first half-marathon who wants structure and guidance without needing a personal coach.

**Platform**: iOS and Android (React Native / Expo SDK 56)

---

## Problem Statement

Beginner runners drop off training plans at high rates. The core failure modes are:

1. **Plans don't fit real life.** A generic 12-week plan built for a 5k runner makes no sense for someone who has never run before.
2. **Plans don't adapt.** If you're running your "easy" runs at maximum effort, the plan doesn't notice — it just keeps asking for more distance.
3. **Skips are dead ends.** Most apps mark a session missed and move on. They can't tell the difference between "I was busy" and "my shin is hurting."
4. **Progress is invisible.** Runners can't answer "am I actually improving?" without manually cross-referencing their run log against their plan.

Halft addresses all four.

---

## Feature Roadmap

### Feature 001 — Personalized Plan Generation ✅ Complete

**The problem**: A generic plan doesn't work for a complete beginner. The starting volume, session types, and progression pace all need to match where the runner actually is.

**What we built**:
- A 5-step onboarding flow that collects experience level (never run / runs occasionally / runs regularly at 5k+), available training days per week, goal race date, and existing strength training habits.
- A hybrid plan generator: a rule-based algorithm enforces safe training principles (the 10% weekly volume cap, correct session sequencing, minimum 10-week lead time to race day); Claude generates the session descriptions and coaching tips in plain language.
- Plans span from today to race day, including a taper and a race week with a pre-race shakeout and race day session.
- Strength training is woven in for runners who don't already lift, and scheduled around existing gym days for those who do.
- Onboarding progress is preserved if the user exits mid-flow.

**Key constraints**:
- Minimum 10-week runway to race day — plans generated within that window are rejected with a clear error.
- 2 days/week minimum; plan distributes sessions across those days.
- Race date can be edited post-generation; the plan regenerates automatically.

**Success metrics**:
- Plan skeleton visible within 3 minutes of starting onboarding.
- Full LLM-enriched session descriptions appear within 60 seconds of plan creation.
- Beginner and experienced runner plans differ by at least 30% in week 1 total distance.
- Zero plans generated for race dates under 10 weeks out.

---

### Feature 002 — Run Tracking & UI ✅ Complete

**The problem**: Runners need to log completed sessions quickly, and the interface needed to feel like a premium training product — not a spreadsheet.

**What we built**:
- Session logging with effort label (Easy / Moderate / Hard), actual distance, and duration.
- A reverse-chronological run history ("Log" tab).
- Full visual redesign across all screens: warm off-white background, sage green accent, Nunito font, soft card shadows.
- Home dashboard with time-aware greeting, today's session card, weekly progress bar, and race countdown.

---

### Feature 003 — Quality Run Types ✅ Complete

**The problem**: Runners with a 5k+ base doing 3+ days/week need more than easy runs to improve. A plan that never includes tempo or interval work isn't preparing them to race.

**What we built**:
- Three quality session types: FARTLEK, TEMPO_RUN, INTERVAL_RUN.
- Automatic unlock for runners at the REGULARLY_5K experience level with 3+ training days/week.
- Runners with fewer days or less experience see an in-app explanation of why quality sessions aren't included yet.

---

### Feature 004 — HealthKit & Strava Integrations 🔄 In Specification

**The problem**: Runners who use a GPS watch or Strava are logging their runs twice — once in the app they actually track with, and once in Halft. That friction increases drop-off.

**What we're building**:
- **HealthKit sync** (iOS, P1): Reads completed workouts automatically when the app is foregrounded. Matches them to planned sessions by date + distance (±20%), marks sessions complete, and creates a run log entry — no manual input required.
- **Strava sync** (cross-platform, P2): OAuth2 connection; a server-side BullMQ job polls the Strava API every 15 minutes per connected user and applies the same auto-match logic.
- **Write to Apple Health** (P3): Pushes planned sessions to HealthKit so runners can see upcoming workouts in their health apps.
- **Integrations management screen** (P4): Single-tap connect/disconnect with clear status.

**Key decisions**:
- Strava `client_secret` lives server-side only; the mobile app posts the auth code to the API and never touches the token.
- Auto-completed sessions are marked `COMPLETE_AUTO` (distinguishable from manual logs) and fully traceable to the external source.
- Strava free API rate limit (100 requests/15 min per user) is respected by design in the polling interval.

---

### Feature 005 — Adaptive Feedback Loop 🔄 In Specification

**The problem**: This is the core product differentiator. Today, the plan is static post-generation. A runner can log three "easy" runs at maximum effort and the coach won't notice. Competitors like Runna react to *missed* workouts but not to *how completed runs felt*.

**What we're building**:

**Effort divergence detection**: When a runner's last two easy or long runs (within 14 days) are both logged as Hard effort, the next eligible week's total distance and long run are reduced by 10%. A plain-language banner tells the runner exactly what happened and why.

**Skip reason capture**: Skipping a session now prompts a single, low-friction follow-up: "Busy", "Tired", "Minor ache or pain", or "Not feeling it". Providing a reason is optional — friction here risks runners avoiding logging skips entirely.

**Pain signal response**: If a runner skips two sessions with "Minor ache or pain" within 14 days, the next scheduled quality session within a week is converted to an easy run. The explanation is maximally conservative: no diagnosis, no clinical language, just encouragement to ease off and see a professional if it continues.

**Adjustment history**: Every automatic change creates a persistent record — what changed, what data triggered it, when. A dedicated screen shows this history. The plan overview surfaces a banner for the most recent change without requiring the runner to seek it out.

**Guardrails**:
- Independent 14-day cooldowns per trigger type (effort divergence and pain signal don't block each other).
- Volume reductions are capped at the runner's starting volume floor — the plan can't shrink below what a beginner started with.
- Quality sessions (tempo, interval, fartlek) are excluded from effort-divergence checks — they're designed to feel hard.

**Why this matters**: Every automatic change is explainable in plain language tied to specific logged data. This isn't just a safety feature — it's what makes the "AI coach" claim credible to a skeptical user.

---

### Feature 006 — Progress Dashboard 🔄 In Specification

**The problem**: Runners can log runs and see a list of them, but can't answer "am I actually improving?" or "am I keeping up with my plan?" without manually cross-referencing two screens.

**What we're building** (entirely client-side, no new API endpoints):
- **Planned vs. actual distance** — for every elapsed week, a side-by-side comparison of target vs. logged distance. Recovery and taper weeks are labeled so a lighter week doesn't read as falling behind.
- **Pace trend** — chronological view of the runner's most recent 10 runs' average pace.
- **Overall completion rate** — a single number: completed sessions ÷ total active sessions across all elapsed weeks of the current plan.
- **Consistency streak** — consecutive elapsed weeks at ≥80% session completion, framed positively. Doesn't go negative or alarming when broken.

Accessible via a "History / Progress" toggle inside the existing Log tab — no new bottom tab bar item.

---

## Technical Architecture

| Layer | Technology |
|---|---|
| Mobile | React Native 0.85 / Expo SDK 56 |
| State management | Zustand |
| API | Fastify 5, Node.js 22, TypeScript |
| ORM / DB | Prisma 7 + PostgreSQL |
| Queue | BullMQ (Strava polling, async plan enrichment) |
| AI | Anthropic SDK — Claude Haiku (session descriptions, coaching tips) |
| Auth | Email/password, JWT |

**Design principles embedded in the architecture**:
- Every AI-generated change to the plan is traceable to the specific data that caused it.
- Health-adjacent data (skip reasons, effort labels) is encrypted at rest and never shared with third parties.
- The plan generator's structure is rule-based (guaranteeing safety constraints); the LLM only touches descriptions and explanations, not the training logic itself.

---

## Design Principles

**1. Beginner-first**: Every screen, every label, every coach message is written for someone who has never followed a training plan before. Technical jargon (VO2 max, lactate threshold) is out of scope.

**2. AI integrity**: The AI coach only makes changes it can explain. Every automatic plan adjustment has a plain-language reason tied to real logged data, visible to the runner without asking.

**3. Conservative on health**: When the signal is pain, the response is always to ease off — never to diagnose, assess severity, or recommend specific treatment. Encouraging professional care when pain continues is a product requirement, not an afterthought.

**4. Don't add friction to skipping**: Logging a skipped session should be frictionless. Making skip reasons required would cause runners to avoid logging skips at all, destroying the data the feedback loop depends on.

---

## What's Not Included (Intentional Scope Decisions)

- **Advanced runner customization**: Halft is built for beginners targeting a first half-marathon. Periodization for experienced runners and race-specific time goals are out of scope.
- **Automatic rescheduling of missed sessions**: Moving missed workouts to other days in the week is a logistics problem, not a safety problem. Not in scope for the current adaptive loop.
- **Social features**: Leaderboards, shared plans, and community running are out of scope for this version.
- **Offline plan generation**: Generating a plan requires a server call. Offline mode is not in scope.
