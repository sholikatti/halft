import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import authPlugin from './plugins/auth.js'
import errorHandlerPlugin from './plugins/error-handler.js'
import authRoutes from './routes/auth/index.js'
import onboardingRoutes from './routes/onboarding/index.js'
import planRoutes from './routes/plans/index.js'
import runsRoutes from './routes/runs/index.js'
import { startDescriptionWorker } from './services/queue/description-worker.js'

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? 'info',
    transport: process.env.NODE_ENV !== 'production'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  },
})

export async function buildApp() {
  await app.register(cors, { origin: true, methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'] })
  await app.register(authPlugin)
  await app.register(errorHandlerPlugin)
  await app.register(authRoutes, { prefix: '/api/v1' })
  await app.register(onboardingRoutes, { prefix: '/api/v1' })
  await app.register(planRoutes, { prefix: '/api/v1' })
  await app.register(runsRoutes, { prefix: '/api/v1' })
  app.get('/health', async () => ({ status: 'ok' }))
  return app
}

async function start() {
  const server = await buildApp()
  startDescriptionWorker(server.log)
  try {
    await server.listen({ port: parseInt(process.env.PORT ?? '3000'), host: '0.0.0.0' })
  } catch (err) {
    server.log.error(err)
    process.exit(1)
  }
}

export default start

start()
