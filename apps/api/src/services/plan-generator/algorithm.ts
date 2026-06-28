import {
  MIN_WEEKS,
  MAX_VOLUME_INCREASE_RATE,
  MAX_VOLUME_INCREASE_KM,
  RECOVERY_WEEK_MULTIPLIER,
  TAPER_WEEK_1_MULTIPLIER,
  TAPER_WEEK_2_MULTIPLIER,
  STARTING_VOLUME_KM,
  IDEAL_WEEKS,
  BUILD_CYCLE_LENGTH,
  RECOVERY_CYCLE_LENGTH,
  TAPER_WEEKS,
  DEFAULT_EASY_PACE_KM_PER_MIN,
  LONG_RUN_START_KM,
  LONG_RUN_PEAK_KM,
  MIN_PLAN_WEEKS_FOR_QUALITY,
  QUALITY_PHASE_THRESHOLDS,
  QUALITY_SESSION_DURATIONS,
  WALK_RUN_PHASE_WEEKS,
} from './constants.js'
import { getStrengthSessionExercises } from './exercise-library.js'
import { determineStrengthSessions } from './strength.js'

export type ExperienceLevel = 'NEVER' | 'OCCASIONALLY' | 'REGULARLY_5K'

export interface UserProfileInput {
  experienceLevel: ExperienceLevel
  availableDaysPerWeek: number
  strengthTrains: boolean
  strengthDaysPerWeek: number | null
}

export interface SessionSkeleton {
  dayOfWeek: number
  sessionDate: Date
  sessionType: 'WALK_RUN' | 'EASY_RUN' | 'LONG_RUN' | 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | 'STRENGTH' | 'REST'
  title: string
  targetDurationMinutes: number | null
  targetDistanceKm: number | null
  exercises: ReturnType<typeof getStrengthSessionExercises> | null
  difficultyLabel: 'EASY' | 'MODERATE' | 'HARD' | null
}

export interface WeekSkeleton {
  weekNumber: number
  startDate: Date
  endDate: Date
  totalDistanceKm: number
  isRecoveryWeek: boolean
  isTaperWeek: boolean
  isRaceWeek: boolean
  sessions: SessionSkeleton[]
}

export interface PlanSkeleton {
  startDate: Date
  raceDate: Date
  totalWeeks: number
  experienceLevel: ExperienceLevel
  weeks: WeekSkeleton[]
}

function nextVolume(current: number): number {
  return Math.min(current * MAX_VOLUME_INCREASE_RATE, current + MAX_VOLUME_INCREASE_KM)
}

// Hal Higdon N1: Sunday long run; Monday always rest after long run
// Hal Higdon N2/NRC: Wednesday midweek quality session (never back-to-back with long run)
const LONG_RUN_DAY = 7  // Sunday
const QUALITY_DAY  = 3  // Wednesday

function pickQualitySessionType(
  weekNumber: number,
  totalWeeks: number,
  isRecoveryWeek: boolean,
  isTaperWeek: boolean,
  experienceLevel: ExperienceLevel,
  runDays: number,
  isWalkRunPhase: boolean
): 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | null {
  // Hal Higdon Novice 1: true beginners do easy runs + long run only — no speedwork
  // Quality sessions require recovery on both sides; NEVER level isn't ready for that stimulus
  if (experienceLevel === 'NEVER') return null
  // Need at least 3 run days to place quality (long run + quality + ≥1 easy)
  if (runDays < 3) return null
  if (isWalkRunPhase) return null
  if (isRecoveryWeek) return null
  if (totalWeeks < MIN_PLAN_WEEKS_FOR_QUALITY) return null

  const fartlekStart  = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.FARTLEK)
  const tempoStart    = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.TEMPO_RUN)
  const intervalStart = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.INTERVAL_RUN)

  // Quality phase progression by experience level:
  // OCCASIONALLY → Hal Higdon N1→N2 boundary: fartlek → tempo (no intervals — not ready)
  // REGULARLY_5K → Hal Higdon N2/Intermediate: full fartlek → tempo → interval progression
  let currentType: 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | null = null
  if (weekNumber >= fartlekStart) currentType = 'FARTLEK'
  if (weekNumber >= tempoStart)   currentType = 'TEMPO_RUN'
  if (weekNumber >= intervalStart && experienceLevel === 'REGULARLY_5K') currentType = 'INTERVAL_RUN'

  if (currentType === null) return null

  // Taper: step down one intensity level — maintain fitness without adding new stress
  // NRC principle: "dress rehearsal" sessions use familiar paces at reduced volume
  // Higdon N2 taper: keeps tempo but shorter; intervals are dropped
  if (isTaperWeek) {
    if (currentType === 'INTERVAL_RUN') return 'TEMPO_RUN'
    return 'FARTLEK'
  }

  return currentType
}

function getQualityDuration(
  sessionType: 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN',
  weekNumber: number,
  totalWeeks: number,
  isTaperWeek: boolean
): number {
  const fartlekStart  = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.FARTLEK)
  const tempoStart    = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.TEMPO_RUN)
  const intervalStart = Math.ceil(totalWeeks * QUALITY_PHASE_THRESHOLDS.INTERVAL_RUN)
  const taperStart    = totalWeeks - TAPER_WEEKS + 1

  if (isTaperWeek && sessionType === 'TEMPO_RUN') {
    // Taper uses 60% of the actual peak tempo (last interpolated pre-interval week)
    const lastTempoWeek = intervalStart - 1
    const phaseLen = intervalStart - tempoStart
    const progress = phaseLen > 0 ? Math.min((lastTempoWeek - tempoStart) / phaseLen, 1) : 1
    const actualPeak = Math.round(
      QUALITY_SESSION_DURATIONS.TEMPO_RUN.startMin +
      progress * (QUALITY_SESSION_DURATIONS.TEMPO_RUN.peakMin - QUALITY_SESSION_DURATIONS.TEMPO_RUN.startMin)
    )
    return Math.round(actualPeak * QUALITY_SESSION_DURATIONS.TEMPO_RUN.taperMultiplier)
  }

  if (sessionType === 'FARTLEK') {
    const phaseLen = tempoStart - fartlekStart
    if (phaseLen <= 0) return QUALITY_SESSION_DURATIONS.FARTLEK.peakMin
    const progress = Math.min((weekNumber - fartlekStart) / phaseLen, 1)
    return Math.round(
      QUALITY_SESSION_DURATIONS.FARTLEK.startMin +
      progress * (QUALITY_SESSION_DURATIONS.FARTLEK.peakMin - QUALITY_SESSION_DURATIONS.FARTLEK.startMin)
    )
  }

  if (sessionType === 'TEMPO_RUN') {
    const phaseLen = intervalStart - tempoStart
    if (phaseLen <= 0) return QUALITY_SESSION_DURATIONS.TEMPO_RUN.peakMin
    const progress = Math.min((weekNumber - tempoStart) / phaseLen, 1)
    return Math.round(
      QUALITY_SESSION_DURATIONS.TEMPO_RUN.startMin +
      progress * (QUALITY_SESSION_DURATIONS.TEMPO_RUN.peakMin - QUALITY_SESSION_DURATIONS.TEMPO_RUN.startMin)
    )
  }

  // INTERVAL_RUN
  const phaseLen = taperStart - intervalStart
  if (phaseLen <= 0) return QUALITY_SESSION_DURATIONS.INTERVAL_RUN.peakMin
  const progress = Math.min((weekNumber - intervalStart) / phaseLen, 1)
  return Math.round(
    QUALITY_SESSION_DURATIONS.INTERVAL_RUN.startMin +
    progress * (QUALITY_SESSION_DURATIONS.INTERVAL_RUN.peakMin - QUALITY_SESSION_DURATIONS.INTERVAL_RUN.startMin)
  )
}

const QUALITY_TITLES: Record<string, string> = {
  FARTLEK: 'Fartlek Run',
  TEMPO_RUN: 'Tempo Run',
  INTERVAL_RUN: 'Interval Run',
}

function buildWeekSessions(
  weekNumber: number,
  totalWeeks: number,
  distanceKm: number,
  longRunKm: number,
  profile: UserProfileInput,
  strengthSessionCount: number,
  strengthSessionIndex: number,
  weekStart: Date,
  isRecoveryWeek: boolean
): SessionSkeleton[] {
  const level = profile.experienceLevel
  const runDays = Math.max(2, profile.availableDaysPerWeek - strengthSessionCount)
  const isTaperWeek = weekNumber > totalWeeks - TAPER_WEEKS
  // RRCA beginner guidelines: walk/run intervals before continuous running for true beginners
  const isWalkRunPhase = level === 'NEVER' && weekNumber <= WALK_RUN_PHASE_WEEKS
  const sessions: SessionSkeleton[] = []

  const qualityType = pickQualitySessionType(
    weekNumber, totalWeeks, isRecoveryWeek, isTaperWeek, level, runDays, isWalkRunPhase
  )

  const layout = getWeekLayout(runDays, strengthSessionCount, qualityType !== null)

  // Easy runs share the remaining volume after the long run
  const qualitySlotCount = qualityType !== null ? 1 : 0
  const easyRunDays = Math.max(1, runDays - (isTaperWeek ? 0 : 1) - qualitySlotCount)
  const easyVolume = Math.max(0, distanceKm - (isTaperWeek ? 0 : longRunKm))
  const easyDist = Math.round((easyVolume / easyRunDays) * 10) / 10

  let sessionIdx = 0
  const msPerDay = 24 * 60 * 60 * 1000

  for (let day = 1; day <= 7; day++) {
    const isRunDay = layout.run.includes(day)
    const isStrengthDay = layout.strength.includes(day)
    const sessionDate = new Date(weekStart.getTime() + (day - 1) * msPerDay)

    if (isStrengthDay) {
      const exercises = getStrengthSessionExercises(strengthSessionIndex + sessionIdx)
      sessions.push({
        dayOfWeek: day,
        sessionDate,
        sessionType: 'STRENGTH',
        title: 'Strength Training',
        targetDurationMinutes: 30,
        targetDistanceKm: null,
        exercises,
        difficultyLabel: 'MODERATE',
      })
      sessionIdx++
    } else if (isRunDay) {
      if (day === LONG_RUN_DAY && !isWalkRunPhase) {
        // Hal Higdon N1: long run on Sunday; the weekly capstone effort
        sessions.push({
          dayOfWeek: day,
          sessionDate,
          sessionType: 'LONG_RUN',
          title: 'Long Run',
          targetDurationMinutes: Math.round(longRunKm / DEFAULT_EASY_PACE_KM_PER_MIN),
          targetDistanceKm: longRunKm,
          exercises: null,
          difficultyLabel: 'MODERATE',
        })
      } else if (day === QUALITY_DAY && qualityType !== null && !isWalkRunPhase) {
        // NRC: midweek quality session always sits between two recovery runs (Tue easy → Wed quality → Thu easy)
        // Higdon N2/Intermediate: Wednesday tempo runs — never adjacent to weekend long run
        sessions.push({
          dayOfWeek: day,
          sessionDate,
          sessionType: qualityType,
          title: QUALITY_TITLES[qualityType],
          targetDurationMinutes: getQualityDuration(qualityType, weekNumber, totalWeeks, isTaperWeek),
          targetDistanceKm: null,
          exercises: null,
          difficultyLabel: qualityType === 'FARTLEK' ? 'MODERATE' : 'HARD',
        })
      } else {
        const easyType = isWalkRunPhase ? 'WALK_RUN' : 'EASY_RUN'
        const dist = isTaperWeek ? Math.round(easyDist * 0.5 * 10) / 10 : easyDist
        sessions.push({
          dayOfWeek: day,
          sessionDate,
          sessionType: easyType,
          title: easyType === 'WALK_RUN' ? 'Walk/Run Intervals' : 'Easy Run',
          targetDurationMinutes: Math.round(Math.max(dist, 1) / DEFAULT_EASY_PACE_KM_PER_MIN),
          targetDistanceKm: dist,
          exercises: null,
          difficultyLabel: 'EASY',
        })
      }
    } else {
      sessions.push({
        dayOfWeek: day,
        sessionDate,
        sessionType: 'REST',
        title: 'Rest Day',
        targetDurationMinutes: null,
        targetDistanceKm: null,
        exercises: null,
        difficultyLabel: null,
      })
    }
  }

  return sessions
}

function buildRaceWeekSessions(raceDate: Date, weekStart: Date): SessionSkeleton[] {
  const msPerDay = 24 * 60 * 60 * 1000
  const raceDayOfWeek = Math.round((raceDate.getTime() - weekStart.getTime()) / msPerDay) + 1
  const sessions: SessionSkeleton[] = []

  for (let day = 1; day <= 7; day++) {
    const sessionDate = new Date(weekStart.getTime() + (day - 1) * msPerDay)
    if (day === raceDayOfWeek) {
      sessions.push({
        dayOfWeek: day,
        sessionDate,
        sessionType: 'LONG_RUN',
        title: 'Race Day',
        targetDurationMinutes: null,
        targetDistanceKm: null,
        exercises: null,
        difficultyLabel: 'HARD',
      })
    } else if (day === raceDayOfWeek - 1) {
      sessions.push({
        dayOfWeek: day,
        sessionDate,
        sessionType: 'EASY_RUN',
        title: 'Pre-Race Shakeout',
        targetDurationMinutes: 20,
        targetDistanceKm: 3,
        exercises: null,
        difficultyLabel: 'EASY',
      })
    } else {
      sessions.push({
        dayOfWeek: day,
        sessionDate,
        sessionType: 'REST',
        title: 'Rest Day',
        targetDurationMinutes: null,
        targetDistanceKm: null,
        exercises: null,
        difficultyLabel: null,
      })
    }
  }

  return sessions
}

function getWeekLayout(
  runDays: number,
  strengthDays: number,
  hasQuality: boolean
): { run: number[]; strength: number[] } {
  // Strength placement follows RRCA principle: not the day before a hard run (quality) or long run
  //   Primary  → Fri (5): 2 days before Sunday long run; clear of Wednesday quality
  //   Secondary → Mon (1): recovery-intensity day post-long-run (Higdon N2: cross-train on Monday)
  //   Never Sat (6): immediately before Sunday long run — RRCA violation
  //   Never Tue (2): day before Wednesday quality when quality is scheduled — RRCA violation
  const strengthSlots: number[] = []
  if (strengthDays >= 1) strengthSlots.push(5)  // Fri
  if (strengthDays >= 2) strengthSlots.push(1)  // Mon

  // Long run always anchors to Sunday (LONG_RUN_DAY)
  // Quality on Wednesday (QUALITY_DAY) when ≥3 run days available (NRC: Speed day midweek)
  const runSlots: number[] = [LONG_RUN_DAY]
  if (hasQuality && runDays >= 3) runSlots.push(QUALITY_DAY)

  // Easy run slots in preference order: Tue, Thu, Sat, Mon
  // Tue/Thu/Sat are the classic interstitial days flanking hard sessions
  // Mon only if not occupied by strength (recovery-day easy run)
  const easyPreference = [2, 4, 6, 1].filter(d => !strengthSlots.includes(d) && d !== LONG_RUN_DAY)
  for (const day of easyPreference) {
    if (runSlots.length >= runDays) break
    runSlots.push(day)
  }

  return { run: runSlots.sort((a, b) => a - b), strength: strengthSlots }
}

export function generatePlanSkeleton(
  profile: UserProfileInput,
  raceDate: Date
): PlanSkeleton {
  const startDate = new Date()
  startDate.setHours(0, 0, 0, 0)

  const msPerWeek = 7 * 24 * 60 * 60 * 1000
  const weeksUntilRace = Math.ceil((raceDate.getTime() - startDate.getTime()) / msPerWeek)
  const totalWeeks = Math.max(MIN_WEEKS, weeksUntilRace)

  const [startVolMin, startVolMax] = STARTING_VOLUME_KM[profile.experienceLevel]
  let currentVolume = (startVolMin + startVolMax) / 2

  const strengthPerWeek = determineStrengthSessions(profile)
  let strengthSessionIndex = 0

  const longRunStart = LONG_RUN_START_KM[profile.experienceLevel]
  const longRunPeak = LONG_RUN_PEAK_KM[profile.experienceLevel]

  const weeks: WeekSkeleton[] = []
  let weekVolume = currentVolume
  let peakVolume = currentVolume
  let cyclePosition = 0 // 0-based within build+recovery cycle

  // True when the plan's final week is a partial week containing the race date
  const lastWeekStart = new Date(startDate.getTime() + (totalWeeks - 1) * msPerWeek)
  const isLastWeekRaceWeek = raceDate >= lastWeekStart &&
    raceDate < new Date(lastWeekStart.getTime() + 7 * 24 * 60 * 60 * 1000)

  // Taper anchors to training weeks, excluding race week
  const trainingWeeks = isLastWeekRaceWeek ? totalWeeks - 1 : totalWeeks
  const peakBuildWeek = trainingWeeks - TAPER_WEEKS

  for (let w = 0; w < totalWeeks; w++) {
    const weekNumber = w + 1
    const isRaceWeek = isLastWeekRaceWeek && w === totalWeeks - 1
    const isTaperWeek = !isRaceWeek && w >= trainingWeeks - TAPER_WEEKS

    const weekStart = new Date(startDate.getTime() + w * msPerWeek)
    const weekEnd = new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000)

    let isRecoveryWeek = false
    let distanceThisWeek: number

    if (isTaperWeek) {
      const taperIdx = w - (trainingWeeks - TAPER_WEEKS)
      distanceThisWeek = taperIdx === 0
        ? Math.round(peakVolume * TAPER_WEEK_1_MULTIPLIER * 10) / 10
        : Math.round(peakVolume * TAPER_WEEK_2_MULTIPLIER * 10) / 10
    } else {
      const cycleLen = BUILD_CYCLE_LENGTH + RECOVERY_CYCLE_LENGTH
      const posInCycle = cyclePosition % cycleLen

      if (posInCycle === BUILD_CYCLE_LENGTH) {
        // Recovery week
        isRecoveryWeek = true
        distanceThisWeek = Math.round(weekVolume * RECOVERY_WEEK_MULTIPLIER * 10) / 10
        cyclePosition++
      } else {
        // Build week
        distanceThisWeek = Math.round(weekVolume * 10) / 10
        peakVolume = Math.max(peakVolume, distanceThisWeek)
        weekVolume = Math.round(nextVolume(distanceThisWeek) * 10) / 10
        cyclePosition++
      }
    }

    // Long run builds independently toward its peak, then tapers
    let longRunKm: number
    if (isTaperWeek) {
      const taperIdx = w - (trainingWeeks - TAPER_WEEKS)
      const multiplier = taperIdx === 0 ? TAPER_WEEK_1_MULTIPLIER : TAPER_WEEK_2_MULTIPLIER
      longRunKm = Math.round(longRunPeak * multiplier * 10) / 10
    } else if (isRecoveryWeek) {
      const progress = Math.min(peakBuildWeek > 1 ? (weekNumber - 1) / (peakBuildWeek - 1) : 1, 1)
      const baseLongRun = longRunStart + progress * (longRunPeak - longRunStart)
      longRunKm = Math.round(baseLongRun * RECOVERY_WEEK_MULTIPLIER * 10) / 10
    } else {
      const progress = Math.min(peakBuildWeek > 1 ? (weekNumber - 1) / (peakBuildWeek - 1) : 1, 1)
      longRunKm = Math.round((longRunStart + progress * (longRunPeak - longRunStart)) * 10) / 10
    }

    const strengthCount = isRaceWeek ? 0 : strengthPerWeek[Math.min(w, strengthPerWeek.length - 1)]
    const sessions = isRaceWeek
      ? buildRaceWeekSessions(raceDate, weekStart)
      : buildWeekSessions(
          weekNumber,
          trainingWeeks,
          distanceThisWeek,
          longRunKm,
          profile,
          strengthCount,
          strengthSessionIndex,
          weekStart,
          isRecoveryWeek
        )

    strengthSessionIndex += strengthCount

    weeks.push({
      weekNumber,
      startDate: weekStart,
      endDate: weekEnd,
      totalDistanceKm: isRaceWeek ? 3 : distanceThisWeek,
      isRecoveryWeek,
      isTaperWeek,
      isRaceWeek,
      sessions,
    })
  }

  return {
    startDate,
    raceDate,
    totalWeeks,
    experienceLevel: profile.experienceLevel,
    weeks,
  }
}
