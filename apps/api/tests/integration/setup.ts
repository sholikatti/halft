import 'dotenv/config'
import request from 'supertest'
import Fastify, { FastifyInstance } from 'fastify'
import authPlugin from '../../src/plugins/auth.js'
import errorHandlerPlugin from '../../src/plugins/error-handler.js'
import onboardingRoutes from '../../src/routes/onboarding/index.js'
import planRoutes from '../../src/routes/plans/index.js'
import prisma from '../../src/db/client.js'
import { Queue } from '../../src/services/queue/queue-config.js'
import { SESSION_DESCRIPTION_QUEUE, defaultQueueOptions } from '../../src/services/queue/queue-config.js'

export async function buildTestApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: false })
  await app.register(authPlugin)
  await app.register(errorHandlerPlugin)
  await app.register(onboardingRoutes, { prefix: '/api/v1' })
  await app.register(planRoutes, { prefix: '/api/v1' })
  await app.ready()
  return app
}

export function createTestJwt(app: FastifyInstance, userId: string, email = 'test@pacecoach.app'): string {
  return app.jwt.sign({ userId, email })
}

export async function resetDatabase() {
  const queue = new Queue(SESSION_DESCRIPTION_QUEUE, defaultQueueOptions)
  await queue.drain(true)
  await queue.close()
  await prisma.adaptiveAdjustment.deleteMany()
  await prisma.session.deleteMany()
  await prisma.loggedRun.deleteMany()
  await prisma.trainingWeek.deleteMany()
  await prisma.trainingPlan.deleteMany()
  await prisma.onboardingState.deleteMany()
  await prisma.userProfile.deleteMany()
  await prisma.user.deleteMany()
}

export async function createTestUser(email = 'test@pacecoach.app') {
  return prisma.user.create({
    data: {
      email,
      passwordHash: 'hashed-password-for-tests',
    },
  })
}

export { prisma }

export async function completeAllSteps(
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
