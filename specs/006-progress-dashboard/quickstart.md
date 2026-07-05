# Quickstart Validation Guide: Progress Dashboard

This feature has no API surface, so validation is entirely in the mobile/web app (no `curl` scenarios).

## Prerequisites

- API server running: `cd apps/api && npm run dev`
- Mobile/web app running: `cd apps/mobile && npx expo start --web`
- A test user with an active plan and a mix of logged runs across at least 2-3 elapsed weeks (some completed sessions, some skipped)

---

## Scenario 1: Weekly Planned-vs-Actual Distance

1. Log in as a user with at least 2 elapsed weeks of plan history and a few logged runs across those weeks.
2. Go to the Log tab, tap "Progress."
3. Confirm each elapsed week shows both its planned distance (matching the number already visible on that week's row in the Plan tab) and the sum of actual logged-run distance for that week's date range.
4. Confirm the current, still-in-progress week is NOT shown in this list.
5. If any elapsed week was a recovery or taper week, confirm it's visually labeled as such.

## Scenario 2: Pace Trend

1. As the same user, confirm a pace trend section is visible listing recent runs in chronological order (oldest of the visible window first).
2. Confirm no more than 10 runs are shown, even if more than 10 have been logged.
3. Create a brand-new test user, log exactly 1 run, open Progress, and confirm the pace trend renders that single run without error.

## Scenario 3: Overall Completion Rate

1. As the multi-week test user, manually verify: for each elapsed week, note `completed_sessions` and `active_sessions` from the Plan tab's week view (or `GET /plans/current` response).
2. Sum `completed_sessions` and `active_sessions` across all elapsed weeks by hand.
3. Confirm the Progress screen's overall completion rate equals (sum completed) / (sum active), rounded consistently with how the rest of the app displays percentages.
4. Create a brand-new user with a plan that started today (zero elapsed weeks) and confirm the completion-rate section shows an encouraging "just getting started" message, not "0%."

## Scenario 4: Consistency Streak

1. As the multi-week test user, arrange (via completing/skipping sessions) for the 3 most recent elapsed weeks to each have completed >= 80% of active sessions.
2. Confirm the Progress screen shows a streak of 3, described positively (e.g., "3-week streak").
3. Mark enough sessions in the most recent elapsed week as skipped/incomplete to drop that week below 80%.
4. Refresh the Progress screen and confirm the streak now reflects only the consecutive qualifying weeks before the broken one (e.g., drops to a lower number, or 0 if the very next week back also doesn't qualify) — confirm there is no negative number and no discouraging copy.

## Scenario 5: Empty State

1. Create a brand-new test user, complete onboarding, but log zero runs.
2. Open the Log tab, tap "Progress."
3. Confirm a single encouraging empty state is shown (not a blank screen, not multiple broken sections each trying to render zero data).

## Scenario 6: Pre-Plan Runs Excluded After Regeneration

1. As an existing user with logged runs, change your race date (Plan tab → tap the race date pill → pick a new date well in the future) to trigger plan regeneration.
2. Open Progress and confirm the weekly planned-vs-actual comparison only shows weeks belonging to the new plan — runs logged under the old (now archived) plan should not appear bucketed into the new plan's week 1 by date coincidence.

## Scenario 7: No New Network Requests

1. Open browser dev tools (Network tab) while using the Expo web build.
2. Navigate to the Log tab (triggers the existing `GET /runs` call) and the Plan tab (triggers the existing `GET /plans/current` call).
3. Toggle to "Progress" and confirm no additional network request fires — the Progress screen should render entirely from data already in memory.
