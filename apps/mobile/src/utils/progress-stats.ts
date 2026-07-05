import { TrainingWeek, CompletionSummary } from '../store/plan-store'
import { LoggedRun } from '../store/run-store'

export type { TrainingWeek, LoggedRun }

export interface WeeklyDistancePoint {
  weekId: string
  weekNumber: number
  label: string
  plannedKm: number
  actualKm: number
  isRecoveryWeek: boolean
  isTaperWeek: boolean
}

export interface PaceTrendPoint {
  runId: string
  date: string
  pacePerKm: string
  paceSeconds: number
}

export interface ProgressStats {
  weeklyDistance: WeeklyDistancePoint[]
  paceTrend: PaceTrendPoint[]
  completionRate: number | null
  streakWeeks: number
  totalRunsLogged: number
  totalDistanceAllTimeKm: number
  hasAnyRuns: boolean
}

function isElapsed(week: TrainingWeek, today: string): boolean {
  return week.endDate < today
}

function weekLabel(week: TrainingWeek): string {
  if (week.isRaceWeek) return 'Race Week'
  if (week.isTaperWeek) return 'Taper'
  if (week.isRecoveryWeek) return 'Recovery'
  return `Week ${week.weekNumber}`
}

function paceStringToSeconds(pace: string): number {
  const [min, sec] = pace.split(':').map(Number)
  return min * 60 + sec
}

function computeStreak(elapsedWeeksMostRecentFirst: TrainingWeek[]): number {
  let streak = 0
  for (const week of elapsedWeeksMostRecentFirst) {
    const summary = week.completionSummary
    if (!summary || summary.active_sessions === 0) break
    const rate = summary.completed_sessions / summary.active_sessions
    if (rate >= 0.8) streak++
    else break
  }
  return streak
}

export function computeProgressStats(
  weeks: TrainingWeek[],
  runs: LoggedRun[],
  planStartDate: string,
  today: string = new Date().toISOString().slice(0, 10)
): ProgressStats {
  const elapsed = weeks
    .filter((w) => isElapsed(w, today))
    .sort((a, b) => (a.startDate < b.startDate ? -1 : 1))

  const planRuns = runs.filter((r) => r.date >= planStartDate)

  const weeklyDistance: WeeklyDistancePoint[] = elapsed.map((week) => {
    const actualKm = planRuns
      .filter((r) => r.date >= week.startDate && r.date <= week.endDate)
      .reduce((sum, r) => sum + r.distanceKm, 0)
    return {
      weekId: week.weekId,
      weekNumber: week.weekNumber,
      label: weekLabel(week),
      plannedKm: week.totalDistanceKm,
      actualKm,
      isRecoveryWeek: week.isRecoveryWeek,
      isTaperWeek: week.isTaperWeek,
    }
  })

  // Pace trend: most recent 10 runs, displayed oldest-first
  const sortedRunsDesc = [...runs].sort((a, b) => (a.date > b.date ? -1 : 1))
  const recentRuns = sortedRunsDesc.slice(0, 10)
  const paceTrend: PaceTrendPoint[] = recentRuns
    .reverse()
    .map((r) => ({
      runId: r.runId,
      date: r.date,
      pacePerKm: r.pacePerKm,
      paceSeconds: paceStringToSeconds(r.pacePerKm),
    }))

  const totalCompleted = elapsed.reduce(
    (sum, w) => sum + (w.completionSummary?.completed_sessions ?? 0),
    0
  )
  const totalActive = elapsed.reduce(
    (sum, w) => sum + (w.completionSummary?.active_sessions ?? 0),
    0
  )
  const completionRate = totalActive > 0 ? totalCompleted / totalActive : null

  const elapsedMostRecentFirst = [...elapsed].reverse()
  const streakWeeks = computeStreak(elapsedMostRecentFirst)

  const totalDistanceAllTimeKm = runs.reduce((sum, r) => sum + r.distanceKm, 0)

  return {
    weeklyDistance,
    paceTrend,
    completionRate,
    streakWeeks,
    totalRunsLogged: runs.length,
    totalDistanceAllTimeKm,
    hasAnyRuns: runs.length > 0,
  }
}
