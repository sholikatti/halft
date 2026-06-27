import request from 'supertest'
import { FastifyInstance } from 'fastify'
import { buildTestApp, createTestJwt, resetDatabase, createTestUser } from './setup.js'

let app: FastifyInstance
let token: string
let userId: string

// Race date well beyond the 10-week minimum (2026-06-25 + 70 days = 2026-09-03)
const VALID_RACE_DATE = '2027-01-01'
const TOO_SOON_RACE_DATE = '2026-07-01' // fewer than 10 weeks away

beforeAll(async () => {
  app = await buildTestApp()
})

afterAll(async () => {
  await app.close()
})

beforeEach(async () => {
  await resetDatabase()
  const user = await createTestUser()
  userId = user.id
  token = createTestJwt(app, userId)
})

// ─── POST /onboarding/start ────────────────────────────────────────────────

describe('POST /api/v1/onboarding/start', () => {
  it('creates OnboardingState and returns step 1', async () => {
    const res = await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.current_step).toBe(1)
    expect(res.body.total_steps).toBe(5)
    expect(res.body.answers).toEqual({})
    expect(res.body.onboarding_id).toBeDefined()
  })

  it('is idempotent — second call returns same state', async () => {
    const first = await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    const second = await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(second.body.onboarding_id).toBe(first.body.onboarding_id)
  })

  it('returns 401 without a token', async () => {
    await request(app.server).post('/api/v1/onboarding/start').expect(401)
  })

  it('returns 409 if onboarding already complete', async () => {
    await completeFullOnboarding(app, token, VALID_RACE_DATE)

    const res = await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)
      .expect(409)

    expect(res.body.error.code).toBe('ONBOARDING_ALREADY_COMPLETE')
  })
})

// ─── PATCH /onboarding/progress ────────────────────────────────────────────

describe('PATCH /api/v1/onboarding/progress', () => {
  beforeEach(async () => {
    await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)
  })

  it('saves step 1 and advances current_step', async () => {
    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 1, answer: { experience_level: 'NEVER' } })
      .expect(200)

    expect(res.body.current_step).toBe(2)
    expect(res.body.answers).toMatchObject({ experience_level: 'NEVER' })
  })

  it('saves all 5 steps in sequence', async () => {
    const steps = [
      { step: 1, answer: { experience_level: 'OCCASIONALLY' } },
      { step: 2, answer: { available_days_per_week: 4 } },
      { step: 3, answer: { strength_trains: true } },
      { step: 4, answer: { strength_days_per_week: 2 } },
      { step: 5, answer: { goal_race_date: VALID_RACE_DATE } },
    ]

    for (const payload of steps) {
      await request(app.server)
        .patch('/api/v1/onboarding/progress')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(200)
    }
  })

  it('step 4 (strength frequency) is only valid when step 3 = true', async () => {
    // Save steps 1–3 with strength_trains = false
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 1, answer: { experience_level: 'NEVER' } })
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 2, answer: { available_days_per_week: 3 } })
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 3, answer: { strength_trains: false } })

    // Step 4 is out of order since currentStep advanced to 4 (skipping for non-trainer)
    // Submitting step 5 directly should be valid (currentStep = 4, step 5 is one ahead)
    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 5, answer: { goal_race_date: VALID_RACE_DATE } })
      .expect(200)

    expect(res.body.current_step).toBe(6)
  })

  it('rejects a race date fewer than 10 weeks away', async () => {
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 1, answer: { experience_level: 'NEVER' } })
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 2, answer: { available_days_per_week: 3 } })
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 3, answer: { strength_trains: false } })

    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 5, answer: { goal_race_date: TOO_SOON_RACE_DATE } })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_ANSWER')
  })

  it('rejects step submitted out of order', async () => {
    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 3, answer: { strength_trains: false } })
      .expect(400)

    expect(res.body.error.code).toBe('STEP_OUT_OF_ORDER')
  })

  it('rejects invalid experience_level value', async () => {
    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 1, answer: { experience_level: 'EXPERT' } })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_ANSWER')
  })

  it('rejects available_days_per_week below minimum (2)', async () => {
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 1, answer: { experience_level: 'NEVER' } })

    const res = await request(app.server)
      .patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 2, answer: { available_days_per_week: 1 } })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_ANSWER')
  })
})

// ─── POST /onboarding/complete ─────────────────────────────────────────────

describe('POST /api/v1/onboarding/complete', () => {
  it('creates plan skeleton with GENERATING status for NEVER-level user', async () => {
    await completeAllSteps(app, token, 'NEVER', false, null, VALID_RACE_DATE)

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(202)

    expect(res.body.status).toBe('GENERATING')
    expect(res.body.plan_id).toBeDefined()
    expect(res.body.total_weeks).toBeGreaterThanOrEqual(10)
    expect(res.body.weeks).toHaveLength(res.body.total_weeks)
  })

  it('plan sessions all start with description_status PENDING', async () => {
    await completeAllSteps(app, token, 'NEVER', false, null, VALID_RACE_DATE)

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(202)

    const allSessions = res.body.weeks.flatMap((w: { sessions: { description_status: string }[] }) => w.sessions)
    const nonRestSessions = allSessions.filter((s: { description_status: string }) => s.description_status !== undefined)
    expect(nonRestSessions.every((s: { description_status: string }) => s.description_status === 'PENDING')).toBe(true)
  })

  it('returns 400 if onboarding steps are incomplete', async () => {
    await request(app.server)
      .post('/api/v1/onboarding/start')
      .set('Authorization', `Bearer ${token}`)

    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(400)

    expect(res.body.error.code).toBe('ONBOARDING_INCOMPLETE')
  })

  it('returns 409 if a plan already exists', async () => {
    await completeFullOnboarding(app, token, VALID_RACE_DATE)

    const user2 = await createTestUser('user2@test.com')
    const token2 = createTestJwt(app, user2.id)
    await completeFullOnboarding(app, token2, VALID_RACE_DATE)

    // Try completing onboarding again for user1 (already has plan)
    const res = await request(app.server)
      .post('/api/v1/onboarding/complete')
      .set('Authorization', `Bearer ${token}`)
      .expect(409)

    expect(res.body.error.code).toBe('PLAN_ALREADY_EXISTS')
  })
})

// ─── Helpers ──────────────────────────────────────────────────────────────

async function completeAllSteps(
  app: FastifyInstance,
  token: string,
  experienceLevel: 'NEVER' | 'OCCASIONALLY' | 'REGULARLY_5K',
  strengthTrains: boolean,
  strengthDaysPerWeek: number | null,
  raceDate: string
) {
  await request(app.server).post('/api/v1/onboarding/start').set('Authorization', `Bearer ${token}`)

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 1, answer: { experience_level: experienceLevel } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 2, answer: { available_days_per_week: 4 } })

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 3, answer: { strength_trains: strengthTrains } })

  if (strengthTrains && strengthDaysPerWeek != null) {
    await request(app.server).patch('/api/v1/onboarding/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ step: 4, answer: { strength_days_per_week: strengthDaysPerWeek } })
  }

  await request(app.server).patch('/api/v1/onboarding/progress')
    .set('Authorization', `Bearer ${token}`)
    .send({ step: 5, answer: { goal_race_date: raceDate } })
}

export async function completeFullOnboarding(
  app: FastifyInstance,
  token: string,
  raceDate = '2027-01-01'
) {
  await completeAllSteps(app, token, 'NEVER', false, null, raceDate)
  return request(app.server)
    .post('/api/v1/onboarding/complete')
    .set('Authorization', `Bearer ${token}`)
    .expect(202)
}
