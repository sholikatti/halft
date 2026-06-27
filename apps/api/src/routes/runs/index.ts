import type { FastifyInstance } from 'fastify'
import { logRun, listRuns, deleteRun } from '../../services/run-service.js'

export default async function runsRoutes(app: FastifyInstance) {
  app.post('/runs', { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user as { userId: string }
    const body = req.body as {
      date: string
      distance_km: number
      duration_minutes: number
      effort_label?: string
      notes?: string
    }

    if (!body.date || typeof body.distance_km !== 'number' || typeof body.duration_minutes !== 'number') {
      return reply.status(400).send({ error: { code: 'INVALID_INPUT', message: 'date, distance_km, and duration_minutes are required' } })
    }

    const result = await logRun(userId, body)
    req.log.info({ userId, runId: result.run_id, autoMarked: !!result.auto_marked_session }, 'run logged')
    return reply.status(201).send(result)
  })

  app.get('/runs', { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user as { userId: string }
    const result = await listRuns(userId)
    return reply.send(result)
  })

  app.delete('/runs/:run_id', { onRequest: [app.authenticate] }, async (req, reply) => {
    const { userId } = req.user as { userId: string }
    const { run_id } = req.params as { run_id: string }
    const result = await deleteRun(userId, run_id)
    req.log.info({ userId, runId: run_id, revertedSessionId: result.reverted_session_id }, 'run deleted')
    return reply.send(result)
  })
}
