# Feature Specification: Adaptive Feedback Loop

**Feature Branch**: `005-adaptive-feedback-loop`

**Created**: 2026-07-01

**Status**: Draft

**Input**: User description: "Close the loop between logged run data and the training plan. Today, missed or hard-feeling sessions have no effect on the plan — a user can log three 'easy' runs at maximum effort in a row and the plan won't notice. Add a feedback mechanism that: (1) detects when a runner's actual effort consistently diverges from the planned difficulty and eases upcoming load in response, (2) captures why a session was skipped and responds appropriately — especially when the reason is pain, where the system should back off conservatively rather than guess at a diagnosis, and (3) always shows the runner a plain-language explanation of any automatic change, tied to the specific data that triggered it. This is a differentiator versus competitors like Runna, whose plan-adjustment features react only to missed workouts and don't explain their reasoning or react to how a completed run actually felt."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Plan Eases Off When Runs Feel Harder Than Planned (Priority: P1)

A runner has been logging their easy and long runs, and marking their perceived effort each time. When their last two easy/long runs in a row come back logged as "HARD" effort — well above what an easy run is supposed to feel like — the coach quietly reduces the volume of their next eligible training week instead of continuing to push more distance on top of a runner who is already straining.

**Why this priority**: This is the core differentiator. Every other running app reacts to what a runner *didn't* do (missed workouts); none of them react to how a *completed* run actually felt. Without this, "AI coach" is just a scheduling engine. This closes the actual feedback loop the app's name promises.

**Independent Test**: Log two consecutive easy or long runs with effort label HARD for sessions planned as EASY difficulty, then fetch the current plan and confirm the next eligible week's total distance and long run have been reduced, with a visible plain-language explanation.

**Acceptance Scenarios**:

1. **Given** a runner's last two EASY_RUN or LONG_RUN sessions (in the most recent 14 days) were logged with effort label HARD, **When** the second one is logged, **Then** the next upcoming week that is not a recovery or taper week has its total distance and long run distance reduced by 10%.
2. **Given** an adjustment was just applied, **When** the runner views their plan, **Then** they see a plain-language notice explaining that their last two runs felt harder than planned, and that the coach eased up the coming week as a result.
3. **Given** an adjustment already fired in the last 14 days, **When** further HARD-effort easy/long runs are logged, **Then** no second adjustment is applied until the 14-day cooldown has passed, even if the divergence continues.
4. **Given** a reduction would take a week's volume below the minimum starting volume for the runner's experience level, **When** the adjustment is calculated, **Then** the reduction is capped at that floor instead of going lower.
5. **Given** a runner's easy/long runs are logged with effort label EASY or MODERATE (matching or below the planned difficulty), **When** those runs are logged, **Then** no adjustment is triggered.
6. **Given** a quality session (fartlek, tempo, or interval) is logged with HARD effort, **When** effort divergence is evaluated, **Then** it is excluded from the check — quality sessions are expected to feel hard by design.

---

### User Story 2 - Skips Capture Why, Not Just That (Priority: P1)

When a runner marks a session as skipped, they're asked a single, low-friction question: why. The options are plain-language and non-clinical — busy, tired, minor ache/pain, or just not feeling it. This reason is stored and feeds directly into how the coach responds, instead of being discarded.

**Why this priority**: Without a captured reason, "skipped" is a dead end — the coach can't tell a scheduling conflict from an early injury signal, so it can't safely respond to either. This is the input the rest of the feedback loop depends on.

**Independent Test**: Mark a session as skipped, confirm the completion endpoint accepts and stores a skip reason, and confirm the reason is visible on that session afterward.

**Acceptance Scenarios**:

1. **Given** a runner marks any session as skipped, **When** they do so, **Then** they are prompted to pick one reason: "Busy", "Tired", "Minor ache or pain", or "Not feeling it".
2. **Given** a skip reason is submitted, **When** the session is viewed again later, **Then** the stored reason is visible alongside the skipped status.
3. **Given** a runner declines to give a reason, **When** the session is marked skipped without one, **Then** the skip is still recorded normally with no reason stored — providing a reason is never required to skip a session.
4. **Given** a skip reason of "Busy" or "Not feeling it", **When** it is recorded, **Then** it does not trigger any change to plan volume or session type — these are logged for the runner's own history only.

---

### User Story 3 - The Coach Backs Off, Doesn't Diagnose, When Pain Is Reported (Priority: P1)

When a runner reports "minor ache or pain" as their skip reason twice within a short window, the coach responds conservatively: it swaps the next scheduled hard session for an easier one and tells the runner plainly why, without ever suggesting what the injury is, how serious it is, or what to do medically. The tone is cautious and encouraging, and it nudges the runner to see a professional if the pain continues — without promising the app can assess that itself.

**Why this priority**: Constitution Principle V requires treating health signals with heightened care, and the app already handles other sensitive health data. Getting this response conservative and honest — not falsely reassuring, not alarmist, not diagnostic — is what makes the whole feedback loop safe to ship.

**Independent Test**: Skip two sessions with reason "minor ache or pain" within 14 days, then confirm the next scheduled quality session within 7 days is converted to an easy run of equivalent duration, with a plain-language explanation that does not name or guess at any injury.

**Acceptance Scenarios**:

1. **Given** a runner skips two sessions with reason "minor ache or pain" within a 14-day window, **When** the second one is recorded, **Then** the next scheduled quality session (fartlek, tempo, or interval) within the following 7 days is converted to an easy run of equivalent target duration.
2. **Given** this adjustment fires, **When** the runner views the explanation, **Then** the message encourages easing off and mentions seeing a healthcare professional if pain continues, without naming a specific injury, condition, or severity.
3. **Given** no quality session is scheduled in the next 7 days, **When** the pain-signal threshold is reached, **Then** no session is converted, but the adjustment and explanation are still recorded and shown to the runner (e.g., "no hard sessions coming up to adjust, but take it easy this week").
4. **Given** a pain-signal adjustment already fired in the last 14 days, **When** more pain-reason skips are recorded, **Then** no second pain-signal adjustment is applied until the cooldown passes.
5. **Given** a runner reports pain, **When** any explanation is shown, **Then** the copy never uses diagnostic or clinical language (e.g., no "shin splints," "IT band," "stress fracture") — only plain, non-alarming encouragement to rest and, if needed, get it checked out.

---

### User Story 4 - "Why Did My Plan Change?" Is Always Answerable (Priority: P2)

A runner can always find a plain-language record of every automatic change the coach has made to their plan, with the specific logged data that triggered each one. This isn't buried in logs — it's a real screen in the app.

**Why this priority**: Constitution Principle II requires every AI decision to be traceable and explainable in plain language. This story is what makes that principle checkable by the runner themselves, not just by an engineer reading logs — and it's the feature that makes the differentiation demonstrable, not just a background behavior nobody sees.

**Independent Test**: Trigger an adjustment, then open the adjustment history and confirm the specific entry appears with a plain-language explanation and is ordered most-recent-first.

**Acceptance Scenarios**:

1. **Given** one or more adjustments have been applied to a runner's plan, **When** they open their adjustment history, **Then** they see each adjustment listed with a timestamp, a plain-language explanation, and what specifically changed (e.g., "next week's volume reduced from 32km to 29km").
2. **Given** a runner has had no adjustments applied, **When** they open the adjustment history, **Then** they see a plain, encouraging empty state — not an error.
3. **Given** an adjustment was applied, **When** the runner is on the plan overview or home screen, **Then** a visible banner surfaces the most recent adjustment without requiring them to seek out the history screen.

---

### Edge Cases

- What if a runner has no linked session for a logged run (a free-form run not matched to any planned session)? It is excluded from the effort-divergence check — only runs linked to an EASY_RUN or LONG_RUN session count.
- What if the runner hasn't set an effort label on a run at all? Runs without an effort label are treated as no signal — they neither count toward nor reset a divergence streak.
- What happens if the next eligible week for a volume reduction is also the week the plan is about to promote from GENERATING to ACTIVE? The reduction still applies before promotion; session distances are recalculated before the plan is served to the runner.
- What if a runner changes their race date (regenerating the plan) shortly after an adjustment fired? The new plan is generated fresh from the algorithm's normal rules; past adjustment history is preserved for the runner's records but does not carry forward into the regenerated plan.
- What if both an effort-divergence trigger and a pain-signal trigger become eligible in the same window? They are independent triggers, each with its own 14-day cooldown, and both can apply — a pain-signal session swap and a separate volume reduction are not mutually exclusive.
- What if a runner reports "minor ache or pain" only once, not twice? No adjustment fires — the threshold requires two reports within the 14-day window, avoiding overreaction to a single data point.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST evaluate effort divergence only for logged runs linked to a session of type EASY_RUN or LONG_RUN whose planned difficulty label is EASY or MODERATE; quality session types (FARTLEK, TEMPO_RUN, INTERVAL_RUN) MUST be excluded from this check.
- **FR-002**: When the two most recent qualifying logged runs (within the last 14 days) both carry effort label HARD, the system MUST reduce the total distance and long run distance of the next upcoming non-recovery, non-taper week by 10%.
- **FR-003**: The system MUST NOT reduce any week's total distance below the minimum starting volume defined for the runner's experience level.
- **FR-004**: The system MUST NOT apply a second effort-divergence adjustment to the same plan within 14 days of the previous one, regardless of continued divergence.
- **FR-005**: Runs without an effort label MUST NOT count as either a divergence signal or a reset of the divergence streak.
- **FR-006**: The session completion endpoint MUST accept an optional skip reason — one of "Busy", "Tired", "Minor ache or pain", or "Not feeling it" — only when the submitted status is SKIPPED; a reason MUST NOT be required to record a skip.
- **FR-007**: Skip reasons "Busy" and "Not feeling it" MUST be stored for the runner's own history but MUST NOT trigger any change to plan volume, session type, or scheduling.
- **FR-008**: When two sessions are skipped with reason "Minor ache or pain" within a 14-day window, the system MUST convert the next scheduled quality session within the following 7 days to an easy run of equivalent target duration, and MUST NOT apply a second pain-signal adjustment within 14 days of the previous one.
- **FR-009**: If no quality session is scheduled within 7 days of a qualifying pain signal, the system MUST still record the adjustment event and explanation without converting any session.
- **FR-010**: All plain-language explanations tied to a pain-signal adjustment MUST avoid diagnostic, clinical, or condition-naming language, and MUST include an encouragement to consult a healthcare professional if the pain continues, without claiming the app can assess the injury itself.
- **FR-011**: Every automatic adjustment (effort-divergence or pain-signal) MUST create a persisted, retrievable record containing: the trigger type, the specific logged runs or skipped sessions that caused it, the exact change applied, and a plain-language explanation.
- **FR-012**: The mobile app MUST display a visible banner summarizing the most recent adjustment on the plan overview and/or home screen, without requiring the runner to navigate elsewhere to see that a change occurred.
- **FR-013**: The mobile app MUST provide a screen listing the full adjustment history for the runner's current plan, most-recent-first, including an encouraging empty state when no adjustments exist.
- **FR-014**: Every triggered adjustment MUST emit a structured log event including trigger type, user ID, plan ID, affected week or session, and the explanation, consistent with existing structured logging patterns.
- **FR-015**: Skip reason data MUST be treated as sensitive health-adjacent data consistent with the constitution's Security & Privacy principle — same encryption-at-rest and authentication requirements as existing run and profile data, with no third-party sharing.

### Key Entities

- **Effort Divergence**: A signal computed from comparing a logged run's self-reported effort label against the planned difficulty label of the session it was matched to, restricted to easy/long run sessions.
- **Skip Reason**: A runner-selected, optional classification of why a session was skipped — Busy, Tired, Minor ache or pain, or Not feeling it — attached to a session's completion record.
- **Adaptive Adjustment**: A persisted record of an automatic plan change, including its trigger, the data that caused it, the exact change made, and its plain-language explanation. The unit of transparency this whole feature is built around.
- **Cooldown Window**: The 14-day period after an adjustment during which another adjustment of the same trigger type cannot fire, preventing runaway or repeated shrinking of the plan from the same signal.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A test runner who logs two consecutive HARD-effort easy/long runs within 14 days sees the next eligible week's total and long run distance reduced by exactly 10%, verified by automated integration test.
- **SC-002**: No second effort-divergence adjustment is applied to the same plan within 14 days of the first, verified by automated integration test.
- **SC-003**: A test runner who skips two sessions with reason "Minor ache or pain" within 14 days has their next quality session within 7 days converted to an easy run of equivalent duration, verified by automated integration test.
- **SC-004**: Zero plan changes result from "Busy" or "Not feeling it" skip reasons, verified by automated integration test asserting the plan is byte-for-byte unchanged aside from the skip record itself.
- **SC-005**: 100% of pain-signal adjustment explanations, checked against a banned-term list (e.g., "shin splints," "stress fracture," "IT band," "tendinitis"), contain none of those terms.
- **SC-006**: Every adjustment created during testing is retrievable via the adjustment history endpoint with all required fields (trigger type, data, change, explanation) present and non-null.
- **SC-007**: A runner can identify, without opening any specific session, that an adjustment was made — verified by confirming the plan overview/home screen banner is present immediately after an adjustment fires.

## Clarifications

### Session 2026-07-01

- Q: Should effort-divergence and pain-signal adjustments share a single cooldown, or independent ones? → A: Independent 14-day cooldowns per trigger type — they represent different signals and shouldn't block each other (Edge Cases, FR-004, FR-008).
- Q: Should a skip reason be required when marking a session skipped? → A: No — always optional. Requiring it adds friction to a low-stakes action and risks runners avoiding logging skips at all (FR-006, US2 Acceptance Scenario 3).
- Q: How conservative should the pain-signal response be? → A: Maximally conservative — no diagnosis, no severity assessment, just a session swap and an encouraging nudge toward professional care if it continues. This mirrors how the app already treats injury history as sensitive under the constitution (FR-010).
- Q: What threshold triggers a pain-signal adjustment — one report or two? → A: Two within 14 days. A single ache report is common and not a reliable signal on its own; requiring two avoids overreacting to noise (Edge Cases, FR-008).

## Assumptions

- "Effort label" already exists on logged runs (EASY/MODERATE/HARD) and is optional today; this feature does not change how or when a runner sets it, only what happens once two divergent values are recorded.
- The 10% volume reduction figure mirrors the plan generator's existing 10% weekly increase cap, keeping the adjustment magnitude consistent with the app's established safe-progression philosophy.
- Automatic rescheduling of missed/skipped sessions to other days in the week (the "move it, don't lose it" behavior some competitors offer) is explicitly out of scope for this feature. It solves a logistics problem, not a safety or feedback-loop problem, and is a reasonable candidate for a separate, later spec.
- This feature does not attempt to distinguish types of pain, assess severity, or recommend specific recovery actions beyond "ease off and consider seeing someone if it continues" — anything more clinical is out of scope and a potential liability risk.
- Divergence and pain-signal checks run synchronously as part of existing run-logging and session-completion request handling; no new background job or queue is required for this feature's scope.
- If a runner regenerates their plan (race date change), adjustment history from the prior plan is retained for their records but does not affect the newly generated plan — each plan's adjustments are evaluated independently.
