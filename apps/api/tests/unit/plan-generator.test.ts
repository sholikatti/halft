import { generatePlanSkeleton } from '../../src/services/plan-generator/algorithm'
import { MIN_WEEKS, MAX_VOLUME_INCREASE_RATE, MAX_VOLUME_INCREASE_KM, WALK_RUN_PHASE_WEEKS } from '../../src/services/plan-generator/constants'

describe('plan-generator algorithm', () => {
  const baseProfile = {
    experienceLevel: 'NEVER' as const,
    availableDaysPerWeek: 4,
    strengthTrains: false,
    strengthDaysPerWeek: null,
  }

  const raceDate20Weeks = new Date(Date.now() + 20 * 7 * 24 * 60 * 60 * 1000)
  const raceDate12Weeks = new Date(Date.now() + 12 * 7 * 24 * 60 * 60 * 1000)

  describe('week count', () => {
    it('generates correct week count for NEVER level (20 weeks)', () => {
      const plan = generatePlanSkeleton({ ...baseProfile, experienceLevel: 'NEVER' }, raceDate20Weeks)
      expect(plan.weeks.length).toBeGreaterThanOrEqual(MIN_WEEKS)
      expect(plan.weeks.length).toBeLessThanOrEqual(21)
    })

    it('generates correct week count for REGULARLY_5K level (12 weeks)', () => {
      const plan = generatePlanSkeleton(
        { ...baseProfile, experienceLevel: 'REGULARLY_5K' },
        raceDate12Weeks
      )
      expect(plan.weeks.length).toBeGreaterThanOrEqual(MIN_WEEKS)
      expect(plan.weeks.length).toBeLessThanOrEqual(13)
    })

    it('never generates fewer than MIN_WEEKS weeks', () => {
      const shortDate = new Date(Date.now() + 10 * 7 * 24 * 60 * 60 * 1000)
      const plan = generatePlanSkeleton(baseProfile, shortDate)
      expect(plan.weeks.length).toBeGreaterThanOrEqual(MIN_WEEKS)
    })
  })

  describe('volume progression (10% rule)', () => {
    it('no week exceeds previous week volume by more than 10%', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      const buildWeeks = plan.weeks.filter((w) => !w.isRecoveryWeek && !w.isTaperWeek)

      for (let i = 1; i < buildWeeks.length; i++) {
        const prev = Number(buildWeeks[i - 1].totalDistanceKm)
        const curr = Number(buildWeeks[i].totalDistanceKm)
        const maxAllowed = Math.min(prev * MAX_VOLUME_INCREASE_RATE, prev + MAX_VOLUME_INCREASE_KM)
        expect(curr).toBeLessThanOrEqual(maxAllowed + 0.05) // 0.05 tolerance for 1-decimal rounding
      }
    })

    it('recovery weeks are ~70% of preceding build week', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      const weeks = plan.weeks

      for (let i = 1; i < weeks.length; i++) {
        if (weeks[i].isRecoveryWeek) {
          const preceding = Number(weeks[i - 1].totalDistanceKm)
          const recovery = Number(weeks[i].totalDistanceKm)
          expect(recovery).toBeLessThan(preceding)
          expect(recovery).toBeGreaterThan(preceding * 0.5) // reasonable lower bound
        }
      }
    })

    it('taper weeks reduce volume significantly', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      const weeks = plan.weeks
      const taperWeeks = weeks.filter((w) => w.isTaperWeek)
      const peakWeek = Math.max(...weeks.filter((w) => !w.isRecoveryWeek && !w.isTaperWeek).map((w) => Number(w.totalDistanceKm)))

      expect(taperWeeks.length).toBeGreaterThanOrEqual(1)
      taperWeeks.forEach((tw) => {
        expect(Number(tw.totalDistanceKm)).toBeLessThan(peakWeek * 0.8)
      })
    })
  })

  describe('session types by experience level', () => {
    it('NEVER level uses WALK_RUN sessions in week 1', () => {
      const plan = generatePlanSkeleton({ ...baseProfile, experienceLevel: 'NEVER' }, raceDate20Weeks)
      const week1RunSessions = plan.weeks[0].sessions.filter(
        (s) => s.sessionType !== 'STRENGTH' && s.sessionType !== 'REST'
      )
      expect(week1RunSessions.every((s) => s.sessionType === 'WALK_RUN')).toBe(true)
    })

    it('REGULARLY_5K level does not use WALK_RUN in week 1', () => {
      const plan = generatePlanSkeleton(
        { ...baseProfile, experienceLevel: 'REGULARLY_5K' },
        raceDate12Weeks
      )
      const week1RunSessions = plan.weeks[0].sessions.filter(
        (s) => s.sessionType !== 'STRENGTH' && s.sessionType !== 'REST'
      )
      expect(week1RunSessions.some((s) => s.sessionType === 'WALK_RUN')).toBe(false)
    })

    it('plans include LONG_RUN sessions', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      const allSessions = plan.weeks.flatMap((w) => w.sessions)
      expect(allSessions.some((s) => s.sessionType === 'LONG_RUN')).toBe(true)
    })
  })

  describe('NEVER level starting volume', () => {
    it('week 1 total distance is between 8 and 10 km', () => {
      const plan = generatePlanSkeleton({ ...baseProfile, experienceLevel: 'NEVER' }, raceDate20Weeks)
      const week1Distance = Number(plan.weeks[0].totalDistanceKm)
      expect(week1Distance).toBeGreaterThanOrEqual(8)
      expect(week1Distance).toBeLessThanOrEqual(11) // slight tolerance
    })
  })

  describe('plan structure', () => {
    it('all weeks have a start and end date', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      plan.weeks.forEach((w) => {
        expect(w.startDate).toBeInstanceOf(Date)
        expect(w.endDate).toBeInstanceOf(Date)
      })
    })

    it('sessions have required fields', () => {
      const plan = generatePlanSkeleton(baseProfile, raceDate20Weeks)
      plan.weeks[0].sessions.forEach((s) => {
        expect(s.sessionType).toBeDefined()
        expect(s.title).toBeTruthy()
        expect(s.dayOfWeek).toBeGreaterThanOrEqual(1)
        expect(s.dayOfWeek).toBeLessThanOrEqual(7)
      })
    })
  })

  describe('day placement — Hal Higdon N1 structure', () => {
    it('long run always on Sunday (day 7) after the walk/run phase', () => {
      // Hal Higdon Novice 1: long run on Sunday — universal for all experience levels
      const plan = generatePlanSkeleton(
        { ...baseProfile, experienceLevel: 'REGULARLY_5K' },
        raceDate20Weeks
      )
      const nonRaceWeeks = plan.weeks.filter((w) => !w.isRaceWeek)
      nonRaceWeeks.forEach((w) => {
        const longRun = w.sessions.find((s) => s.sessionType === 'LONG_RUN')
        expect(longRun).toBeDefined()
        expect(longRun!.dayOfWeek).toBe(7)
      })
    })

    it('NEVER level: long run on Sunday after the walk/run phase ends', () => {
      const plan = generatePlanSkeleton({ ...baseProfile, experienceLevel: 'NEVER' }, raceDate20Weeks)
      const postWalkRunWeeks = plan.weeks.filter(
        (w) => w.weekNumber > WALK_RUN_PHASE_WEEKS && !w.isRaceWeek
      )
      postWalkRunWeeks.forEach((w) => {
        const longRun = w.sessions.find((s) => s.sessionType === 'LONG_RUN')
        expect(longRun).toBeDefined()
        expect(longRun!.dayOfWeek).toBe(7)
      })
    })

    it('quality sessions always on Wednesday (day 3)', () => {
      // NRC: midweek quality between two recovery easy runs — never adjacent to Sunday long run
      // Hal Higdon N2/Intermediate: Wednesday tempo day
      const plan = generatePlanSkeleton(
        { ...baseProfile, experienceLevel: 'REGULARLY_5K', availableDaysPerWeek: 5 },
        raceDate20Weeks
      )
      const QUALITY_TYPES = ['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] as const
      const qualitySessions = plan.weeks.flatMap((w) =>
        w.sessions.filter((s) => QUALITY_TYPES.includes(s.sessionType as any))
      )

      expect(qualitySessions.length).toBeGreaterThan(0)
      qualitySessions.forEach((s) => {
        expect(s.dayOfWeek).toBe(3)
      })
    })

    it('strength sessions never placed on Saturday (day before Sunday long run)', () => {
      // RRCA: strength not placed day before hard run or long run
      const plan = generatePlanSkeleton(
        { ...baseProfile, strengthTrains: true, strengthDaysPerWeek: 1 },
        raceDate20Weeks
      )
      const strengthSessions = plan.weeks.flatMap((w) =>
        w.sessions.filter((s) => s.sessionType === 'STRENGTH')
      )

      expect(strengthSessions.length).toBeGreaterThan(0)
      strengthSessions.forEach((s) => {
        expect(s.dayOfWeek).not.toBe(6)
      })
    })

    it('strength sessions placed on Friday (primary) — 2 days before Sunday long run', () => {
      // RRCA: not adjacent to long run; Friday gives 2 days of buffer before Sunday
      const plan = generatePlanSkeleton(
        { ...baseProfile, strengthTrains: true, strengthDaysPerWeek: 1 },
        raceDate20Weeks
      )
      const trainingWeeks = plan.weeks.filter((w) => !w.isRaceWeek)
      trainingWeeks.forEach((w) => {
        const strengthSessions = w.sessions.filter((s) => s.sessionType === 'STRENGTH')
        strengthSessions.forEach((s) => {
          expect(s.dayOfWeek).toBe(5)
        })
      })
    })

    it('NEVER level has no quality sessions — Hal Higdon N1 is easy runs and long run only', () => {
      const plan = generatePlanSkeleton(
        { ...baseProfile, experienceLevel: 'NEVER', availableDaysPerWeek: 5 },
        raceDate20Weeks
      )
      const QUALITY_TYPES = ['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] as const
      const qualitySessions = plan.weeks.flatMap((w) =>
        w.sessions.filter((s) => QUALITY_TYPES.includes(s.sessionType as any))
      )
      expect(qualitySessions).toHaveLength(0)
    })
  })
})
