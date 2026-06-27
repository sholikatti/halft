import request from 'supertest'
import { FastifyInstance } from 'fastify'
import { buildTestApp, createTestJwt, resetDatabase, createTestUser } from './setup.js'
import { completeFullOnboarding } from './onboarding.test.js'

let app: FastifyInstance
let token: string
let userId: string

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

// ─── GET /plans/current ────────────────────────────────────────────────────

describe('GET /api/v1/plans/current', () => {
  it('returns the active plan with all weeks and sessions', async () => {
    await completeFullOnboarding(app, token)

    const res = await request(app.server)
      .get('/api/v1/plans/current')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.plan_id).toBeDefined()
    expect(res.body.status).toMatch(/GENERATING|ACTIVE/)
    expect(res.body.total_weeks).toBeGreaterThanOrEqual(10)
    expect(res.body.weeks).toHaveLength(res.body.total_weeks)

    const firstWeek = res.body.weeks[0]
    expect(firstWeek.week_id).toBeDefined()
    expect(firstWeek.week_number).toBe(1)
    expect(firstWeek.sessions).toBeDefined()
    expect(Array.isArray(firstWeek.sessions)).toBe(true)
  })

  it('all non-REST sessions start as PENDING', async () => {
    await completeFullOnboarding(app, token)

    const res = await request(app.server)
      .get('/api/v1/plans/current')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    const allSessions = res.body.weeks.flatMap((w: { sessions: { session_type: string; description_status: string }[] }) => w.sessions)
    const nonRestSessions = allSessions.filter((s: { session_type: string }) => s.session_type !== 'REST')

    expect(nonRestSessions.every((s: { description_status: string }) => s.description_status === 'PENDING')).toBe(true)
  })

  it('returns 404 if user has no active plan', async () => {
    const res = await request(app.server)
      .get('/api/v1/plans/current')
      .set('Authorization', `Bearer ${token}`)
      .expect(404)

    expect(res.body.error.code).toBe('NO_ACTIVE_PLAN')
  })

  it('returns 401 without a token', async () => {
    await request(app.server).get('/api/v1/plans/current').expect(401)
  })
})

// ─── GET /plans/:plan_id/weeks/:week_id ────────────────────────────────────

describe('GET /api/v1/plans/:plan_id/weeks/:week_id', () => {
  let planId: string
  let weekId: string

  beforeEach(async () => {
    const res = await completeFullOnboarding(app, token)
    planId = res.body.plan_id
    weekId = res.body.weeks[0].week_id
  })

  it('returns week detail with sessions', async () => {
    const res = await request(app.server)
      .get(`/api/v1/plans/${planId}/weeks/${weekId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.week_id).toBe(weekId)
    expect(res.body.week_number).toBe(1)
    expect(res.body.sessions).toBeDefined()
    expect(res.body.total_distance_km).toBeGreaterThan(0)
  })

  it('returns 403 when week belongs to a different user', async () => {
    const user2 = await createTestUser('other@test.com')
    const token2 = createTestJwt(app, user2.id)

    const res = await request(app.server)
      .get(`/api/v1/plans/${planId}/weeks/${weekId}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(403)

    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('returns 404 for a non-existent week_id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000'
    const res = await request(app.server)
      .get(`/api/v1/plans/${planId}/weeks/${fakeId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404)

    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})

// ─── GET /sessions/:session_id ─────────────────────────────────────────────

describe('GET /api/v1/sessions/:session_id', () => {
  let sessionId: string
  let planId: string

  beforeEach(async () => {
    const res = await completeFullOnboarding(app, token)
    planId = res.body.plan_id
    sessionId = res.body.weeks[0].sessions[0].session_id
  })

  it('returns full session detail', async () => {
    const res = await request(app.server)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.session_id).toBe(sessionId)
    expect(res.body.session_type).toBeDefined()
    expect(res.body.title).toBeDefined()
    expect(res.body.description_status).toBeDefined()
  })

  it('returns 403 when session belongs to a different user', async () => {
    const user2 = await createTestUser('other2@test.com')
    const token2 = createTestJwt(app, user2.id)

    const res = await request(app.server)
      .get(`/api/v1/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(403)

    expect(res.body.error.code).toBe('FORBIDDEN')
  })

  it('returns 404 for a non-existent session_id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000'
    const res = await request(app.server)
      .get(`/api/v1/sessions/${fakeId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404)

    expect(res.body.error.code).toBe('NOT_FOUND')
  })
})
