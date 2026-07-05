import { FastifyInstance } from 'fastify'
import { buildTestApp, createTestJwt, resetDatabase, createTestUser, prisma, completeFullOnboarding } from './setup.js'
import { startDescriptionWorker } from '../../src/services/queue/description-worker.js'
import { Queue } from 'bullmq'
import { SESSION_DESCRIPTION_QUEUE, defaultQueueOptions } from '../../src/services/queue/queue-config.js'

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

    const noopLogger = { info: jest.fn(), error: jest.fn() }
    const worker = startDescriptionWorker(noopLogger)
    const monitorQueue = new Queue(SESSION_DESCRIPTION_QUEUE, defaultQueueOptions)

    // Wait for queue to fully drain (including retry delays) then close
    try {
      await waitForQueueEmpty(monitorQueue, 60_000)
    } finally {
      await monitorQueue.close()
      await worker.close()
    }

    // Verify sessions are now READY
    const sessionsAfter = await prisma.session.findMany({
      where: { week: { planId } },
    })
    const nonRestAfter = sessionsAfter.filter((s) => s.sessionType !== 'REST')

    expect(nonRestAfter.every((s) => s.descriptionStatus === 'READY')).toBe(true)
    expect(nonRestAfter.every((s) => s.description !== null)).toBe(true)
  }, 90_000)
})

async function waitForQueueEmpty(queue: Queue, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'prioritized')
    if (counts.waiting === 0 && counts.active === 0 && counts.delayed === 0 && counts.prioritized === 0) return
    await new Promise((r) => setTimeout(r, 500))
  }
  const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed', 'prioritized')
  throw new Error(`Queue did not empty within ${timeoutMs}ms. Counts: ${JSON.stringify(counts)}`)
}
