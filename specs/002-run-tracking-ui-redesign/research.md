# Research: Run Tracking, Plan Completion & UI Redesign

## Decision 1: Session Completion State Storage

**Decision**: Add `completionStatus` enum and nullable `loggedRunId` FK directly onto the existing `Session` model.

**Rationale**: Completion state is intrinsically a property of a session — not a separate lifecycle. Adding fields directly avoids a JOIN on every session read, keeps migrations simple (one ALTER TABLE per change), and preserves referential integrity via a standard FK with `SET NULL` on run deletion. A separate `SessionCompletion` table would require a JOIN on every session fetch, adds migration complexity, and has no query-volume justification at MVP scale.

**Alternatives considered**: Separate `SessionCompletion` table — rejected (unnecessary join, orphan risk if 1:1 not enforced at DB level).

---

## Decision 2: Session Date Column for Auto-Match

**Decision**: Add a concrete `sessionDate` (DateTime) column to the `Session` model, computed at plan-generation time as `week.startDate + (session.dayOfWeek - 1) days`.

**Rationale**: The plan generator already knows `TrainingWeek.startDate` and `Session.dayOfWeek` at generation time, making the computation trivial and deterministic. A `btree` index on `(userId via plan join, sessionDate)` makes run-to-session matching a single index range scan. Query-time computation (Option B) requires a two-step query and is harder to index. A PostgreSQL generated column (Option C) is not natively supported in Prisma 7 without raw SQL, adding maintenance burden.

**Alternatives considered**: Query-time date computation — rejected (unindexable two-step query). PostgreSQL generated column — rejected (Prisma 7 raw SQL workaround required).

---

## Decision 3: Tab Bar Implementation

**Decision**: Implement tab bar as a plain React Native `View` with `TouchableOpacity` tabs — no additional navigation library.

**Rationale**: The existing app already avoids React Navigation's NavigationContainer at the top level (removed in a previous fix to eliminate browser-history conflicts on web). `PlanNavigator` and the new `LogNavigator` are pure state machines. Adding `@react-navigation/bottom-tabs` would reintroduce NavigationContainer complexity. A custom tab bar is ~30 lines, fully controllable, and works identically on web and native.

**Alternatives considered**: `@react-navigation/bottom-tabs` — rejected (NavigationContainer conflicts with web history API, caused bugs in prior work).

---

## Decision 4: Design System / Typography

**Decision**: Use the device system font stack (San Francisco on iOS, Roboto on Android, `system-ui` on web). Define a `theme.ts` constants file with a 5-step type scale, spacing scale, and the existing `#FF6B35` accent color.

**Rationale**: System fonts load instantly, look native on each platform, and require no bundle-size overhead. The existing app already uses no custom font. A centralized `theme.ts` allows all screens to import a single source of truth for colors, font sizes, and spacing — making the redesign systematic rather than ad hoc.

**Alternatives considered**: Google Fonts via `expo-font` — rejected (adds network dependency, bundle weight, and flash-of-unstyled-text on web).

---

## Decision 5: Completion Animation

**Decision**: Use React Native's built-in `Animated` API for a simple scale + opacity pulse on session/run completion. No third-party animation library.

**Rationale**: The feedback needed (checkmark appears with a brief pop) is achievable with `Animated.spring` in ~15 lines. Reanimated 2/3 or Lottie would be overkill for this scope and add native module complexity.

**Alternatives considered**: React Native Reanimated — rejected (overkill, native module); Lottie — rejected (requires animation assets, native module).
