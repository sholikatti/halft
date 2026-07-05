import prisma from '../db/client.js'
import { Queue } from 'bullmq'
import { SESSION_DESCRIPTION_QUEUE, defaultQueueOptions } from './queue/queue-config.js'
import { generatePlanSkeleton, type UserProfileInput } from './plan-generator/algorithm.js'
import type { DescriptionJobData } from './queue/description-worker.js'
import { checkPainSignal } from './adaptive/adaptive-adjustment-service.js'

const descriptionQueue = new Queue<DescriptionJobData>(SESSION_DESCRIPTION_QUEUE, defaultQueueOptions)

export async function hasActivePlan(userId: string): Promise<boolean> {
  const plan = await prisma.trainingPlan.findFirst({ where: { userId, status: { in: ['GENERATING', 'ACTIVE'] } } })
  return plan !== null
}

export async function createPlan(userId: string, answers: Record<string, unknown>) {
  const existing = await prisma.trainingPlan.findFirst({
    where: { userId, status: { in: ['GENERATING', 'ACTIVE'] } },
  })
  if (existing) throw Object.assign(new Error('Active plan already exists'), { statusCode: 409, code: 'PLAN_ALREADY_EXISTS' })

  const profile: UserProfileInput = {
    experienceLevel: answers.experience_level as 'NEVER' | 'OCCASIONALLY' | 'REGULARLY_5K',
    availableDaysPerWeek: answers.available_days_per_week as number,
    strengthTrains: answers.strength_trains as boolean,
    strengthDaysPerWeek: answers.strength_days_per_week as number | null ?? null,
  }

  await prisma.userProfile.upsert({
    where: { userId },
    update: {
      experienceLevel: profile.experienceLevel,
      availableDaysPerWeek: profile.availableDaysPerWeek,
      goalRaceDate: new Date(answers.goal_race_date as string),
      strengthTrains: profile.strengthTrains,
      strengthDaysPerWeek: profile.strengthDaysPerWeek,
    },
    create: {
      userId,
      experienceLevel: profile.experienceLevel,
      availableDaysPerWeek: profile.availableDaysPerWeek,
      goalRaceDate: new Date(answers.goal_race_date as string),
      strengthTrains: profile.strengthTrains,
      strengthDaysPerWeek: profile.strengthDaysPerWeek,
    },
  })

  const raceDate = new Date(answers.goal_race_date as string)
  const skeleton = generatePlanSkeleton(profile, raceDate)

  const plan = await prisma.trainingPlan.create({
    data: {
      userId,
      status: 'GENERATING',
      startDate: skeleton.startDate,
      raceDate: skeleton.raceDate,
      totalWeeks: skeleton.totalWeeks,
      experienceLevel: skeleton.experienceLevel,
      weeks: {
        create: skeleton.weeks.map((week) => ({
          weekNumber: week.weekNumber,
          startDate: week.startDate,
          endDate: week.endDate,
          totalDistanceKm: week.totalDistanceKm,
          isRecoveryWeek: week.isRecoveryWeek,
          isTaperWeek: week.isTaperWeek,
          sessions: {
            create: week.sessions.map((session) => ({
              dayOfWeek: session.dayOfWeek,
              sessionDate: session.sessionDate,
              sessionType: session.sessionType,
              title: session.title,
              targetDurationMinutes: session.targetDurationMinutes,
              targetDistanceKm: session.targetDistanceKm,
              exercises: session.exercises ? (session.exercises as unknown as import('@prisma/client').Prisma.InputJsonValue) : undefined,
              difficultyLabel: session.difficultyLabel ?? undefined,
              descriptionStatus: 'PENDING',
            })),
          },
        })),
      },
    },
    include: { weeks: { include: { sessions: true }, orderBy: { weekNumber: 'asc' } } },
  })

  // Enqueue LLM description jobs for non-REST sessions
  const jobs: DescriptionJobData[] = []
  for (const week of plan.weeks) {
    for (const session of week.sessions) {
      if (session.sessionType !== 'REST') {
        jobs.push({
          sessionId: session.id,
          sessionType: session.sessionType,
          title: session.title,
          targetDurationMinutes: session.targetDurationMinutes,
          targetDistanceKm: session.targetDistanceKm ? Number(session.targetDistanceKm) : null,
          weekNumber: week.weekNumber,
          totalWeeks: plan.totalWeeks,
          experienceLevel: plan.experienceLevel,
          strengthTrains: profile.strengthTrains,
          strengthDaysPerWeek: profile.strengthDaysPerWeek,
        })
      }
    }
  }

  if (jobs.length > 0) {
    await descriptionQueue.addBulk(jobs.map((j, i) => ({ name: `session-${j.sessionId}`, data: j, opts: { priority: i } })))
  }

  // FR-014: log quality session assignments
  const QUALITY_TYPES = new Set(['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'])
  for (const week of plan.weeks) {
    for (const session of week.sessions) {
      if (QUALITY_TYPES.has(session.sessionType)) {
        console.log(JSON.stringify({
          event: 'quality_session_assigned',
          sessionType: session.sessionType,
          weekNumber: week.weekNumber,
          experienceLevel: plan.experienceLevel,
          planId: plan.id,
        }))
      }
    }
  }

  return await formatPlanResponse(plan, profile.availableDaysPerWeek)
}

export async function getCurrentPlan(userId: string) {
  const plan = await prisma.trainingPlan.findFirst({
    where: { userId, status: { in: ['GENERATING', 'ACTIVE'] } },
    include: {
      weeks: { include: { sessions: { orderBy: { dayOfWeek: 'asc' } } }, orderBy: { weekNumber: 'asc' } },
      user: { include: { profile: true } },
    },
  })
  if (!plan) throw Object.assign(new Error('No active plan'), { statusCode: 404, code: 'NO_ACTIVE_PLAN' })

  // Auto-promote to ACTIVE if all non-REST sessions have descriptions
  if (plan.status === 'GENERATING') {
    const pendingCount = plan.weeks
      .flatMap((w) => w.sessions)
      .filter((s) => s.sessionType !== 'REST' && s.descriptionStatus === 'PENDING').length

    if (pendingCount === 0) {
      await prisma.trainingPlan.update({ where: { id: plan.id }, data: { status: 'ACTIVE' } })
      plan.status = 'ACTIVE'
    }
  }

  return await formatPlanResponse(plan, (plan as any).user?.profile?.availableDaysPerWeek)
}

export async function getWeek(userId: string, planId: string, weekId: string) {
  const week = await prisma.trainingWeek.findUnique({
    where: { id: weekId },
    include: { plan: true, sessions: { orderBy: { dayOfWeek: 'asc' } } },
  })
  if (!week) throw Object.assign(new Error('Week not found'), { statusCode: 404, code: 'NOT_FOUND' })
  if (week.plan.userId !== userId) throw Object.assign(new Error('Forbidden'), { statusCode: 403, code: 'FORBIDDEN' })
  if (week.planId !== planId) throw Object.assign(new Error('Not found'), { statusCode: 404, code: 'NOT_FOUND' })
  return formatWeekResponse(week, week.plan.raceDate)
}

export async function getSession(userId: string, sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { week: { include: { plan: true } } },
  })
  if (!session) throw Object.assign(new Error('Session not found'), { statusCode: 404, code: 'NOT_FOUND' })
  if (session.week.plan.userId !== userId) throw Object.assign(new Error('Forbidden'), { statusCode: 403, code: 'FORBIDDEN' })
  return formatSessionResponse(session, session.week.weekNumber)
}

function formatSessionResponse(session: any, weekNumber: number) {
  return {
    session_id: session.id,
    week_number: weekNumber,
    day_of_week: session.dayOfWeek,
    session_type: session.sessionType,
    title: session.title,
    description: session.description,
    coaching_tip: session.coachingTip,
    target_duration_minutes: session.targetDurationMinutes,
    target_distance_km: session.targetDistanceKm ? Number(session.targetDistanceKm) : null,
    exercises: session.exercises ?? null,
    difficulty_label: session.difficultyLabel,
    description_status: session.descriptionStatus,
    completion_status: session.completionStatus,
    skip_reason: session.skipReason ?? null,
    linked_run_id: session.loggedRunId ?? null,
  }
}

function formatWeekResponse(week: any, raceDate?: Date) {
  const sessions = week.sessions.map((s: any) => formatSessionResponse(s, week.weekNumber))
  const activeSessions = sessions.filter((s: any) => s.session_type !== 'REST')
  const isRaceWeek = raceDate
    ? raceDate >= week.startDate && raceDate <= new Date(week.endDate.getTime() + 24 * 60 * 60 * 1000)
    : false
  return {
    week_id: week.id,
    week_number: week.weekNumber,
    start_date: week.startDate.toISOString().split('T')[0],
    end_date: week.endDate.toISOString().split('T')[0],
    total_distance_km: Number(week.totalDistanceKm),
    is_recovery_week: week.isRecoveryWeek,
    is_taper_week: week.isTaperWeek,
    is_race_week: isRaceWeek,
    completion_summary: {
      total_sessions: sessions.length,
      active_sessions: activeSessions.length,
      completed_sessions: activeSessions.filter((s: any) => s.completion_status === 'COMPLETE_MANUAL' || s.completion_status === 'COMPLETE_AUTO').length,
      skipped_sessions: activeSessions.filter((s: any) => s.completion_status === 'SKIPPED').length,
      incomplete_sessions: activeSessions.filter((s: any) => s.completion_status === 'INCOMPLETE').length,
    },
    sessions,
  }
}

export async function updateRaceDate(userId: string, newRaceDateStr: string) {
  const MIN_WEEKS = 10
  const minDate = new Date(Date.now() + MIN_WEEKS * 7 * 24 * 60 * 60 * 1000)
  const newRaceDate = new Date(newRaceDateStr)
  if (isNaN(newRaceDate.getTime()) || newRaceDate < minDate) {
    throw Object.assign(
      new Error(`Race date must be at least ${MIN_WEEKS} weeks from today`),
      { statusCode: 400, code: 'INVALID_RACE_DATE' }
    )
  }

  const current = await prisma.trainingPlan.findFirst({
    where: { userId, status: { in: ['GENERATING', 'ACTIVE'] } },
  })
  if (!current) throw Object.assign(new Error('No active plan'), { statusCode: 404, code: 'NO_ACTIVE_PLAN' })

  const profile = await prisma.userProfile.findUnique({ where: { userId } })
  if (!profile) throw Object.assign(new Error('Profile not found'), { statusCode: 404, code: 'PROFILE_NOT_FOUND' })

  // Archive existing plan then regenerate with new race date
  await prisma.trainingPlan.update({ where: { id: current.id }, data: { status: 'ARCHIVED' } })
  await prisma.userProfile.update({ where: { userId }, data: { goalRaceDate: newRaceDate } })

  return createPlan(userId, {
    experience_level: profile.experienceLevel,
    available_days_per_week: profile.availableDaysPerWeek,
    strength_trains: profile.strengthTrains,
    strength_days_per_week: profile.strengthDaysPerWeek ?? null,
    goal_race_date: newRaceDateStr,
  })
}

const ALLOWED_SKIP_REASONS = ['BUSY', 'FATIGUED', 'MINOR_PAIN', 'NOT_MOTIVATED']

export async function updateSessionCompletion(
  userId: string,
  sessionId: string,
  status: string,
  skipReason?: string | null
) {
  const allowed = ['COMPLETE_MANUAL', 'SKIPPED', 'INCOMPLETE']
  if (!allowed.includes(status)) {
    throw Object.assign(new Error('Invalid status'), { statusCode: 400, code: 'INVALID_STATUS' })
  }

  if (skipReason != null) {
    if (status !== 'SKIPPED') {
      throw Object.assign(new Error('skip_reason is only accepted when status is SKIPPED'), { statusCode: 400, code: 'INVALID_SKIP_REASON' })
    }
    if (!ALLOWED_SKIP_REASONS.includes(skipReason)) {
      throw Object.assign(new Error('Invalid skip_reason'), { statusCode: 400, code: 'INVALID_SKIP_REASON' })
    }
  }

  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { week: { include: { plan: true } } },
  })
  if (!session || session.week.plan.userId !== userId) {
    throw Object.assign(new Error('Session not found'), { statusCode: 404, code: 'SESSION_NOT_FOUND' })
  }
  if (session.completionStatus === 'COMPLETE_AUTO') {
    throw Object.assign(new Error('Session auto-completed by run'), { statusCode: 409, code: 'SESSION_AUTO_COMPLETED' })
  }

  const resolvedSkipReason = status === 'SKIPPED' ? (skipReason ?? null) : null

  await prisma.session.update({
    where: { id: sessionId },
    data: { completionStatus: status as any, skipReason: resolvedSkipReason as any },
  })

  const result: Record<string, unknown> = {
    session_id: sessionId,
    completion_status: status,
    session_type: session.sessionType,
    skip_reason: resolvedSkipReason,
  }

  // Pain-signal check (US3, FR-008): only when skipped for MINOR_PAIN.
  if (status === 'SKIPPED' && resolvedSkipReason === 'MINOR_PAIN') {
    const planId = session.week.plan.id
    const beforeLatest = await prisma.adaptiveAdjustment.findFirst({
      where: { planId, triggerType: 'PAIN_SIGNAL' },
      orderBy: { createdAt: 'desc' },
    })
    await checkPainSignal(userId, planId)
    const afterLatest = await prisma.adaptiveAdjustment.findFirst({
      where: { planId, triggerType: 'PAIN_SIGNAL' },
      orderBy: { createdAt: 'desc' },
    })
    if (afterLatest && afterLatest.id !== beforeLatest?.id) {
      result.triggered_adjustment = {
        adjustment_id: afterLatest.id,
        trigger_type: afterLatest.triggerType,
        explanation: afterLatest.explanation,
      }
    }
  }

  return result
}

export async function getAdjustmentHistory(userId: string, planId: string) {
  const plan = await prisma.trainingPlan.findFirst({
    where: { id: planId, userId, status: { in: ['GENERATING', 'ACTIVE'] } },
  })
  if (!plan) throw Object.assign(new Error('No active plan'), { statusCode: 404, code: 'NO_ACTIVE_PLAN' })

  const adjustments = await prisma.adaptiveAdjustment.findMany({
    where: { planId },
    orderBy: { createdAt: 'desc' },
  })

  return {
    adjustments: adjustments.map((a: { id: string; triggerType: string; explanation: string; createdAt: Date }) => ({
      adjustment_id: a.id,
      trigger_type: a.triggerType,
      explanation: a.explanation,
      created_at: a.createdAt.toISOString(),
    })),
  }
}

const QUALITY_EXCLUSION_REASON =
  "Quality workouts like tempo runs and fartlek sessions aren't included in your plan because training 2 days a week doesn't leave enough recovery time between hard efforts. Adding them would increase your injury risk. Focus on building your aerobic base — you're making great progress."

async function formatPlanResponse(plan: any, availableDaysPerWeek?: number) {
  const qualityExcluded = plan.experienceLevel === 'REGULARLY_5K' && availableDaysPerWeek === 2

  const latestAdjustment = await prisma.adaptiveAdjustment.findFirst({
    where: { planId: plan.id },
    orderBy: { createdAt: 'desc' },
  })

  return {
    plan_id: plan.id,
    status: plan.status,
    total_weeks: plan.totalWeeks,
    start_date: plan.startDate.toISOString().split('T')[0],
    race_date: plan.raceDate.toISOString().split('T')[0],
    quality_sessions_excluded: qualityExcluded,
    quality_exclusion_reason: qualityExcluded ? QUALITY_EXCLUSION_REASON : null,
    latest_adjustment: latestAdjustment
      ? {
          adjustment_id: latestAdjustment.id,
          trigger_type: latestAdjustment.triggerType,
          explanation: latestAdjustment.explanation,
          created_at: latestAdjustment.createdAt.toISOString(),
        }
      : null,
    weeks: plan.weeks.map((w: any) => formatWeekResponse(w, plan.raceDate)),
  }
}
