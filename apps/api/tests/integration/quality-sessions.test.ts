import request from 'supertest'
import { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import authPlugin from '../../src/plugins/auth.js'
import errorHandlerPlugin from '../../src/plugins/error-handler.js'
import onboardingRoutes from '../../src/routes/onboarding/index.js'
import planRoutes from '../../src/routes/plans/index.js'
import runsRoutes from '../../src/routes/runs/index.js'
import { createTestJwt, resetDatabase, createTestUser, prisma } from './setup.js'

async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false })
  await app.register(authPlugin)
  await app.register(errorHandlerPlugin)
  await app.register(onboardingRoutes, { prefix: '/api/v1' })
  await app.register(planRoutes, { prefix: '/api/v1' })
  await app.register(runsRoutes, { prefix: '/api/v1' })
  await app.ready()
  return app
}

async function createPlanWithProfile(
  app: FastifyInstance,
  token: string,
  options: {
    experienceLevel: 'NEVER' | 'OCCASIONALLY' | 'REGULARLY_5K'
    availableDaysPerWeek?: number
    raceDate?: string
  }
): Promise<any> {
  const { experienceLevel, availableDaysPerWeek = 4, raceDate = '2027-06-01' } = options

  await request(app.server).post('/api/v1/onboarding/start').set('Authorization', `Bearer ${token}`)

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 1, answer: { experience_level: experienceLevel } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 2, answer: { available_days_per_week: availableDaysPerWeek } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 3, answer: { strength_trains: false } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 5, answer: { goal_race_date: raceDate } })

  const res = await request(app.server)
    .post('/api/v1/onboarding/complete')
    .set('Authorization', `Bearer ${token}`)

  return res.body
}

const QUALITY_TYPES = ['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN']

let app: FastifyInstance

beforeAll(async () => {
  app = await buildTestApp()
})

afterAll(async () => {
  await app.close()
})

beforeEach(async () => {
  await resetDatabase()
})

// ─── Quality session placement — REGULARLY_5K ─────────────────────────────

describe('Quality session placement — REGULARLY_5K with 4 days/week', () => {
  let plan: any

  beforeEach(async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    plan = await createPlanWithProfile(app, token, { experienceLevel: 'REGULARLY_5K', availableDaysPerWeek: 4 })
  })

  it('fartlek sessions appear at or after the fartlek threshold week', () => {
    const totalWeeks: number = plan.total_weeks
    const fartlekStart = Math.ceil(totalWeeks * 0.31)

    const fartlekSessions = plan.weeks.flatMap((w: any) =>
      w.sessions
        .filter((s: any) => s.session_type === 'FARTLEK')
        .map((s: any) => ({ ...s, weekNumber: w.week_number }))
    )

    expect(fartlekSessions.length).toBeGreaterThan(0)
    fartlekSessions.forEach((s: any) => {
      expect(s.weekNumber).toBeGreaterThanOrEqual(fartlekStart)
    })
  })

  it('tempo run sessions appear at or after the tempo threshold week', () => {
    const totalWeeks: number = plan.total_weeks
    const tempoStart = Math.ceil(totalWeeks * 0.56)

    const tempoSessions = plan.weeks.flatMap((w: any) =>
      w.sessions
        .filter((s: any) => s.session_type === 'TEMPO_RUN')
        .map((s: any) => ({ ...s, weekNumber: w.week_number }))
    )

    expect(tempoSessions.length).toBeGreaterThan(0)
    tempoSessions.forEach((s: any) => {
      expect(s.weekNumber).toBeGreaterThanOrEqual(tempoStart)
    })
  })

  it('interval sessions appear at or after the interval threshold week (non-taper)', () => {
    const totalWeeks: number = plan.total_weeks
    const intervalStart = Math.ceil(totalWeeks * 0.81)

    const intervalSessions = plan.weeks
      .filter((w: any) => !w.is_taper_week)
      .flatMap((w: any) =>
        w.sessions
          .filter((s: any) => s.session_type === 'INTERVAL_RUN')
          .map((s: any) => ({ ...s, weekNumber: w.week_number }))
      )

    expect(intervalSessions.length).toBeGreaterThan(0)
    intervalSessions.forEach((s: any) => {
      expect(s.weekNumber).toBeGreaterThanOrEqual(intervalStart)
    })
  })

  it('recovery weeks contain no quality sessions', () => {
    const recoveryWeeks = plan.weeks.filter((w: any) => w.is_recovery_week)
    expect(recoveryWeeks.length).toBeGreaterThan(0)

    recoveryWeeks.forEach((w: any) => {
      const qualitySessions = w.sessions.filter((s: any) => QUALITY_TYPES.includes(s.session_type))
      expect(qualitySessions).toHaveLength(0)
    })
  })

  it('taper weeks contain TEMPO_RUN only — no INTERVAL_RUN', () => {
    const taperWeeks = plan.weeks.filter((w: any) => w.is_taper_week)
    expect(taperWeeks.length).toBeGreaterThan(0)

    taperWeeks.forEach((w: any) => {
      const intervalSessions = w.sessions.filter((s: any) => s.session_type === 'INTERVAL_RUN')
      expect(intervalSessions).toHaveLength(0)
    })
  })

  it('taper tempo run duration is ≤ 60% of peak tempo duration', () => {
    const nonTaperTempoSessions = plan.weeks
      .filter((w: any) => !w.is_taper_week)
      .flatMap((w: any) => w.sessions.filter((s: any) => s.session_type === 'TEMPO_RUN'))

    if (nonTaperTempoSessions.length === 0) return // no peak tempo to compare against

    const peakTempoDuration: number = Math.max(...nonTaperTempoSessions.map((s: any) => s.target_duration_minutes ?? 0))

    const taperTempoSessions = plan.weeks
      .filter((w: any) => w.is_taper_week)
      .flatMap((w: any) => w.sessions.filter((s: any) => s.session_type === 'TEMPO_RUN'))

    taperTempoSessions.forEach((s: any) => {
      expect(s.target_duration_minutes).toBeLessThanOrEqual(Math.ceil(peakTempoDuration * 0.6))
    })
  })
})

// ─── Quality session exclusion — 2-day REGULARLY_5K ───────────────────────

describe('Quality session exclusion — REGULARLY_5K with 2 days/week', () => {
  it('returns quality_sessions_excluded: true with no quality sessions in plan', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    const plan = await createPlanWithProfile(app, token, {
      experienceLevel: 'REGULARLY_5K',
      availableDaysPerWeek: 2,
    })

    expect(plan.quality_sessions_excluded).toBe(true)
    expect(plan.quality_exclusion_reason).toBeTruthy()
    expect(typeof plan.quality_exclusion_reason).toBe('string')

    const allQuality = plan.weeks.flatMap((w: any) =>
      w.sessions.filter((s: any) => QUALITY_TYPES.includes(s.session_type))
    )
    expect(allQuality).toHaveLength(0)
  })
})

// ─── Beginner plans — no quality sessions ─────────────────────────────────

describe('Beginner plans — no quality sessions', () => {
  it('NEVER plan contains zero quality sessions and quality_sessions_excluded: false', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    const plan = await createPlanWithProfile(app, token, { experienceLevel: 'NEVER' })

    const qualitySessions = plan.weeks.flatMap((w: any) =>
      w.sessions.filter((s: any) => QUALITY_TYPES.includes(s.session_type))
    )
    expect(qualitySessions).toHaveLength(0)
    expect(plan.quality_sessions_excluded).toBe(false)
    expect(plan.quality_exclusion_reason).toBeNull()
  })

  it('OCCASIONALLY plan contains zero quality sessions and quality_sessions_excluded: false', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    const plan = await createPlanWithProfile(app, token, { experienceLevel: 'OCCASIONALLY' })

    const qualitySessions = plan.weeks.flatMap((w: any) =>
      w.sessions.filter((s: any) => QUALITY_TYPES.includes(s.session_type))
    )
    expect(qualitySessions).toHaveLength(0)
    expect(plan.quality_sessions_excluded).toBe(false)
    expect(plan.quality_exclusion_reason).toBeNull()
  })
})

// ─── Auto-mark — quality session auto-completion ──────────────────────────

describe('Auto-mark — quality session eligible for auto-completion', () => {
  it('POST /runs on a fartlek session date returns auto_marked_session referencing that session', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'REGULARLY_5K', availableDaysPerWeek: 4 })

    // Backdate a fartlek session to a past date so we can log a run against it
    const pastDate = new Date('2026-01-15T00:00:00.000Z')
    const updated = await prisma.session.updateMany({
      where: { sessionType: 'FARTLEK', week: { plan: { userId: user.id } } },
      data: { sessionDate: pastDate },
    })
    expect(updated.count).toBeGreaterThan(0)

    const fartlekSession = await prisma.session.findFirst({
      where: { sessionType: 'FARTLEK', week: { plan: { userId: user.id } } },
    })

    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-01-15', distance_km: 7, duration_minutes: 40 })
      .expect(201)

    expect(res.body.auto_marked_session).not.toBeNull()
    expect(res.body.auto_marked_session.session_id).toBe(fartlekSession!.id)
    expect(res.body.auto_marked_session.title).toBe('Fartlek Run')
  })
})
