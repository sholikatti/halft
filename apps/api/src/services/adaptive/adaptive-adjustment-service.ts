import prisma from '../../db/client.js'
import { STARTING_VOLUME_KM } from '../plan-generator/constants.js'

const EASY_LONG_TYPES = ['EASY_RUN', 'LONG_RUN'] as const
const QUALITY_TYPES = ['FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'] as const
const VOLUME_SCALED_TYPES = ['EASY_RUN', 'LONG_RUN', 'WALK_RUN'] as const

const EFFORT_DIVERGENCE_REDUCTION_FACTOR = 0.9
const COOLDOWN_DAYS = 14
const PAIN_SIGNAL_WINDOW_DAYS = 14
const PAIN_SIGNAL_CONVERSION_WINDOW_DAYS = 7
const PAIN_SIGNAL_THRESHOLD = 2
const EFFORT_DIVERGENCE_THRESHOLD = 2

// ─── Banned-term guarantee (SC-005, FR-010) ───────────────────────────────
// Explanations are built exclusively from the hardcoded templates below —
// never from an LLM — so this list is a guarantee, not a hope (research.md Decision 1).
export const BANNED_TERMS = [
  'shin splint',
  'stress fracture',
  'it band',
  'tendinitis',
  'plantar fasciitis',
  "runner's knee",
]

export function containsBannedTerm(text: string): boolean {
  const lower = text.toLowerCase()
  return BANNED_TERMS.some((term) => lower.includes(term))
}

// ─── Explanation templates (no LLM — research.md Decision 1) ─────────────

export function effortDivergenceExplanation(beforeKm: number, afterKm: number): string {
  return `Your last two easy runs came in at a harder effort than planned. We've eased next week's distance from ${beforeKm}km to ${afterKm}km so your training catches up with how your legs are actually feeling.`
}

export function painSignalExplanation(convertedSessionTitle: string | null): string {
  if (convertedSessionTitle) {
    return `You've mentioned some minor aches on your last two skipped sessions. We swapped ${convertedSessionTitle} for an easy run so you can keep moving without pushing through discomfort. If it's still bothering you in a few days, it's worth getting checked out by a professional.`
  }
  return `You've mentioned some minor aches on your last two skipped sessions. There's no hard session coming up to adjust, but take it easy this week — and if it's still bothering you in a few days, it's worth getting checked out by a professional.`
}

// ─── Cooldown check (research.md Decision 6, FR-004, FR-008) ──────────────

export async function hasRecentAdjustment(
  planId: string,
  triggerType: 'EFFORT_DIVERGENCE' | 'PAIN_SIGNAL',
  days: number = COOLDOWN_DAYS
): Promise<boolean> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  const existing = await prisma.adaptiveAdjustment.findFirst({
    where: { planId, triggerType, createdAt: { gte: since } },
  })
  return existing !== null
}

// ─── recordAdjustment: persist + structured log (FR-011, FR-014) ─────────

async function recordAdjustment(params: {
  userId: string
  planId: string
  triggerType: 'EFFORT_DIVERGENCE' | 'PAIN_SIGNAL'
  signalSummary: Record<string, unknown>
  changeSummary: Record<string, unknown>
  explanation: string
  weekNumber?: number
  sessionId?: string | null
}) {
  const { userId, planId, triggerType, signalSummary, changeSummary, explanation } = params

  const adjustment = await prisma.adaptiveAdjustment.create({
    data: {
      userId,
      planId,
      triggerType,
      signalSummary: signalSummary as any,
      changeSummary: changeSummary as any,
      explanation,
    },
  })

  const logPayload: Record<string, unknown> = {
    event: 'adaptive_adjustment_applied',
    triggerType,
    userId,
    planId,
    explanation,
  }
  if (triggerType === 'EFFORT_DIVERGENCE') {
    logPayload.weekNumber = params.weekNumber
  } else {
    logPayload.sessionId = params.sessionId ?? null
  }
  console.log(JSON.stringify(logPayload))

  return adjustment
}

// ─── Effort-divergence trigger (US1, FR-001..FR-005) ──────────────────────

async function getLastTwoQualifyingRuns(userId: string) {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
  const runs = await prisma.loggedRun.findMany({
    where: {
      userId,
      effortLabel: { not: null },
      date: { gte: since },
      sessions: {
        some: {
          sessionType: { in: [...EASY_LONG_TYPES] },
          difficultyLabel: { in: ['EASY', 'MODERATE'] },
        },
      },
    },
    orderBy: { date: 'desc' },
    include: {
      sessions: {
        where: { sessionType: { in: [...EASY_LONG_TYPES] }, difficultyLabel: { in: ['EASY', 'MODERATE'] } },
        include: { week: true },
      },
    },
    take: 2,
  })
  return runs
}

async function findNextEligibleWeek(planId: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return prisma.trainingWeek.findFirst({
    where: {
      planId,
      startDate: { gt: today },
      isRecoveryWeek: false,
      isTaperWeek: false,
    },
    orderBy: { weekNumber: 'asc' },
    include: { sessions: true },
  })
}

export async function checkEffortDivergence(userId: string, planId: string): Promise<void> {
  const recent = await getLastTwoQualifyingRuns(userId)
  if (recent.length < EFFORT_DIVERGENCE_THRESHOLD) return
  if (!recent.every((r) => r.effortLabel === 'HARD')) return

  const onCooldown = await hasRecentAdjustment(planId, 'EFFORT_DIVERGENCE', COOLDOWN_DAYS)
  if (onCooldown) return

  const week = await findNextEligibleWeek(planId)
  if (!week) return

  const plan = await prisma.trainingPlan.findUnique({ where: { id: planId } })
  if (!plan) return

  const floorKm = STARTING_VOLUME_KM[plan.experienceLevel][0]

  const volumeBeforeKm = Number(week.totalDistanceKm)
  let volumeAfterKm = Math.round(volumeBeforeKm * EFFORT_DIVERGENCE_REDUCTION_FACTOR * 100) / 100
  if (volumeAfterKm < floorKm) volumeAfterKm = floorKm

  const scaleFactor = volumeBeforeKm > 0 ? volumeAfterKm / volumeBeforeKm : 1

  const longRunSession = week.sessions
    .filter((s) => s.sessionType === 'LONG_RUN' && s.targetDistanceKm != null)
    .sort((a, b) => Number(b.targetDistanceKm) - Number(a.targetDistanceKm))[0]
  const longRunBeforeKm = longRunSession ? Number(longRunSession.targetDistanceKm) : 0

  for (const session of week.sessions) {
    if (!VOLUME_SCALED_TYPES.includes(session.sessionType as any)) continue
    if (session.targetDistanceKm == null) continue

    const originalKm = Number(session.targetDistanceKm)
    let newKm = Math.round(originalKm * scaleFactor * 100) / 100
    if (newKm < 1) newKm = 1

    const data: Record<string, unknown> = { targetDistanceKm: newKm }
    if (session.targetDurationMinutes != null && originalKm > 0) {
      data.targetDurationMinutes = Math.round(session.targetDurationMinutes * (newKm / originalKm))
    }

    await prisma.session.update({ where: { id: session.id }, data })
  }

  await prisma.trainingWeek.update({
    where: { id: week.id },
    data: { totalDistanceKm: volumeAfterKm },
  })

  const longRunAfterKm = longRunBeforeKm > 0
    ? Math.round(longRunBeforeKm * scaleFactor * 100) / 100
    : 0

  const explanation = effortDivergenceExplanation(volumeBeforeKm, volumeAfterKm)

  await recordAdjustment({
    userId,
    planId,
    triggerType: 'EFFORT_DIVERGENCE',
    signalSummary: {
      runIds: recent.map((r) => r.id),
      sessionIds: recent.map((r) => r.sessions[0]?.id).filter(Boolean),
      effortLabels: recent.map((r) => r.effortLabel),
    },
    changeSummary: {
      weekId: week.id,
      weekNumber: week.weekNumber,
      volumeBeforeKm,
      volumeAfterKm,
      longRunBeforeKm,
      longRunAfterKm,
    },
    explanation,
    weekNumber: week.weekNumber,
  })
}

// ─── Pain-signal trigger (US3, FR-008..FR-010) ────────────────────────────

async function getRecentPainSkips(userId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  return prisma.session.findMany({
    where: {
      completionStatus: 'SKIPPED',
      skipReason: 'MINOR_PAIN',
      week: { plan: { userId } },
      createdAt: { gte: since },
    },
    orderBy: { createdAt: 'desc' },
  })
}

async function findNextQualitySession(planId: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const windowEnd = new Date(today.getTime() + PAIN_SIGNAL_CONVERSION_WINDOW_DAYS * 24 * 60 * 60 * 1000)

  return prisma.session.findFirst({
    where: {
      sessionType: { in: [...QUALITY_TYPES] },
      completionStatus: 'INCOMPLETE',
      sessionDate: { gte: today, lte: windowEnd },
      week: { planId },
    },
    orderBy: { sessionDate: 'asc' },
  })
}

async function convertToEasyRun(sessionId: string) {
  return prisma.session.update({
    where: { id: sessionId },
    data: {
      sessionType: 'EASY_RUN',
      title: 'Easy Run',
      difficultyLabel: 'EASY',
      targetDistanceKm: null,
      descriptionStatus: 'PENDING',
    },
  })
}

export async function checkPainSignal(userId: string, planId: string): Promise<void> {
  const painSkips = await getRecentPainSkips(userId, PAIN_SIGNAL_WINDOW_DAYS)
  if (painSkips.length < PAIN_SIGNAL_THRESHOLD) return

  const onCooldown = await hasRecentAdjustment(planId, 'PAIN_SIGNAL', COOLDOWN_DAYS)
  if (onCooldown) return

  const target = await findNextQualitySession(planId)

  let convertedSessionTitle: string | null = null
  let changeSummary: Record<string, unknown>

  if (target) {
    const fromType = target.sessionType
    const targetDurationMinutes = target.targetDurationMinutes ?? undefined
    convertedSessionTitle = target.title
    await convertToEasyRun(target.id)
    changeSummary = {
      convertedSessionId: target.id,
      fromType,
      toType: 'EASY_RUN',
      targetDurationMinutes,
    }
  } else {
    changeSummary = { convertedSessionId: null }
  }

  const explanation = painSignalExplanation(convertedSessionTitle)

  await recordAdjustment({
    userId,
    planId,
    triggerType: 'PAIN_SIGNAL',
    signalSummary: {
      skippedSessionIds: painSkips.slice(0, PAIN_SIGNAL_THRESHOLD).map((s) => s.id),
      dates: painSkips.slice(0, PAIN_SIGNAL_THRESHOLD).map((s) => s.createdAt.toISOString()),
    },
    changeSummary,
    explanation,
    sessionId: target?.id ?? null,
  })
}
