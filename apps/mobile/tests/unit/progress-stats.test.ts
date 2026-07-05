import {
  computeProgressStats,
  WeeklyDistancePoint,
  PaceTrendPoint,
  ProgressStats,
} from '../../src/utils/progress-stats'
import { TrainingWeek, LoggedRun } from '../../src/utils/progress-stats'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeWeek(overrides: Partial<TrainingWeek> & { weekId: string; startDate: string; endDate: string }): TrainingWeek {
  return {
    weekNumber: 1,
    totalDistanceKm: 30,
    isRecoveryWeek: false,
    isTaperWeek: false,
    isRaceWeek: false,
    sessions: [],
    completionSummary: { total_sessions: 4, active_sessions: 4, completed_sessions: 4, skipped_sessions: 0, incomplete_sessions: 0 },
    ...overrides,
  }
}

function makeRun(overrides: Partial<LoggedRun> & { runId: string; date: string }): LoggedRun {
  return {
    distanceKm: 10,
    distanceMiles: 6.2,
    durationMinutes: 60,
    pacePerKm: '6:00',
    pacePerMile: '9:39',
    effortLabel: null,
    notes: null,
    linkedSessionId: null,
    ...overrides,
  }
}

// ─── isElapsed (via computeProgressStats behavior) ────────────────────────────

describe('elapsed week filtering', () => {
  it('excludes weeks whose endDate is today or in the future', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26' }), // elapsed
      makeWeek({ weekId: 'w2', weekNumber: 2, startDate: '2026-06-27', endDate: today }),          // current (not elapsed)
      makeWeek({ weekId: 'w3', weekNumber: 3, startDate: '2026-07-05', endDate: '2026-07-11' }),  // future
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance).toHaveLength(1)
    expect(result.weeklyDistance[0].weekId).toBe('w1')
  })

  it('includes a week whose endDate is strictly before today', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-07-03' }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance).toHaveLength(1)
  })
})

// ─── paceStringToSeconds ──────────────────────────────────────────────────────

describe('paceStringToSeconds (via pace trend ordering)', () => {
  it('pace trend is in chronological order (oldest first)', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-06-01', pacePerKm: '5:30' }),
      makeRun({ runId: 'r2', date: '2026-06-08', pacePerKm: '5:15' }),
      makeRun({ runId: 'r3', date: '2026-06-15', pacePerKm: '5:00' }),
    ]
    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.paceTrend[0].runId).toBe('r1')
    expect(result.paceTrend[1].runId).toBe('r2')
    expect(result.paceTrend[2].runId).toBe('r3')
  })

  it('paceSeconds is correctly parsed from "m:ss" format', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-06-01', pacePerKm: '5:42' }),
    ]
    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.paceTrend[0].paceSeconds).toBe(5 * 60 + 42)
    expect(result.paceTrend[0].pacePerKm).toBe('5:42')
  })
})

// ─── pace trend window ────────────────────────────────────────────────────────

describe('pace trend window', () => {
  it('caps pace trend at 10 most recent runs', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = Array.from({ length: 15 }, (_, i) =>
      makeRun({ runId: `r${i}`, date: `2026-0${i < 9 ? '5' : '6'}-${String(i + 1).padStart(2, '0')}`, pacePerKm: '5:30' })
    ).sort((a, b) => (a.date < b.date ? -1 : 1))

    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.paceTrend).toHaveLength(10)
  })

  it('renders with 1 run without error', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [makeRun({ runId: 'r1', date: '2026-06-01' })]
    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.paceTrend).toHaveLength(1)
  })

  it('renders with 0 runs — pace trend is empty', () => {
    const today = '2026-07-04'
    const result = computeProgressStats([], [], '2026-01-01', today)
    expect(result.paceTrend).toHaveLength(0)
  })
})

// ─── weekly distance bucketing ────────────────────────────────────────────────

describe('weekly distance bucketing', () => {
  it('sums actual km for runs within the week date range', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26', totalDistanceKm: 40 }),
    ]
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-06-21', distanceKm: 10 }),
      makeRun({ runId: 'r2', date: '2026-06-24', distanceKm: 15 }),
      makeRun({ runId: 'r3', date: '2026-07-01', distanceKm: 8 }), // outside range
    ]
    const result = computeProgressStats(weeks, runs, '2026-06-20', today)
    expect(result.weeklyDistance[0].actualKm).toBeCloseTo(25)
    expect(result.weeklyDistance[0].plannedKm).toBe(40)
  })

  it('preserves recovery and taper flags', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26', isRecoveryWeek: true }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].isRecoveryWeek).toBe(true)
  })

  it('orders elapsed weeks oldest first', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w2', weekNumber: 2, startDate: '2026-06-27', endDate: '2026-07-03' }),
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26' }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].weekId).toBe('w1')
    expect(result.weeklyDistance[1].weekId).toBe('w2')
  })
})

// ─── pre-plan run exclusion (FR-009) ─────────────────────────────────────────

describe('pre-plan run exclusion', () => {
  it('excludes runs logged before planStartDate from weekly bucketing', () => {
    const today = '2026-07-04'
    const planStartDate = '2026-06-20'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26', totalDistanceKm: 30 }),
    ]
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-06-19', distanceKm: 12 }), // before plan
      makeRun({ runId: 'r2', date: '2026-06-21', distanceKm: 10 }),
    ]
    const result = computeProgressStats(weeks, runs, planStartDate, today)
    expect(result.weeklyDistance[0].actualKm).toBeCloseTo(10)
  })

  it('still includes pre-plan runs in totalDistanceAllTimeKm', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-05-01', distanceKm: 12 }),
      makeRun({ runId: 'r2', date: '2026-06-21', distanceKm: 10 }),
    ]
    const result = computeProgressStats([], runs, '2026-06-20', today)
    expect(result.totalDistanceAllTimeKm).toBeCloseTo(22)
  })
})

// ─── completion rate ──────────────────────────────────────────────────────────

describe('completion rate', () => {
  it('computes overall completion rate across elapsed weeks', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({
        weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26',
        completionSummary: { total_sessions: 5, active_sessions: 4, completed_sessions: 3, skipped_sessions: 1, incomplete_sessions: 0 },
      }),
      makeWeek({
        weekId: 'w2', weekNumber: 2, startDate: '2026-06-27', endDate: '2026-07-03',
        completionSummary: { total_sessions: 5, active_sessions: 4, completed_sessions: 4, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    // (3 + 4) / (4 + 4) = 7/8 = 0.875
    expect(result.completionRate).toBeCloseTo(0.875)
  })

  it('returns null when no elapsed weeks exist', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-07-05', endDate: '2026-07-11' }), // future
    ]
    const result = computeProgressStats(weeks, [], '2026-07-05', today)
    expect(result.completionRate).toBeNull()
  })

  it('returns null when totalActive is 0', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({
        weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26',
        completionSummary: { total_sessions: 1, active_sessions: 0, completed_sessions: 0, skipped_sessions: 0, incomplete_sessions: 1 },
      }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.completionRate).toBeNull()
  })
})

// ─── computeStreak ────────────────────────────────────────────────────────────

describe('streak calculation', () => {
  it('counts consecutive elapsed weeks (most recent backward) at >= 80%', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({
        weekId: 'w1', weekNumber: 1, startDate: '2026-06-06', endDate: '2026-06-12',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 5, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
      makeWeek({
        weekId: 'w2', weekNumber: 2, startDate: '2026-06-13', endDate: '2026-06-19',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 5, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
      makeWeek({
        weekId: 'w3', weekNumber: 3, startDate: '2026-06-20', endDate: '2026-06-26',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 5, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-06', today)
    expect(result.streakWeeks).toBe(3)
  })

  it('resets streak when most recent elapsed week falls below 80%', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({
        weekId: 'w1', weekNumber: 1, startDate: '2026-06-13', endDate: '2026-06-19',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 5, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
      makeWeek({
        weekId: 'w2', weekNumber: 2, startDate: '2026-06-20', endDate: '2026-06-26',
        // 2/5 = 40% — breaks streak
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 2, skipped_sessions: 3, incomplete_sessions: 0 },
      }),
      makeWeek({
        weekId: 'w3', weekNumber: 3, startDate: '2026-06-27', endDate: '2026-07-03',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 5, skipped_sessions: 0, incomplete_sessions: 0 },
      }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-13', today)
    // Most recent elapsed = w3 (100%), then w2 (40%) breaks it → streak = 1
    expect(result.streakWeeks).toBe(1)
  })

  it('returns 0 streak when fewer than 1 elapsed week', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 1, startDate: '2026-07-05', endDate: '2026-07-11' }),
    ]
    const result = computeProgressStats(weeks, [], '2026-07-05', today)
    expect(result.streakWeeks).toBe(0)
  })

  it('80% exactly counts as qualifying', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({
        weekId: 'w1', weekNumber: 1, startDate: '2026-06-20', endDate: '2026-06-26',
        completionSummary: { total_sessions: 5, active_sessions: 5, completed_sessions: 4, skipped_sessions: 1, incomplete_sessions: 0 },
      }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.streakWeeks).toBe(1)
  })
})

// ─── empty state ──────────────────────────────────────────────────────────────

describe('empty state', () => {
  it('hasAnyRuns is false when no runs logged', () => {
    const today = '2026-07-04'
    const result = computeProgressStats([], [], '2026-01-01', today)
    expect(result.hasAnyRuns).toBe(false)
  })

  it('hasAnyRuns is true when at least one run logged', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [makeRun({ runId: 'r1', date: '2026-06-01' })]
    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.hasAnyRuns).toBe(true)
  })

  it('totalRunsLogged reflects the number of runs', () => {
    const today = '2026-07-04'
    const runs: LoggedRun[] = [
      makeRun({ runId: 'r1', date: '2026-06-01' }),
      makeRun({ runId: 'r2', date: '2026-06-08' }),
    ]
    const result = computeProgressStats([], runs, '2026-01-01', today)
    expect(result.totalRunsLogged).toBe(2)
  })
})

// ─── week label ───────────────────────────────────────────────────────────────

describe('week label', () => {
  it('labels recovery weeks correctly', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 3, startDate: '2026-06-20', endDate: '2026-06-26', isRecoveryWeek: true }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].label).toBe('Recovery')
  })

  it('labels taper weeks correctly', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 10, startDate: '2026-06-20', endDate: '2026-06-26', isTaperWeek: true }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].label).toBe('Taper')
  })

  it('labels race weeks correctly', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 12, startDate: '2026-06-20', endDate: '2026-06-26', isRaceWeek: true }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].label).toBe('Race Week')
  })

  it('labels regular weeks as "Week N"', () => {
    const today = '2026-07-04'
    const weeks: TrainingWeek[] = [
      makeWeek({ weekId: 'w1', weekNumber: 5, startDate: '2026-06-20', endDate: '2026-06-26' }),
    ]
    const result = computeProgressStats(weeks, [], '2026-06-20', today)
    expect(result.weeklyDistance[0].label).toBe('Week 5')
  })
})
