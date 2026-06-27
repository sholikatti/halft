import 'dotenv/config'
import Fastify, { FastifyInstance } from 'fastify'
import authPlugin from '../../src/plugins/auth.js'
import errorHandlerPlugin from '../../src/plugins/error-handler.js'
import onboardingRoutes from '../../src/routes/onboarding/index.js'
import planRoutes from '../../src/routes/plans/index.js'
import prisma from '../../src/db/client.js'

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
