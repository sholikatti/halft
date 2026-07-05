import prisma from '../db/client.js'
import { checkEffortDivergence } from './adaptive/adaptive-adjustment-service.js'

export const RUNNING_SESSION_TYPES = [
  'WALK_RUN', 'EASY_RUN', 'LONG_RUN',
  'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN',
] as const

function formatPace(distanceKm: number, durationMinutes: number): { pacePerKm: string; pacePerMile: string } {
  const secsPerKm = (durationMinutes * 60) / distanceKm
  const secsPerMile = secsPerKm * 1.60934
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  return { pacePerKm: fmt(secsPerKm), pacePerMile: fmt(secsPerMile) }
}

function toMiles(km: number): number {
  return Math.round(km * 0.621371 * 100) / 100
}

function formatRunResponse(run: { id: string; date: Date; distanceKm: any; durationMinutes: number; effortLabel: string | null; notes: string | null; sessions?: { id: string; title: string; week: { weekNumber: number } }[] }) {
  const km = Number(run.distanceKm)
  const { pacePerKm, pacePerMile } = formatPace(km, run.durationMinutes)
  const linkedSession = run.sessions?.[0] ?? null
  return {
    run_id: run.id,
    date: run.date.toISOString().split('T')[0],
    distance_km: km,
    distance_miles: toMiles(km),
    duration_minutes: run.durationMinutes,
    pace_per_km: pacePerKm,
    pace_per_mile: pacePerMile,
    effort_label: run.effortLabel ?? null,
    notes: run.notes ?? null,
    linked_session_id: linkedSession?.id ?? null,
  }
}

export async function logRun(
  userId: string,
  data: { date: string; distance_km: number; duration_minutes: number; effort_label?: string; notes?: string }
) {
  const runDate = new Date(data.date + 'T00:00:00.000Z')
  const todayUtc = new Date()
  const todayDateStr = todayUtc.toISOString().split('T')[0]
  if (data.date > todayDateStr) throw Object.assign(new Error('Date in future'), { statusCode: 400, code: 'INVALID_RUN_DATE' })
  if (data.distance_km <= 0 || data.distance_km > 200) throw Object.assign(new Error('Distance out of range'), { statusCode: 400, code: 'INVALID_DISTANCE' })
  if (data.duration_minutes <= 0 || data.duration_minutes > 1440) throw Object.assign(new Error('Duration out of range'), { statusCode: 400, code: 'INVALID_DURATION' })

  const run = await prisma.loggedRun.create({
    data: {
      userId,
      date: runDate,
      distanceKm: data.distance_km,
      durationMinutes: data.duration_minutes,
      effortLabel: (data.effort_label as any) ?? null,
      notes: data.notes ?? null,
    },
  })

  // Auto-mark: find first INCOMPLETE running session on this date for this user
  // Use UTC dates to avoid local-timezone drift
  const dateStart = new Date(data.date + 'T00:00:00.000Z')
  const dateEnd = new Date(data.date + 'T23:59:59.999Z')

  const matchingSession = await prisma.session.findFirst({
    where: {
      sessionType: { in: [...RUNNING_SESSION_TYPES] },
      completionStatus: 'INCOMPLETE',
      sessionDate: { gte: dateStart, lte: dateEnd },
      week: { plan: { userId, status: { in: ['GENERATING', 'ACTIVE'] } } },
    },
    include: { week: true },
  })

  let autoMarkedSession = null
  if (matchingSession) {
    await prisma.session.update({
      where: { id: matchingSession.id },
      data: { completionStatus: 'COMPLETE_AUTO', loggedRunId: run.id },
    })
    autoMarkedSession = {
      session_id: matchingSession.id,
      title: matchingSession.title,
      week_number: matchingSession.week.weekNumber,
    }
  }

  // Effort-divergence check (US1): only when effortLabel was provided and the
  // run got linked to a session via auto-mark, restricted to EASY_RUN/LONG_RUN
  // (research.md Decision 2, plan.md Design Decision 1).
  let triggeredAdjustment = null
  if (run.effortLabel && matchingSession && (matchingSession.sessionType === 'EASY_RUN' || matchingSession.sessionType === 'LONG_RUN')) {
    const planId = matchingSession.week.planId
    const beforeLatest = await prisma.adaptiveAdjustment.findFirst({
      where: { planId, triggerType: 'EFFORT_DIVERGENCE' },
      orderBy: { createdAt: 'desc' },
    })
    await checkEffortDivergence(userId, planId)
    const afterLatest = await prisma.adaptiveAdjustment.findFirst({
      where: { planId, triggerType: 'EFFORT_DIVERGENCE' },
      orderBy: { createdAt: 'desc' },
    })
    if (afterLatest && afterLatest.id !== beforeLatest?.id) {
      triggeredAdjustment = {
        adjustment_id: afterLatest.id,
        trigger_type: afterLatest.triggerType,
        explanation: afterLatest.explanation,
      }
    }
  }

  const km = Number(run.distanceKm)
  const { pacePerKm, pacePerMile } = formatPace(km, run.durationMinutes)
  const response: Record<string, unknown> = {
    run_id: run.id,
    date: run.date.toISOString().split('T')[0],
    distance_km: km,
    distance_miles: toMiles(km),
    duration_minutes: run.durationMinutes,
    pace_per_km: pacePerKm,
    pace_per_mile: pacePerMile,
    effort_label: run.effortLabel ?? null,
    notes: run.notes ?? null,
    auto_marked_session: autoMarkedSession,
  }
  if (triggeredAdjustment) {
    response.triggered_adjustment = triggeredAdjustment
  }
  return response
}

export async function listRuns(userId: string) {
  const runs = await prisma.loggedRun.findMany({
    where: { userId },
    orderBy: { date: 'desc' },
    include: { sessions: { include: { week: true } } },
  })
  return { runs: runs.map(formatRunResponse) }
}

export async function deleteRun(userId: string, runId: string) {
  const run = await prisma.loggedRun.findUnique({
    where: { id: runId },
    include: { sessions: true },
  })
  if (!run || run.userId !== userId) {
    throw Object.assign(new Error('Run not found'), { statusCode: 404, code: 'RUN_NOT_FOUND' })
  }

  let revertedSessionId: string | null = null
  const linkedSession = run.sessions[0]
  if (linkedSession) {
    await prisma.session.update({
      where: { id: linkedSession.id },
      data: { completionStatus: 'INCOMPLETE', loggedRunId: null },
    })
    revertedSessionId = linkedSession.id
  }

  await prisma.loggedRun.delete({ where: { id: runId } })

  return { deleted: true, reverted_session_id: revertedSessionId }
}
