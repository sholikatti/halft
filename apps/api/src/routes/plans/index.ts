import { FastifyInstance } from 'fastify'
import { getCurrentPlan, getWeek, getSession, updateSessionCompletion, updateRaceDate, getAdjustmentHistory } from '../../services/plan-service.js'

export default async function planRoutes(app: FastifyInstance) {
  app.get('/plans/current', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const plan = await getCurrentPlan(userId)
    app.log.info({ userId, planId: plan.plan_id, status: plan.status }, 'Plan retrieved')
    return reply.send(plan)
  })

  app.get('/plans/:plan_id/weeks/:week_id', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const { plan_id, week_id } = request.params as { plan_id: string; week_id: string }
    const week = await getWeek(userId, plan_id, week_id)
    app.log.info({ userId, planId: plan_id, weekId: week_id }, 'Week retrieved')
    return reply.send(week)
  })

  app.get('/sessions/:session_id', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const { session_id } = request.params as { session_id: string }
    const session = await getSession(userId, session_id)
    app.log.info({ userId, sessionId: session_id }, 'Session retrieved')
    return reply.send(session)
  })

  app.patch('/plans/current/race-date', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const { race_date } = request.body as { race_date: string }
    const plan = await updateRaceDate(userId, race_date)
    app.log.info({ userId, newRaceDate: race_date }, 'Race date updated, plan regenerated')
    return reply.send(plan)
  })

  app.patch('/sessions/:session_id/completion', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const { session_id } = request.params as { session_id: string }
    const { status, skip_reason } = request.body as { status: string; skip_reason?: string }
    const result = await updateSessionCompletion(userId, session_id, status, skip_reason ?? null)
    app.log.info({
      event: 'session_completed',
      userId,
      sessionId: session_id,
      sessionType: result.session_type,
      completionStatus: status,
    }, 'Session completion updated')
    return reply.send(result)
  })

  app.get('/plans/current/adjustments', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const plan = await getCurrentPlan(userId)
    const history = await getAdjustmentHistory(userId, plan.plan_id)
    app.log.info({ userId, planId: plan.plan_id }, 'Adjustment history retrieved')
    return reply.send(history)
  })
}
