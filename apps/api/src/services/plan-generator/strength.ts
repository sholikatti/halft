import type { UserProfileInput } from './algorithm.js'

/**
 * Returns an array (one entry per week) of how many STRENGTH sessions to include.
 * Non-trainers: 2/week for weeks 1–8, then 1/week
 * Occasional trainers (<1x/week): 1/week throughout (optional)
 * Regular trainers (2+ days/week): 0 — plan respects existing routine
 */
export function determineStrengthSessions(profile: UserProfileInput): number[] {
  if (profile.strengthTrains && (profile.strengthDaysPerWeek ?? 0) >= 2) {
    // Already trains 2+ days — add no sessions, return infinite 0s
    return new Array(52).fill(0)
  }

  if (profile.strengthTrains && (profile.strengthDaysPerWeek ?? 0) < 2) {
    // Occasional trainer: 1 optional session/week
    return new Array(52).fill(1)
  }

  // Does not strength train: 2/week for weeks 1–8, 1/week after
  return Array.from({ length: 52 }, (_, i) => (i < 8 ? 2 : 1))
}

export function getStrengthSessionsForWeek(
  profile: UserProfileInput,
  weekIndex: number
): number {
  const schedule = determineStrengthSessions(profile)
  return schedule[Math.min(weekIndex, schedule.length - 1)]
}
