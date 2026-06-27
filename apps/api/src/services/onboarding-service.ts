import prisma from '../db/client.js'
import { z } from 'zod'

const MIN_WEEKS_MS = 10 * 7 * 24 * 60 * 60 * 1000

export const stepSchemas = {
  1: z.object({ experience_level: z.enum(['NEVER', 'OCCASIONALLY', 'REGULARLY_5K']) }),
  2: z.object({ available_days_per_week: z.number().int().min(2).max(7) }),
  3: z.object({ strength_trains: z.boolean() }),
  4: z.object({ strength_days_per_week: z.number().int().min(1).max(7) }),
  5: z.object({
    goal_race_date: z.string().refine((d) => {
      const date = new Date(d)
      return date.getTime() - Date.now() >= MIN_WEEKS_MS
    }, 'Race date must be at least 10 weeks from today'),
  }),
} as const

export type StepNumber = keyof typeof stepSchemas

export async function startOnboarding(userId: string) {
  return prisma.onboardingState.upsert({
    where: { userId },
    update: {},
    create: { userId, currentStep: 1, answers: {} },
  })
}

export async function saveOnboardingStep(
  userId: string,
  step: number,
  answer: Record<string, unknown>
) {
  const state = await prisma.onboardingState.findUnique({ where: { userId } })
  if (!state) throw Object.assign(new Error('Onboarding not found'), { statusCode: 404, code: 'ONBOARDING_NOT_FOUND' })
  if (state.completedAt) throw Object.assign(new Error('Onboarding already complete'), { statusCode: 409, code: 'ONBOARDING_ALREADY_COMPLETE' })
  if (step > state.currentStep) throw Object.assign(new Error('Step submitted out of order'), { statusCode: 400, code: 'STEP_OUT_OF_ORDER' })

  const schema = stepSchemas[step as StepNumber]
  if (!schema) throw Object.assign(new Error('Invalid step'), { statusCode: 400, code: 'INVALID_STEP' })

  const result = schema.safeParse(answer)
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? 'Invalid answer'
    throw Object.assign(new Error(message), { statusCode: 400, code: 'INVALID_ANSWER' })
  }

  const existingAnswers = (state.answers ?? {}) as Record<string, unknown>
  let nextStep = Math.max(state.currentStep, step + 1)
  // Step 4 (strength days) is conditional — skip it when user doesn't strength train
  if (step === 3 && !(result.data as { strength_trains: boolean }).strength_trains) {
    nextStep = Math.max(nextStep, 5)
  }

  return prisma.onboardingState.update({
    where: { userId },
    data: {
      currentStep: nextStep,
      answers: { ...existingAnswers, ...result.data },
    },
  })
}

export async function getOnboardingState(userId: string) {
  return prisma.onboardingState.findUnique({ where: { userId } })
}

export async function completeOnboarding(userId: string) {
  const state = await prisma.onboardingState.findUnique({ where: { userId } })
  if (!state) throw Object.assign(new Error('Onboarding not found'), { statusCode: 404, code: 'ONBOARDING_NOT_FOUND' })
  if (state.completedAt) throw Object.assign(new Error('Onboarding already complete'), { statusCode: 409, code: 'ONBOARDING_ALREADY_COMPLETE' })

  const answers = state.answers as Record<string, unknown>
  const required = ['experience_level', 'available_days_per_week', 'strength_trains', 'goal_race_date']
  const missing = required.filter((k) => answers[k] === undefined)
  if (missing.length > 0) {
    throw Object.assign(new Error(`Missing answers: ${missing.join(', ')}`), { statusCode: 400, code: 'ONBOARDING_INCOMPLETE' })
  }

  await prisma.onboardingState.update({
    where: { userId },
    data: { completedAt: new Date() },
  })

  return answers
}
