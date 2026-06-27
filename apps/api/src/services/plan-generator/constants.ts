export const MIN_WEEKS = 10
export const MAX_VOLUME_INCREASE_RATE = 1.1     // 10% cap
export const MAX_VOLUME_INCREASE_KM = 3         // hard cap: no more than +3km regardless of %
export const RECOVERY_WEEK_MULTIPLIER = 0.7     // recovery weeks = 70% of previous build week
export const TAPER_WEEK_1_MULTIPLIER = 0.6      // week -2: 60% of peak
export const TAPER_WEEK_2_MULTIPLIER = 0.4      // week -1: 40% of peak (shakeout only)
export const DEFAULT_EASY_PACE_KM_PER_MIN = 1 / 7  // 7:00/km

export const LONG_RUN_START_KM: Record<string, number> = {
  NEVER:        4,
  OCCASIONALLY: 8,
  REGULARLY_5K: 10,
}

export const LONG_RUN_PEAK_KM: Record<string, number> = {
  NEVER:        16,   // 10 miles
  OCCASIONALLY: 18,   // 11 miles
  REGULARLY_5K: 20,   // 12.4 miles
}

export const STARTING_VOLUME_KM: Record<string, [number, number]> = {
  NEVER:        [8,  10],
  OCCASIONALLY: [15, 18],
  REGULARLY_5K: [20, 25],
}

export const IDEAL_WEEKS: Record<string, number> = {
  NEVER:        20,
  OCCASIONALLY: 16,
  REGULARLY_5K: 12,
}

export const BUILD_CYCLE_LENGTH = 3   // weeks of progressive build
export const RECOVERY_CYCLE_LENGTH = 1
export const TAPER_WEEKS = 2

export const MIN_PLAN_WEEKS_FOR_QUALITY = 6

export const QUALITY_PHASE_THRESHOLDS = {
  FARTLEK:      0.31,
  TEMPO_RUN:    0.56,
  INTERVAL_RUN: 0.81,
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
