# Feature Specification: Onboarding & Personalized Half-Marathon Plan Generation

**Feature Branch**: `001-onboarding-plan-generation`

**Created**: 2026-06-25

**Status**: Draft

**Input**: User description: "personalized half marathon training plan generation with onboarding questions"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New Runner Completes Onboarding (Priority: P1)

A brand-new user opens Pace Coach for the first time. They are walked through a short onboarding
flow that asks about their current running experience, availability, goal race date, and whether
they already strength train. On completion, the app generates a personalized multi-week half-marathon
training plan tailored to their answers.

**Why this priority**: Without onboarding and a generated plan, the app has no value. This is the
entire entry point to the product and must work before any other feature is meaningful.

**Independent Test**: A new user can complete onboarding from scratch and see a generated weekly
training plan — this delivers the core product promise on its own.

**Acceptance Scenarios**:

1. **Given** a new user opens the app, **When** they complete all onboarding questions, **Then**
   a personalized half-marathon training plan is generated and displayed, covering the weeks
   between today and their selected goal race date.
2. **Given** a user indicates they are a complete beginner (no running experience), **When** the
   plan is generated, **Then** the plan starts with run/walk intervals and shorter distances
   appropriate for a beginner, not a 5k baseline runner.
3. **Given** a user selects a race date fewer than 10 weeks away, **When** they complete
   onboarding, **Then** the app informs them the timeline is too short for safe half-marathon
   preparation and suggests a more realistic goal date.
4. **Given** a user partially completes onboarding and closes the app, **When** they reopen it,
   **Then** they are returned to where they left off in the onboarding flow, with their answers
   preserved.
5. **Given** a user selects 2 available days per week (the minimum), **When** they complete
   onboarding, **Then** the plan is generated successfully with sessions distributed across
   those 2 days; the app does not block or warn at this threshold.
6. **Given** a user selects a race date in the past or fewer than 10 weeks away, **When** they
   submit step 5, **Then** the app rejects the date with a clear message and prompts them to
   select a valid future date at least 10 weeks away.

---

### User Story 2 - Strength-Training Background Incorporated (Priority: P2)

A user who already strength trains (e.g., lifts 3x per week) completes onboarding. The generated
plan accounts for their existing strength schedule, avoiding conflicts and not adding redundant
beginner strength sessions. A user who does not strength train receives beginner-friendly strength
workouts woven into their weekly plan.

**Why this priority**: Strength training integration is a key differentiator of Pace Coach. Getting
this personalization right during plan generation is essential to the product's value proposition.

**Independent Test**: Two users — one with existing strength training, one without — complete
onboarding; their generated plans differ in the strength training component in a meaningful,
appropriate way.

**Acceptance Scenarios**:

1. **Given** a user answers that they already strength train 2+ days per week, **When** the plan
   is generated, **Then** the plan notes their existing strength routine and does not add
   conflicting beginner strength sessions on those days.
2. **Given** a user answers that they do not strength train, **When** the plan is generated,
   **Then** the plan includes 1–2 beginner strength workouts per week with clear descriptions of
   each exercise.
3. **Given** a user answers that they occasionally strength train (less than once a week),
   **When** the plan is generated, **Then** the plan includes 1 light strength session per week
   and notes it is optional.

---

### User Story 3 - User Reviews and Understands Their Plan (Priority: P3)

After plan generation, the user can view their full multi-week plan broken down by week, see
each individual session (run or strength), and understand what each session involves before
beginning week 1.

**Why this priority**: A generated plan is useless if the user cannot understand or navigate it.
This story ensures the output is consumable by a beginner.

**Independent Test**: A user who just completed onboarding can browse all weeks of their plan,
tap into any session, and read a plain-language description of what that session involves.

**Acceptance Scenarios**:

1. **Given** a plan has been generated, **When** the user views the plan overview, **Then** all
   weeks are listed with a summary of the total running distance and session count for that week.
2. **Given** a user taps on an individual run session, **When** the session detail opens, **Then**
   it displays the session type (easy run, walk/run intervals, long run), target duration or
   distance, and a plain-language tip for beginners.
3. **Given** a user taps on a strength session, **When** the session detail opens, **Then** it
   lists each exercise with a brief description and the number of sets and reps.

---

### Edge Cases

- Past or near-term race dates are rejected by the ≥10-week server-side validation rule
  (step 5); this covers both past dates and dates fewer than 10 weeks out (see acceptance
  scenario 6 above).
- All onboarding questions are mandatory except step 4 (strength frequency), which is
  conditional on step 3. There are no skippable questions in v1.
- 2 available days per week is the minimum allowed; the plan generator distributes sessions
  across those 2 days. Selecting fewer than 2 days is rejected with a validation error (see
  acceptance scenario 5 above).
- If plan generation fails or times out on the server, the API returns a 500 error and the
  mobile app displays a retry prompt; the OnboardingState is preserved so the user does not
  need to re-answer questions.
- Race date changes after plan generation are out of scope for v1; the app does not expose
  a race-date edit flow in this feature.

## Clarifications

### Session 2026-06-25

- Q: What mechanism generates the training plan? → A: Hybrid — rule-based algorithm enforces training structure and progression (weekly volume cap, session sequencing, safe ramp-up); LLM generates session descriptions, coaching tips, and plain-language explanations.
- Q: What is the target platform? → A: Cross-platform mobile (React Native / Expo) — single codebase targeting iOS and Android.
- Q: What are the discrete running experience level options? → A: Three levels — "I've never run before", "I run occasionally", "I run regularly (5k+)".
- Q: When does account creation occur relative to onboarding? → A: Account required first — user signs in or creates an account before the onboarding flow begins.
- Q: How does the user select their goal race date? → A: Free calendar picker — user selects any future date; no curated race event list in v1.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST require users to create an account or sign in (email/password or social
  sign-in) before presenting the onboarding flow. Onboarding and plan generation are only
  accessible to authenticated users.
- **FR-002**: Onboarding MUST collect answers across 5 ordered steps:
  1. Running experience level (one of: "I've never run before", "I run occasionally",
     "I run regularly (5k+)")
  2. Days per week available to train (2–7)
  3. Whether the user currently strength trains (yes / no)
  4. How many days per week they strength train (1–7) — conditional, only shown if step 3 = yes
  5. Goal race date (free calendar picker, must be ≥ 10 weeks from today; past dates rejected)
  All steps except step 4 are mandatory. Step 4 is shown only when step 3 = yes.
- **FR-003**: System MUST generate a personalized weekly training plan spanning from the current
  date to the user's selected goal race date using a hybrid approach: a rule-based algorithm
  determines training structure and progression (enforcing the 10% weekly volume cap and safe
  session sequencing); an LLM generates session descriptions, coaching tips, and plain-language
  explanations.
- **FR-004**: Generated plan MUST include run sessions appropriate to the user's experience level,
  starting conservatively for beginners.
- **FR-005**: Generated plan MUST include strength training sessions for users who do not already
  strength train, and MUST respect the existing schedule for users who do.
- **FR-006**: System MUST prevent plan generation if the selected race date is fewer than 10
  weeks away, and MUST prompt the user to select a safer timeline.
- **FR-007**: System MUST preserve onboarding progress if the user exits mid-flow, allowing
  them to resume from where they left off.
- **FR-008**: System MUST display the generated plan broken down by week, with each session
  labelled by type (easy run, long run, strength, rest).
- **FR-009**: Each session MUST include a plain-language description accessible to a beginner
  runner with no prior training knowledge.
- **FR-010**: System MUST log all onboarding answers and plan generation events for
  observability and AI coach use downstream.

### Key Entities

- **User Profile**: Represents a user's onboarding answers — experience level (one of: never /
  occasionally / regularly-5k+), days per week available, goal race date, strength training
  status and frequency.
- **Training Plan**: The full personalized schedule spanning from onboarding completion to race
  day, containing ordered weeks.
- **Training Week**: A 7-day block within the plan containing an ordered set of sessions.
- **Session**: A single training unit (run or strength workout) with type, description, target
  duration/distance or exercise list, and difficulty label.
- **Onboarding State**: Tracks which onboarding questions have been answered, enabling resume
  on re-open.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can complete the onboarding flow and see their generated plan skeleton
  (all weeks and sessions visible, LLM descriptions loading) in under 3 minutes from starting
  step 1. Full session descriptions (async LLM enrichment) MUST appear within 60 seconds of
  plan creation. The 3-minute clock covers onboarding completion + plan skeleton display only.
- **SC-002**: 90% of beginner users can navigate their generated plan and find their first
  session without any guidance or tutorial.
- **SC-003**: Generated plans differ measurably between users with different onboarding answers
  — a NEVER-experience user and a REGULARLY_5K user must have a week 1 total distance that
  differs by at least 30%; a no-strength-training user must receive at least 1 STRENGTH session
  in week 1 that a regular-strength-trainer does not.
- **SC-004**: 100% of generated plans respect the constraint that no week increases total
  running volume by more than 10% over the previous week (safe training load principle).
- **SC-005** *(post-launch business KPI — not a build requirement)*: Onboarding completion
  rate reaches 85% or higher — users who start onboarding finish it.
- **SC-006**: Zero plans are generated for race dates fewer than 10 weeks from onboarding date.

## Assumptions

- Users must be authenticated before accessing onboarding; the authentication mechanism (email/
  password, social sign-in) is a separate concern and assumed to exist as a prerequisite.
- Users are beginner runners targeting their first half-marathon; advanced runner customization
  is out of scope for this feature.
- A minimum of 10 weeks is required for a safe beginner half-marathon plan; this is a fixed
  constraint, not configurable per user in v1.
- The app is a cross-platform mobile application (React Native / Expo) targeting iOS and Android
  from a single codebase; the onboarding flow is designed for a small-screen, touch-first interface.
- Users have a stable internet connection during onboarding and plan generation; offline
  plan generation is out of scope for v1.
- Plan structure and progression is rule-based (guaranteeing safety constraints); session
  descriptions and coaching tips are LLM-generated. The generation engine is encapsulated behind
  a service boundary so the mechanism can be changed without affecting the data model or UI.
- Strength training session descriptions are drawn from a predefined library of beginner-safe
  exercises; the LLM may enrich descriptions but does not invent novel exercise sequences.
- Users have access to no equipment beyond bodyweight for strength sessions unless the
  onboarding flow is extended in a future feature to ask about equipment (out of scope here).
- The AI coach's plan modification logic (adapting the plan based on completed/missed runs) is
  a separate downstream feature and is not part of this spec.
- User data export and deletion (right to erasure) are pre-launch compliance tasks outside
  the scope of this feature; they will be addressed in a dedicated data-management feature
  before production launch.
- The onboarding UI data-use disclosure (informing users how their fitness data is used) will
  be implemented as UI copy in this feature's onboarding screens (see T043 in tasks.md) to
  satisfy Constitution Principle V; the legal review of that copy is a separate concern.
- SC-002 ("90% of users can navigate their plan") is a post-launch UX metric validated via
  user testing, not a build-time task.
