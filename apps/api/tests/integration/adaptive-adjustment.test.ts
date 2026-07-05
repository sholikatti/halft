import request from 'supertest'
import { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import authPlugin from '../../src/plugins/auth.js'
import errorHandlerPlugin from '../../src/plugins/error-handler.js'
import onboardingRoutes from '../../src/routes/onboarding/index.js'
import planRoutes from '../../src/routes/plans/index.js'
import runsRoutes from '../../src/routes/runs/index.js'
import { createTestJwt, resetDatabase, createTestUser, prisma } from './setup.js'
import { STARTING_VOLUME_KM } from '../../src/services/plan-generator/constants.js'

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
    .expect(202)

  return res.body
}

// Moves a session's sessionDate to N days from "now" (can be negative for past
// dates). Mirrors the backdating helper pattern used in runs.test.ts.
async function moveSessionToOffset(sessionId: string, offsetDays: number): Promise<string> {
  const today = new Date()
  const utcDateStr = today.toISOString().split('T')[0]
  const [y, m, d] = utcDateStr.split('-').map(Number)
  const target = new Date(Date.UTC(y, m - 1, d + offsetDays, 12, 0, 0, 0))
  await prisma.session.update({ where: { id: sessionId }, data: { sessionDate: target } })
  return target.toISOString().split('T')[0]
}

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

// ─── US1: Effort-divergence eases the next eligible week ──────────────────

describe('Effort divergence (US1)', () => {
  it('reduces the next eligible week by 10% (floored) after two consecutive HARD-effort easy/long runs, and reports triggered_adjustment', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    // NEVER-level, far-out race date so the plan is long enough to have
    // EASY_RUN/LONG_RUN sessions (weeks 5+, after the 4-week walk/run phase)
    // and multiple future non-recovery/non-taper weeks to adjust.
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const qualifyingSessions = await prisma.session.findMany({
      where: {
        week: { plan: { userId: user.id } },
        sessionType: { in: ['EASY_RUN', 'LONG_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      orderBy: { sessionDate: 'asc' },
      take: 2,
    })
    expect(qualifyingSessions.length).toBe(2)

    // Capture the "next eligible week" (earliest future, non-recovery, non-taper)
    // baseline volume BEFORE any adjustment, to assert the exact expected change.
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const nextEligibleWeekBefore = await prisma.trainingWeek.findFirst({
      where: {
        plan: { userId: user.id },
        startDate: { gt: today },
        isRecoveryWeek: false,
        isTaperWeek: false,
      },
      orderBy: { weekNumber: 'asc' },
    })
    expect(nextEligibleWeekBefore).not.toBeNull()
    const beforeVolume = Number(nextEligibleWeekBefore!.totalDistanceKm)
    const floorKm = STARTING_VOLUME_KM.NEVER[0]
    const expectedAfter = Math.max(floorKm, Math.round(beforeVolume * 0.9 * 100) / 100)

    const date1 = await moveSessionToOffset(qualifyingSessions[0].id, -2)
    const date2 = await moveSessionToOffset(qualifyingSessions[1].id, -1)

    // First HARD-effort run: only one qualifying signal, no adjustment yet.
    const res1 = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: date1, distance_km: 5, duration_minutes: 35, effort_label: 'HARD' })
      .expect(201)
    expect(res1.body.triggered_adjustment).toBeUndefined()

    // Second consecutive HARD-effort run: divergence threshold met.
    const res2 = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: date2, distance_km: 6, duration_minutes: 40, effort_label: 'HARD' })
      .expect(201)

    expect(res2.body.triggered_adjustment).toBeDefined()
    expect(res2.body.triggered_adjustment.trigger_type).toBe('EFFORT_DIVERGENCE')
    expect(typeof res2.body.triggered_adjustment.explanation).toBe('string')

    const updatedWeek = await prisma.trainingWeek.findUnique({ where: { id: nextEligibleWeekBefore!.id } })
    expect(Number(updatedWeek!.totalDistanceKm)).toBeCloseTo(expectedAfter, 1)

    const planRes = await request(app.server)
      .get('/api/v1/plans/current')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
    expect(planRes.body.latest_adjustment).not.toBeNull()
    expect(planRes.body.latest_adjustment.trigger_type).toBe('EFFORT_DIVERGENCE')
  })

  it('does not trigger when effort matches or is below the planned difficulty', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const qualifyingSessions = await prisma.session.findMany({
      where: {
        week: { plan: { userId: user.id } },
        sessionType: { in: ['EASY_RUN', 'LONG_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      orderBy: { sessionDate: 'asc' },
      take: 2,
    })

    const date1 = await moveSessionToOffset(qualifyingSessions[0].id, -2)
    const date2 = await moveSessionToOffset(qualifyingSessions[1].id, -1)

    await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: date1, distance_km: 5, duration_minutes: 35, effort_label: 'EASY' }).expect(201)

    const res2 = await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: date2, distance_km: 6, duration_minutes: 40, effort_label: 'MODERATE' }).expect(201)

    expect(res2.body.triggered_adjustment).toBeUndefined()
  })

  it('enforces a 14-day cooldown — a second divergence does not fire a second adjustment', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const qualifyingSessions = await prisma.session.findMany({
      where: {
        week: { plan: { userId: user.id } },
        sessionType: { in: ['EASY_RUN', 'LONG_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      orderBy: { sessionDate: 'asc' },
      take: 4,
    })
    expect(qualifyingSessions.length).toBe(4)

    const dates = await Promise.all([
      moveSessionToOffset(qualifyingSessions[0].id, -4),
      moveSessionToOffset(qualifyingSessions[1].id, -3),
      moveSessionToOffset(qualifyingSessions[2].id, -2),
      moveSessionToOffset(qualifyingSessions[3].id, -1),
    ])

    for (let i = 0; i < 2; i++) {
      await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
        .send({ date: dates[i], distance_km: 5, duration_minutes: 35, effort_label: 'HARD' }).expect(201)
    }

    // Two more HARD-effort runs shortly after — still within the 14-day cooldown.
    const res3 = await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: dates[2], distance_km: 5, duration_minutes: 35, effort_label: 'HARD' }).expect(201)
    const res4 = await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: dates[3], distance_km: 5, duration_minutes: 35, effort_label: 'HARD' }).expect(201)

    expect(res3.body.triggered_adjustment).toBeUndefined()
    expect(res4.body.triggered_adjustment).toBeUndefined()

    const historyRes = await request(app.server)
      .get('/api/v1/plans/current/adjustments')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
    const effortAdjustments = historyRes.body.adjustments.filter((a: any) => a.trigger_type === 'EFFORT_DIVERGENCE')
    expect(effortAdjustments.length).toBe(1)
  })
})

// ─── US2/US3: Skip reasons and the pain-signal trigger ─────────────────────

describe('Skip reasons and pain signal (US2, US3)', () => {
  it('allows skipping with no reason at all — never required', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const session = await prisma.session.findFirst({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
    })

    const res = await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED' })
      .expect(200)

    expect(res.body.skip_reason).toBeNull()
    expect(res.body.triggered_adjustment).toBeUndefined()
  })

  it('BUSY and NOT_MOTIVATED skips never trigger a plan change', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const sessions = await prisma.session.findMany({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
      take: 3,
    })

    const res1 = await request(app.server)
      .patch(`/api/v1/sessions/${sessions[0].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'BUSY' })
      .expect(200)
    expect(res1.body.skip_reason).toBe('BUSY')
    expect(res1.body.triggered_adjustment).toBeUndefined()

    const res2 = await request(app.server)
      .patch(`/api/v1/sessions/${sessions[1].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'NOT_MOTIVATED' })
      .expect(200)
    expect(res2.body.skip_reason).toBe('NOT_MOTIVATED')
    expect(res2.body.triggered_adjustment).toBeUndefined()

    const historyRes = await request(app.server)
      .get('/api/v1/plans/current/adjustments')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
    expect(historyRes.body.adjustments).toEqual([])
  })

  it('rejects a skip_reason submitted with a non-SKIPPED status', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const session = await prisma.session.findFirst({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
    })

    const res = await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETE_MANUAL', skip_reason: 'MINOR_PAIN' })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_SKIP_REASON')
  })

  it('converts the next quality session within 7 days to an easy run after two MINOR_PAIN skips within 14 days', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'REGULARLY_5K', availableDaysPerWeek: 4, raceDate: '2027-06-01' })

    const qualitySession = await prisma.session.findFirst({
      where: {
        week: { plan: { userId: user.id } },
        sessionType: { in: ['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      orderBy: { sessionDate: 'asc' },
    })
    expect(qualitySession).not.toBeNull()
    const originalTitle = qualitySession!.title
    const originalDuration = qualitySession!.targetDurationMinutes
    // Move it into the next-7-days conversion window — a fresh plan's earliest
    // quality session is naturally further out than that (research.md Decision 5).
    await moveSessionToOffset(qualitySession!.id, 3)

    // Two other, unrelated INCOMPLETE sessions to skip with MINOR_PAIN.
    const skippable = await prisma.session.findMany({
      where: {
        week: { plan: { userId: user.id } },
        completionStatus: 'INCOMPLETE',
        id: { not: qualitySession!.id },
      },
      take: 2,
    })
    expect(skippable.length).toBe(2)

    const res1 = await request(app.server)
      .patch(`/api/v1/sessions/${skippable[0].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' })
      .expect(200)
    expect(res1.body.triggered_adjustment).toBeUndefined()

    const res2 = await request(app.server)
      .patch(`/api/v1/sessions/${skippable[1].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' })
      .expect(200)

    expect(res2.body.triggered_adjustment).toBeDefined()
    expect(res2.body.triggered_adjustment.trigger_type).toBe('PAIN_SIGNAL')
    expect(res2.body.triggered_adjustment.explanation).toContain('professional')
    expect(res2.body.triggered_adjustment.explanation).toContain(originalTitle)

    const converted = await prisma.session.findUnique({ where: { id: qualitySession!.id } })
    expect(converted!.sessionType).toBe('EASY_RUN')
    expect(converted!.difficultyLabel).toBe('EASY')
    expect(converted!.title).toBe('Easy Run')
    expect(converted!.targetDistanceKm).toBeNull()
    expect(converted!.targetDurationMinutes).toBe(originalDuration)
    expect(converted!.descriptionStatus).toBe('PENDING')
  })

  it('still records a pain-signal adjustment when no quality session is available to convert', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    // NEVER-level plans never contain quality sessions (spec 003) — guarantees
    // the "no session to convert" branch (FR-009).
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const skippable = await prisma.session.findMany({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
      take: 2,
    })

    await request(app.server).patch(`/api/v1/sessions/${skippable[0].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' }).expect(200)

    const res2 = await request(app.server).patch(`/api/v1/sessions/${skippable[1].id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' }).expect(200)

    expect(res2.body.triggered_adjustment).toBeDefined()
    expect(res2.body.triggered_adjustment.trigger_type).toBe('PAIN_SIGNAL')
    expect(res2.body.triggered_adjustment.explanation).toContain('no hard session coming up')
  })

  it('enforces an independent 14-day cooldown on the pain-signal trigger', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const skippable = await prisma.session.findMany({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
      take: 4,
    })

    for (let i = 0; i < 2; i++) {
      await request(app.server).patch(`/api/v1/sessions/${skippable[i].id}/completion`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' }).expect(200)
    }

    for (let i = 2; i < 4; i++) {
      const res = await request(app.server).patch(`/api/v1/sessions/${skippable[i].id}/completion`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' }).expect(200)
      expect(res.body.triggered_adjustment).toBeUndefined()
    }
  })
})

// ─── US4: Adjustment history endpoint ──────────────────────────────────────

describe('GET /api/v1/plans/current/adjustments (US4)', () => {
  it('returns an empty array when no adjustments have fired', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    const res = await request(app.server)
      .get('/api/v1/plans/current/adjustments')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.adjustments).toEqual([])
  })

  it('lists adjustments most-recent-first with all required fields', async () => {
    const user = await createTestUser()
    const token = createTestJwt(app, user.id)
    await createPlanWithProfile(app, token, { experienceLevel: 'NEVER', raceDate: '2027-06-01' })

    // Fire a pain-signal adjustment first (no quality session to convert).
    const skippable = await prisma.session.findMany({
      where: { week: { plan: { userId: user.id } }, completionStatus: 'INCOMPLETE' },
      take: 2,
    })
    for (const s of skippable) {
      await request(app.server).patch(`/api/v1/sessions/${s.id}/completion`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'SKIPPED', skip_reason: 'MINOR_PAIN' }).expect(200)
    }

    // Then fire an effort-divergence adjustment (independent trigger/cooldown).
    const qualifyingSessions = await prisma.session.findMany({
      where: {
        week: { plan: { userId: user.id } },
        sessionType: { in: ['EASY_RUN', 'LONG_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      orderBy: { sessionDate: 'asc' },
      take: 2,
    })
    const date1 = await moveSessionToOffset(qualifyingSessions[0].id, -2)
    const date2 = await moveSessionToOffset(qualifyingSessions[1].id, -1)
    await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: date1, distance_km: 5, duration_minutes: 35, effort_label: 'HARD' }).expect(201)
    await request(app.server).post('/api/v1/runs').set('Authorization', `Bearer ${token}`)
      .send({ date: date2, distance_km: 5, duration_minutes: 35, effort_label: 'HARD' }).expect(201)

    const res = await request(app.server)
      .get('/api/v1/plans/current/adjustments')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.adjustments).toHaveLength(2)
    // Most-recent-first: the effort-divergence adjustment fired second.
    expect(res.body.adjustments[0].trigger_type).toBe('EFFORT_DIVERGENCE')
    expect(res.body.adjustments[1].trigger_type).toBe('PAIN_SIGNAL')
    for (const adj of res.body.adjustments) {
      expect(adj.adjustment_id).toBeDefined()
      expect(typeof adj.explanation).toBe('string')
      expect(adj.explanation.length).toBeGreaterThan(0)
      expect(adj.created_at).toBeDefined()
    }
  })
})
