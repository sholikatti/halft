<!--
Sync Impact Report
Version change: N/A → 1.0.0 (initial ratification)
Added sections: Core Principles (I–VI), Data & Privacy, Development Workflow, Governance
Templates requiring updates:
  ✅ plan-template.md — Constitution Check section is dynamic, no static updates needed
  ✅ spec-template.md — no constitution-specific mandatory sections to add
  ✅ tasks-template.md — no constitution-specific task types to add
Follow-up TODOs: None — all placeholders resolved
-->

# Pace Coach Constitution

## Core Principles

### I. Beginner-First Design
Every feature MUST be accessible, clear, and non-intimidating for runners who have never trained
before. UI copy MUST avoid jargon. Progress feedback MUST be encouraging. Complexity MUST be
hidden behind progressive disclosure — users see what they need, when they need it. Features that
add cognitive load without clear beginner benefit MUST be deferred or redesigned.

### II. AI Coach Integrity
The AI coach MUST base all plan modifications on actual logged run data (completions, skips,
pace, duration). Recommendations MUST be explainable to the user in plain language. The coach
MUST NOT produce plans that exceed safe training load increases (no more than ~10% weekly volume
increase). Overriding user data with assumptions is prohibited. Every AI decision that modifies
a plan MUST be traceable to a specific user event or data signal.

### III. Test-First (NON-NEGOTIABLE)
TDD is mandatory: tests MUST be written and confirmed failing before any implementation begins.
The Red-Green-Refactor cycle MUST be enforced on all feature work. No implementation task may be
marked complete without a corresponding passing test. This rule applies to AI coach logic,
plan generation, and onboarding flows equally.

### IV. Integration Testing Required
Service boundaries — AI plan generation, run data ingestion, user profile onboarding, strength
workout delivery — MUST be covered by integration tests against real services or realistic test
doubles. Mocking at system boundaries is prohibited. Unit tests alone do not satisfy coverage
for boundary behaviour.

### V. Security & Privacy First
User health and fitness data (run history, fitness level, injury notes, strength training history)
is sensitive and MUST be treated accordingly. All API endpoints MUST require authentication. Data
MUST be encrypted at rest and in transit. User input MUST be validated at every system boundary.
Privacy by design: collect only what is needed to generate and adapt the training plan.

### VI. Observability Required
All AI coach decisions, plan modification events, and user milestone events (first run logged,
plan week completed, week missed, strength session skipped) MUST emit structured logs. Metrics
for plan adherence rate, run completion rate, and AI recommendation acceptance rate MUST be
instrumented from day one — not retrofitted.

## Data & Privacy

User health data falls under heightened protection requirements:

- Run history, fitness level, injury status, and strength training history are classified as
  sensitive personal data.
- Data retention policies MUST be defined and documented before any production launch.
- Users MUST be able to export or delete their data on request (right to erasure).
- No health or fitness data may be shared with third parties without explicit opt-in consent.
- Onboarding questions (strength training background, injury history) MUST clearly state how
  the data is used.

## Development Workflow

- All features begin with a spec, plan, and task list before any code is written.
- Branches follow the `###-feature-name` naming convention.
- Tests MUST be written before implementation (Principle III).
- Integration tests MUST pass in CI before any merge to main.
- AI coach logic changes require a documented rationale referencing the specific user scenario
  or data signal driving the change.
- Onboarding and plan-generation flows MUST be validated against at least one beginner-profile
  test persona before shipping.

## Governance

This constitution supersedes all other project practices. Amendments require:
1. A written rationale explaining the change and its impact on existing features.
2. A version bump per semantic versioning:
   - MAJOR: principle removal or redefinition that breaks existing behaviour.
   - MINOR: new principle or section added.
   - PATCH: clarifications, wording, or non-semantic refinements.
3. Propagation of changes to all dependent templates (plan, spec, tasks).

All PRs MUST verify compliance with the principles above. Any implementation that violates a
principle MUST be justified in the Complexity Tracking table in plan.md with an explicit
rationale for why the simpler, compliant alternative was insufficient.

**Version**: 1.0.0 | **Ratified**: 2026-06-25 | **Last Amended**: 2026-06-25
