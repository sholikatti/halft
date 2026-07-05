import { FastifyInstance } from 'fastify'
import {
  startOnboarding,
  saveOnboardingStep,
  completeOnboarding,
  getOnboardingState,
} from '../../services/onboarding-service.js'
import { createPlan, hasActivePlan } from '../../services/plan-service.js'

export default async function onboardingRoutes(app: FastifyInstance) {
  app.post('/onboarding/start', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const state = await startOnboarding(userId)
    const answers = (state.answers ?? {}) as Record<string, unknown>

    if (state.completedAt) {
      return reply.status(409).send({ error: { code: 'ONBOARDING_ALREADY_COMPLETE', message: 'Onboarding already complete' } })
    }

    app.log.info({ userId, step: state.currentStep }, 'Onboarding started or resumed')

    return reply.send({
      onboarding_id: state.id,
      current_step: state.currentStep,
      total_steps: 5,
      answers,
    })
  })

  app.patch('/onboarding/progress', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    const body = request.body as { step: number; answer: Record<string, unknown> }

    const state = await saveOnboardingStep(userId, body.step, body.answer)
    const answers = (state.answers ?? {}) as Record<string, unknown>

    app.log.info({ userId, step: body.step, answer: body.answer }, 'Onboarding step saved')

    return reply.send({
      current_step: state.currentStep,
      total_steps: 5,
      answers,
    })
  })

  app.post('/onboarding/complete', { preHandler: app.authenticate }, async (request, reply) => {
    const { userId } = request.user
    if (await hasActivePlan(userId)) throw Object.assign(new Error('Active plan already exists'), { statusCode: 409, code: 'PLAN_ALREADY_EXISTS' })
    const answers = await completeOnboarding(userId)

    app.log.info({ userId }, 'Onboarding complete — generating plan')
    const plan = await createPlan(userId, answers)
    app.log.info({ userId, planId: plan.plan_id, totalWeeks: plan.total_weeks }, 'Plan skeleton created')

    return reply.status(202).send(plan)
  })
}
