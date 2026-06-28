export const MIN_WEEKS = 10
export const MAX_VOLUME_INCREASE_RATE = 1.1     // 10% cap — RRCA & Runna: never increase more than 10% week-over-week
export const MAX_VOLUME_INCREASE_KM = 3         // hard cap: no more than +3km regardless of %
export const RECOVERY_WEEK_MULTIPLIER = 0.7     // recovery weeks = 70% of previous build week
export const TAPER_WEEK_1_MULTIPLIER = 0.65     // week -2: 65% of peak — NRC: "dress rehearsal" week, not a full cutback
export const TAPER_WEEK_2_MULTIPLIER = 0.45     // week -1: 45% of peak — NRC: shakeout + race prep only
export const DEFAULT_EASY_PACE_KM_PER_MIN = 1 / 7  // 7:00/km
export const WALK_RUN_PHASE_WEEKS = 4           // RRCA beginner guidelines: walk/run intervals for first 4 weeks before continuous running

export const LONG_RUN_START_KM: Record<string, number> = {
  NEVER:        4,
  OCCASIONALLY: 8,
  REGULARLY_5K: 10,
}

export const LONG_RUN_PEAK_KM: Record<string, number> = {
  NEVER:        16,   // 10 miles — Hal Higdon Novice 1 peak long run
  OCCASIONALLY: 19,   // ~12 miles — Hal Higdon Novice 2 peaks at 12 miles (19.3 km)
  REGULARLY_5K: 20,   // 12.4 miles — NRC half marathon plan peak long run (week 4 of taper build)
}

export const STARTING_VOLUME_KM: Record<string, [number, number]> = {
  NEVER:        [8,  10],
  OCCASIONALLY: [15, 18],
  REGULARLY_5K: [20, 25],
}

export const IDEAL_WEEKS: Record<string, number> = {
  NEVER:        20,
  OCCASIONALLY: 20,
  REGULARLY_5K: 24,
}

export const BUILD_CYCLE_LENGTH = 3   // weeks of progressive build
export const RECOVERY_CYCLE_LENGTH = 1
export const TAPER_WEEKS = 2

export const MIN_PLAN_WEEKS_FOR_QUALITY = 6

export const QUALITY_PHASE_THRESHOLDS = {
  // NRC half marathon plan introduces fartlek-style efforts from week 1 of a 14-week plan (~7%)
  // We use 20% to allow a base-building buffer before first quality session
  FARTLEK:      0.20,
  // Hal Higdon Novice 2: tempo runs introduced in mid-plan (roughly week 9 of 15 = 60%)
  TEMPO_RUN:    0.56,
  // Hal Higdon Intermediate 1: intervals in final build phase (~75% through plan)
  INTERVAL_RUN: 0.75,
}

export const QUALITY_SESSION_DURATIONS = {
  FARTLEK: {
    startMin: 30,
    peakMin: 45,
  },
  TEMPO_RUN: {
    startMin: 25,
    peakMin: 40,
    taperMultiplier: 0.6,
  },
  INTERVAL_RUN: {
    startMin: 35,
    peakMin: 50,
  },
}
