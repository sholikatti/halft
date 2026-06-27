import request from 'supertest'
import { FastifyInstance } from 'fastify'
import Fastify from 'fastify'
import authPlugin from '../../src/plugins/auth.js'
import errorHandlerPlugin from '../../src/plugins/error-handler.js'
import onboardingRoutes from '../../src/routes/onboarding/index.js'
import planRoutes from '../../src/routes/plans/index.js'
import runsRoutes from '../../src/routes/runs/index.js'
import { createTestJwt, resetDatabase, createTestUser, prisma } from './setup.js'
import { completeFullOnboarding } from './onboarding.test.js'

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
  await prisma.loggedRun.deleteMany()
  await resetDatabase()
  const user = await createTestUser()
  userId = user.id
  token = createTestJwt(app, userId)
})

// ─── POST /runs ────────────────────────────────────────────────────────────

describe('POST /api/v1/runs', () => {
  it('logs a run and returns formatted response with pace', async () => {
    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 8.5, duration_minutes: 55 })
      .expect(201)

    expect(res.body.run_id).toBeDefined()
    expect(res.body.date).toBe('2026-06-20')
    expect(res.body.distance_km).toBe(8.5)
    expect(res.body.distance_miles).toBeCloseTo(5.28, 1)
    expect(res.body.duration_minutes).toBe(55)
    expect(res.body.pace_per_km).toBeDefined()
    expect(res.body.pace_per_mile).toBeDefined()
    expect(res.body.auto_marked_session).toBeNull()
  })

  it('stores optional effort_label and notes', async () => {
    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 5, duration_minutes: 30, effort_label: 'EASY', notes: 'Great run!' })
      .expect(201)

    expect(res.body.effort_label).toBe('EASY')
    expect(res.body.notes).toBe('Great run!')
  })

  it('rejects a future date', async () => {
    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2099-01-01', distance_km: 5, duration_minutes: 30 })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_RUN_DATE')
  })

  it('rejects distance out of range', async () => {
    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 250, duration_minutes: 30 })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_DISTANCE')
  })

  it('rejects duration out of range', async () => {
    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 5, duration_minutes: 2000 })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_DURATION')
  })
})

// ─── GET /runs ────────────────────────────────────────────────────────────

describe('GET /api/v1/runs', () => {
  it('returns empty list when no runs logged', async () => {
    const res = await request(app.server)
      .get('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.runs).toEqual([])
  })

  it('returns runs in reverse-chronological order', async () => {
    await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-18', distance_km: 5, duration_minutes: 30 })
      .expect(201)

    await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 8, duration_minutes: 50 })
      .expect(201)

    const res = await request(app.server)
      .get('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.runs).toHaveLength(2)
    expect(res.body.runs[0].date).toBe('2026-06-20')
    expect(res.body.runs[1].date).toBe('2026-06-18')
  })

  it('includes linked_session_id field', async () => {
    const res1 = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 5, duration_minutes: 30 })
      .expect(201)

    const res = await request(app.server)
      .get('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(res.body.runs[0]).toHaveProperty('linked_session_id')
  })
})

// ─── DELETE /runs/:run_id ─────────────────────────────────────────────────

describe('DELETE /api/v1/runs/:run_id', () => {
  it('deletes a run and it no longer appears in list', async () => {
    const postRes = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 5, duration_minutes: 30 })
      .expect(201)

    const runId = postRes.body.run_id

    const delRes = await request(app.server)
      .delete(`/api/v1/runs/${runId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(delRes.body.deleted).toBe(true)
    expect(delRes.body.reverted_session_id).toBeNull()

    const listRes = await request(app.server)
      .get('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(listRes.body.runs).toHaveLength(0)
  })

  it('returns 404 for unknown run', async () => {
    const res = await request(app.server)
      .delete('/api/v1/runs/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`)
      .expect(404)

    expect(res.body.error.code).toBe('RUN_NOT_FOUND')
  })

  it('prevents deleting another user\'s run', async () => {
    const user2 = await createTestUser('other@pacecoach.app')
    const token2 = createTestJwt(app, user2.id)

    const postRes = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-06-20', distance_km: 5, duration_minutes: 30 })
      .expect(201)

    await request(app.server)
      .delete(`/api/v1/runs/${postRes.body.run_id}`)
      .set('Authorization', `Bearer ${token2}`)
      .expect(404)
  })
})

// ─── US2: Auto-mark session on POST /runs ────────────────────────────────

async function backdateSessionToYesterday(sessionId: string): Promise<string> {
  // Use UTC dates to avoid local-timezone drift
  const today = new Date()
  const utcDateStr = today.toISOString().split('T')[0]
  const [y, m, d] = utcDateStr.split('-').map(Number)
  const yesterdayDate = new Date(Date.UTC(y, m - 1, d - 1, 12, 0, 0, 0))
  await prisma.session.update({ where: { id: sessionId }, data: { sessionDate: yesterdayDate } })
  return yesterdayDate.toISOString().split('T')[0]
}

describe('POST /api/v1/runs — auto-mark', () => {
  it('auto-marks a matching running session as COMPLETE_AUTO', async () => {
    await completeFullOnboarding(app, token)

    // Find a running session and backdate it so the run date is valid (not in future)
    const session = await prisma.session.findFirst({
      where: {
        week: { plan: { userId, status: { in: ['GENERATING', 'ACTIVE'] } } },
        sessionType: { in: ['WALK_RUN', 'EASY_RUN', 'LONG_RUN'] },
        completionStatus: 'INCOMPLETE',
      },
      include: { week: true },
    })
    expect(session).not.toBeNull()
    const sessionDate = await backdateSessionToYesterday(session!.id)

    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: sessionDate, distance_km: 5, duration_minutes: 30 })
      .expect(201)

    expect(res.body.auto_marked_session).not.toBeNull()
    expect(res.body.auto_marked_session.session_id).toBe(session!.id)

    const updated = await prisma.session.findUnique({ where: { id: session!.id } })
    expect(updated!.completionStatus).toBe('COMPLETE_AUTO')
    expect(updated!.loggedRunId).toBe(res.body.run_id)
  })

  it('does not auto-mark a REST session on the same date', async () => {
    await completeFullOnboarding(app, token)

    const restSession = await prisma.session.findFirst({
      where: {
        week: { plan: { userId } },
        sessionType: 'REST',
      },
    })
    expect(restSession).not.toBeNull()
    const sessionDate = await backdateSessionToYesterday(restSession!.id)

    const res = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: sessionDate, distance_km: 5, duration_minutes: 30 })
      .expect(201)

    expect(res.body.auto_marked_session).toBeNull()
  })
})

// ─── US2: DELETE /runs reverts auto-mark ─────────────────────────────────

describe('DELETE /api/v1/runs/:run_id — revert auto-mark', () => {
  it('reverts session to INCOMPLETE when run is deleted', async () => {
    await completeFullOnboarding(app, token)

    const session = await prisma.session.findFirst({
      where: {
        week: { plan: { userId } },
        sessionType: { in: ['WALK_RUN', 'EASY_RUN', 'LONG_RUN'] },
      },
    })
    const sessionDate = await backdateSessionToYesterday(session!.id)

    const postRes = await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: sessionDate, distance_km: 5, duration_minutes: 30 })
      .expect(201)

    const runId = postRes.body.run_id

    const delRes = await request(app.server)
      .delete(`/api/v1/runs/${runId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200)

    expect(delRes.body.reverted_session_id).toBe(session!.id)

    const reverted = await prisma.session.findUnique({ where: { id: session!.id } })
    expect(reverted!.completionStatus).toBe('INCOMPLETE')
    expect(reverted!.loggedRunId).toBeNull()
  })
})

// ─── US2: PATCH /sessions/:id/completion ─────────────────────────────────

describe('PATCH /api/v1/sessions/:session_id/completion', () => {
  it('manually marks a session as COMPLETE_MANUAL', async () => {
    await completeFullOnboarding(app, token)

    const session = await prisma.session.findFirst({
      where: { week: { plan: { userId } }, completionStatus: 'INCOMPLETE' },
    })
    expect(session).not.toBeNull()

    const res = await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETE_MANUAL' })
      .expect(200)

    expect(res.body.session_id).toBe(session!.id)
    expect(res.body.completion_status).toBe('COMPLETE_MANUAL')
  })

  it('marks a session as SKIPPED', async () => {
    await completeFullOnboarding(app, token)

    const session = await prisma.session.findFirst({
      where: { week: { plan: { userId } }, completionStatus: 'INCOMPLETE' },
    })

    await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'SKIPPED' })
      .expect(200)

    const updated = await prisma.session.findUnique({ where: { id: session!.id } })
    expect(updated!.completionStatus).toBe('SKIPPED')
  })

  it('returns 409 when trying to manually change a COMPLETE_AUTO session', async () => {
    await completeFullOnboarding(app, token)

    const session = await prisma.session.findFirst({
      where: {
        week: { plan: { userId } },
        sessionType: { in: ['WALK_RUN', 'EASY_RUN', 'LONG_RUN'] },
      },
    })
    const sessionDate = await backdateSessionToYesterday(session!.id)

    await request(app.server)
      .post('/api/v1/runs')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: sessionDate, distance_km: 5, duration_minutes: 30 })
      .expect(201)

    const res = await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETE_MANUAL' })
      .expect(409)

    expect(res.body.error.code).toBe('SESSION_AUTO_COMPLETED')
  })

  it('returns 400 for invalid status', async () => {
    await completeFullOnboarding(app, token)

    const session = await prisma.session.findFirst({
      where: { week: { plan: { userId } } },
    })

    const res = await request(app.server)
      .patch(`/api/v1/sessions/${session!.id}/completion`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETED' })
      .expect(400)

    expect(res.body.error.code).toBe('INVALID_STATUS')
  })

  it('returns 404 for unknown session', async () => {
    const res = await request(app.server)
      .patch('/api/v1/sessions/00000000-0000-0000-0000-000000000000/completion')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETE_MANUAL' })
      .expect(404)

    expect(res.body.error.code).toBe('SESSION_NOT_FOUND')
  })
})
