# Research: Onboarding & Personalized Half-Marathon Plan Generation

**Feature**: 001-onboarding-plan-generation
**Date**: 2026-06-25

---

## Decision 1 — Target week counts by experience level

**Decision**: 20 weeks (never run), 16 weeks (occasional runner), 12 weeks (5k+ runner).

**Rationale**: Maps to established beginner plans — Hal Higdon Novice 1 (12 weeks), Jeff Galloway
walk/run plans (18–20 weeks). The algorithm uses these as ideal targets. Where the user's
selected race date yields fewer weeks than ideal (but ≥ 10), a warning is shown but the plan is
still generated with a compressed progression.

**Alternatives considered**: Fixed 16-week plan for all users — rejected because it wastes the
experience level question and produces inappropriate plans for true beginners.

---

## Decision 2 — Starting weekly volume by experience level

**Decision**:
- Never run: 8–10 km/week (walk/run intervals only)
- Occasional runner: 15–18 km/week
- 5k+ runner: 20–25 km/week

**Rationale**: Standard safe starting volumes from evidence-based beginner training literature.
Duration is derived for display using a default 7:00/km easy pace.

**Alternatives considered**: Distance-only (no duration display) — rejected as beginners relate
better to time on feet than km targets in early weeks.

---

## Decision 3 — Session type set

**Decision**: Five types: `WALK_RUN`, `EASY_RUN`, `LONG_RUN`, `STRENGTH`, `REST`.

**Rationale**: Covers the full range of beginner training needs. Maps directly to the Session
entity type field. A typical beginner week: 2× EASY_RUN or WALK_RUN + 1× LONG_RUN +
1–2× STRENGTH + 2–3× REST.

**Alternatives considered**: Adding TEMPO or INTERVAL sessions — rejected for v1 as these are
inappropriate for first-time half-marathon training.

---

## Decision 4 — Weekly volume progression formula

**Decision**: `nextWeekKm = Math.min(currentWeekKm * 1.10, currentWeekKm + 3)`

**Rationale**: The +3 km hard cap prevents negligibly small weekly increases at low volumes where
10% would be less than 1 km. Both SC-004 (10% rule) and Constitution Principle II (AI coach
integrity) require this to be a deterministic, auditable rule in the engine — not delegated to
the LLM.

**Alternatives considered**: Pure 10% cap — rejected because at 8 km/week, 10% = 0.8 km, which
produces a 25-week ramp to race-ready volume.

---

## Decision 5 — Periodization structure

**Decision**: 3 progressive build weeks + 1 recovery week (at 70% of week 3 volume), repeated
for the full plan duration. Final 1–2 weeks are taper: week -2 drops to ~60% peak volume,
week -1 drops to ~40% (shakeout runs + rest day only).

**Rationale**: Standard practice in all major beginner half-marathon plans. Recovery weeks
prevent injury and are a non-negotiable safety feature for the beginner persona.

**Alternatives considered**: Continuous linear progression — rejected as it leads to overtraining
and injury risk, violating Constitution Principle I (Beginner-First Design).

---

## Decision 6 — Strength session frequency

**Decision**:
- Does not strength train: 2 sessions/week in weeks 1–8, 1 session/week in weeks 9+
- Trains occasionally (<1x/week): 1 optional session/week throughout
- Trains 2+ days/week: 0 added sessions; plan notes their existing routine

**Rationale**: Reduces strength volume as running load increases to manage total training
fatigue — standard practice for beginner running plans. Bodyweight-only exercises per spec
Assumptions.

**Alternatives considered**: Constant 2 sessions/week — rejected as it competes with running
recovery in the high-volume build phase.

---

## Decision 7 — LLM call strategy: async background queue

**Decision**: Plan structure is generated synchronously (rule engine, fast). Session descriptions
and coaching tips are generated asynchronously via BullMQ (backed by Redis). Client receives
the structural plan immediately; descriptions populate via polling or WebSocket.

**Rationale**: A 16-week plan has ~50–60 sessions. Synchronous LLM enrichment would take 30–60
seconds, violating SC-001 (plan visible in <3 minutes is fine, but blocking the UI is not).
The rule-based skeleton is the core product value; descriptions are enhancement.

**Alternatives considered**: Synchronous generation — rejected due to latency. Pre-generated
static descriptions — rejected as it eliminates the personalization advantage of LLM coaching
language.

---

## Decision 8 — LLM token budget and provider

**Decision**: Anthropic `claude-haiku-4-5` with `max_tokens: 150` per session (target 80–120
tokens). System prompt uses prompt caching (`cache_control: ephemeral`) — shared across all
sessions in a plan batch, reducing cost ~90% on cached tokens.

**Rationale**: Haiku is fast and cheap for short coaching copy. Prompt caching is essential for
batch efficiency — the system prompt is identical for every session in a plan generation run.
Sonnet-tier models are reserved for the downstream AI coach reasoning feature.

**Alternatives considered**: OpenAI GPT-4o-mini — rejected to stay within the Anthropic SDK
already required by the project. GPT-4o-mini and Haiku are comparable for this use case.

---

## Decision 9 — LLM prompt pattern

**Decision**: Fixed system prompt (cached) sets voice and constraints: plain language, second
person, encouraging tone, no jargon, no assumed fitness background. Per-session user prompt
provides: session type, duration/distance, week number, total plan weeks, experience level.

**Example user prompt**:
```
Generate a 2-sentence session description and one coaching tip (max 2 sentences).
Session: Easy Run | Duration: 25 min | Week 3 of 16 | Experience: occasional runner.
```

**Rationale**: Minimal prompt context reduces token usage and latency while producing consistent,
on-brand coaching language across all sessions in the plan.

---

## Decision 10 — Backend framework

**Decision**: Fastify 5 + TypeScript. Prisma 6 ORM. PostgreSQL 16. BullMQ + Redis for the
description queue.

**Rationale**: Fastify is faster than Express, has first-class TypeScript support, and built-in
schema validation via JSON Schema / Zod. Prisma provides type-safe DB access with strong
TypeScript integration. BullMQ is the standard job queue for Node.js.

**Alternatives considered**: NestJS — rejected as it adds significant boilerplate for a focused
MVP API. Express — rejected as Fastify is strictly better for new TypeScript projects.
