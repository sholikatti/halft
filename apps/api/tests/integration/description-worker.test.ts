import { FastifyInstance } from 'fastify'
import { buildTestApp, createTestJwt, resetDatabase, createTestUser, prisma } from './setup.js'
import { startDescriptionWorker } from '../../src/services/queue/description-worker.js'
import request from 'supertest'
import { completeFullOnboarding } from './onboarding.test.js'

jest.mock('../../src/services/llm/llm-service.js', () => ({
  generateSessionDescription: jest.fn().mockResolvedValue({
    description: 'Test session description from mock LLM.',
    coachingTip: 'Keep a comfortable pace.',
  }),
}))

let app: FastifyInstance
let token: string

beforeAll(async () => {
  app = await buildTestApp()
})

afterAll(async () => {
  await app.close()
})

beforeEach(async () => {
  await resetDatabase()
  const user = await createTestUser()
  token = createTestJwt(app, user.id)
})

describe('BullMQ description worker — US1', () => {
  it('processes PENDING sessions and updates them to READY with non-null descriptions', async () => {
    const planRes = await completeFullOnboarding(app, token)
    const planId = planRes.body.plan_id

    // Verify all non-REST sessions start as PENDING
    const sessionsBefore = await prisma.session.findMany({
      where: { week: { planId } },
    })
    const nonRestBefore = sessionsBefore.filter((s) => s.sessionType !== 'REST')
    expect(nonRestBefore.every((s) => s.descriptionStatus === 'PENDING')).toBe(true)

    // Start the worker with a no-op logger
    const noopLogger = {
      info: jest.fn(),
      error: jest.fn(),
    }
    const worker = startDescriptionWorker(noopLogger)

    // Wait for all jobs to drain (up to 15 seconds)
    await waitForSessions(planId, nonRestBefore.length, 15_000)

    await worker.close()

    // Verify sessions are now READY
    const sessionsAfter = await prisma.session.findMany({
      where: { week: { planId } },
    })
    const nonRestAfter = sessionsAfter.filter((s) => s.sessionType !== 'REST')

    expect(nonRestAfter.every((s) => s.descriptionStatus === 'READY')).toBe(true)
    expect(nonRestAfter.every((s) => s.description !== null)).toBe(true)
  }, 20_000)
})

async function waitForSessions(planId: string, expectedCount: number, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const sessions = await prisma.session.findMany({
      where: { week: { planId }, sessionType: { not: 'REST' } },
    })
    const readyCount = sessions.filter((s) => s.descriptionStatus === 'READY').length
    if (readyCount >= expectedCount) return
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Timeout waiting for ${expectedCount} sessions to become READY`)
}
