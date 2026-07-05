import React, { useEffect, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  CalendarDays,
  MessageCircle,
  PenLine,
  Wind,
  Activity,
  Route,
  Zap,
  Flame,
  Timer,
  Dumbbell,
  Moon,
  Flag,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react-native'
import { usePlanStore, TrainingPlan, Session, SessionType } from '../../store/plan-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography, shadows } from '../../theme'
import AdjustmentBanner from '../../components/AdjustmentBanner'

// ── helpers ────────────────────────────────────────────────────────────────

const MOTIVATIONAL_LINES = [
  'Every mile you log today is a deposit in your race-day bank.',
  'Consistency beats intensity. Show up, then show up again.',
  'Your legs remember every run — even the ones that felt hard.',
  'Training is just convincing your body it can do what your mind already knows.',
  'The hay is in the barn. Keep stacking.',
  'One workout at a time. That\'s all it takes.',
  'Champions aren\'t born — they\'re built in the unglamorous middle weeks.',
  'You don\'t have to be fast today. You just have to move.',
  'Rest days are training days. Let the adaptation happen.',
  'Half marathon ready? You\'re already halfway there.',
  'Progress is quiet. Keep going anyway.',
  'The miles you do now are the ones you\'ll thank yourself for later.',
  'Run your own race, even in training.',
  'Every step forward is a step away from who you were yesterday.',
]

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function getMotivationalLine(): string {
  const yearStart = new Date(new Date().getFullYear(), 0, 0)
  const dayOfYear = Math.floor((Date.now() - yearStart.getTime()) / (24 * 60 * 60 * 1000))
  return MOTIVATIONAL_LINES[dayOfYear % MOTIVATIONAL_LINES.length]
}

function getFirstName(email: string | null): string {
  if (!email) return 'there'
  const prefix = email.split('@')[0]
  const namePart = prefix.split(/[._\-+]/)[0]
  if (!namePart) return 'there'
  return namePart.charAt(0).toUpperCase() + namePart.slice(1).toLowerCase()
}

function todayString(): string {
  return new Date().toISOString().split('T')[0]
}

function getDaysToRace(raceDate: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const race = new Date(raceDate + 'T00:00:00')
  return Math.ceil((race.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
}

function formatRaceDate(raceDate: string): string {
  const date = new Date(raceDate + 'T00:00:00')
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

interface TodayInfo {
  session: Session
}

function findTodaySession(plan: TrainingPlan): TodayInfo | null {
  const today = todayString()
  for (const week of plan.weeks) {
    if (today >= week.startDate && today <= week.endDate) {
      const weekStart = new Date(week.startDate + 'T00:00:00')
      const todayDate = new Date(today + 'T00:00:00')
      const dayIndex = Math.round(
        (todayDate.getTime() - weekStart.getTime()) / (24 * 60 * 60 * 1000)
      )
      const session = week.sessions.find((s) => s.dayOfWeek === dayIndex)
      return session ? { session } : null
    }
  }
  return null
}

interface WeekProgress {
  completed: number
  active: number
  weekLabel: string
}

function getCurrentWeekProgress(plan: TrainingPlan): WeekProgress | null {
  const today = todayString()
  for (const week of plan.weeks) {
    if (today >= week.startDate && today <= week.endDate) {
      const label = week.isRaceWeek
        ? 'Race Week'
        : week.isRecoveryWeek
        ? 'Recovery'
        : week.isTaperWeek
        ? 'Taper'
        : `Week ${week.weekNumber}`

      if (week.completionSummary) {
        return {
          completed: week.completionSummary.completed_sessions,
          active: week.completionSummary.active_sessions,
          weekLabel: label,
        }
      }

      const activeSessions = week.sessions.filter((s) => s.sessionType !== 'REST')
      const completed = activeSessions.filter(
        (s) =>
          s.completionStatus === 'COMPLETE_MANUAL' || s.completionStatus === 'COMPLETE_AUTO'
      ).length
      return { completed, active: activeSessions.length, weekLabel: label }
    }
  }
  return null
}

const SESSION_ICONS: Record<
  SessionType,
  React.ComponentType<{ size: number; color: string; strokeWidth: number }>
> = {
  WALK_RUN: Wind,
  EASY_RUN: Activity,
  LONG_RUN: Route,
  FARTLEK: Zap,
  TEMPO_RUN: Flame,
  INTERVAL_RUN: Timer,
  STRENGTH: Dumbbell,
  REST: Moon,
}

const DIFFICULTY_COLORS: Record<string, string> = {
  EASY: colors.success,
  MODERATE: colors.textMuted,
  HARD: colors.warning,
}

// ── plan response parser (mirrors PlanOverviewScreen mapping) ───────────────

function parsePlan(data: any): TrainingPlan {
  return {
    planId: data.plan_id,
    status: data.status,
    totalWeeks: data.total_weeks,
    startDate: data.start_date,
    raceDate: data.race_date,
    qualitySessionsExcluded: data.quality_sessions_excluded ?? false,
    qualityExclusionReason: data.quality_exclusion_reason ?? null,
    latestAdjustment: data.latest_adjustment ? {
      adjustmentId: data.latest_adjustment.adjustment_id,
      triggerType: data.latest_adjustment.trigger_type,
      explanation: data.latest_adjustment.explanation,
      createdAt: data.latest_adjustment.created_at,
    } : null,
    weeks: data.weeks.map((w: any) => ({
      weekId: w.week_id,
      weekNumber: w.week_number,
      startDate: w.start_date,
      endDate: w.end_date,
      totalDistanceKm: w.total_distance_km,
      isRecoveryWeek: w.is_recovery_week,
      isTaperWeek: w.is_taper_week,
      isRaceWeek: w.is_race_week ?? false,
      completionSummary: w.completion_summary,
      sessions: w.sessions.map((s: any) => ({
        sessionId: s.session_id,
        dayOfWeek: s.day_of_week,
        sessionType: s.session_type,
        title: s.title,
        description: s.description,
        coachingTip: s.coaching_tip,
        targetDurationMinutes: s.target_duration_minutes,
        targetDistanceKm: s.target_distance_km,
        exercises: s.exercises,
        difficultyLabel: s.difficulty_label,
        descriptionStatus: s.description_status,
        completionStatus: s.completion_status,
        linkedRunId: s.linked_run_id,
        skipReason: s.skip_reason ?? null,
      })),
    })),
  }
}

// ── component ───────────────────────────────────────────────────────────────

interface Props {
  userEmail: string | null
  userFirstName: string | null
  onNavigateToSession: (sessionId: string) => void
  onNavigateToPlan: () => void
  onNavigateToLog: () => void
  onNavigateToChat: () => void
}

export default function HomeScreen({
  userEmail,
  userFirstName,
  onNavigateToSession,
  onNavigateToPlan,
  onNavigateToLog,
  onNavigateToChat,
}: Props) {
  const { plan, isLoading, setPlan, setLoading, setError } = usePlanStore()
  const insets = useSafeAreaInsets()

  const fetchPlan = useCallback(async () => {
    try {
      const data = await api.get<any>('/plans/current')
      setPlan(parsePlan(data))
    } catch (e: any) {
      setError(e.message)
    }
  }, [setPlan, setError])

  useEffect(() => {
    if (!plan) {
      setLoading(true)
      fetchPlan().finally(() => setLoading(false))
    }
  }, [])

  const greeting = getGreeting()
  const firstName = userFirstName ?? getFirstName(userEmail)
  const motivational = getMotivationalLine()

  if (isLoading && !plan) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    )
  }

  const todayInfo = plan ? findTodaySession(plan) : null
  const weekProgress = plan ? getCurrentWeekProgress(plan) : null
  const daysToRace = plan ? getDaysToRace(plan.raceDate) : null

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 52 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Greeting */}
      <View style={styles.header}>
        <Text style={styles.greeting}>
          {greeting}, {firstName}.
        </Text>
        <Text style={styles.motivational}>{motivational}</Text>
      </View>

      {/* Race countdown */}
      {daysToRace !== null && daysToRace > 0 && (
        <RaceCountdownCard days={daysToRace} raceDate={plan!.raceDate} />
      )}
      {daysToRace !== null && daysToRace <= 0 && (
        <View style={[styles.countdownCard, { backgroundColor: colors.success }]}>
          <Flag size={24} color={colors.surface} strokeWidth={2} />
          <Text style={[styles.countdownLabel, { color: colors.surface, marginTop: 8 }]}>Race Day!</Text>
        </View>
      )}

      {/* Adjustment banner */}
      {plan && <AdjustmentBanner adjustment={plan.latestAdjustment} onPress={onNavigateToPlan} />}

      {/* Today's session */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>TODAY</Text>
        {todayInfo ? (
          <TodaySessionCard
            session={todayInfo.session}
            onPress={() => onNavigateToSession(todayInfo.session.sessionId)}
          />
        ) : (
          <NoActiveWeekCard onViewPlan={onNavigateToPlan} />
        )}
      </View>

      {/* Weekly progress */}
      {weekProgress && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>THIS WEEK</Text>
          <WeekProgressCard progress={weekProgress} />
        </View>
      )}

      {/* Quick access */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>QUICK ACCESS</Text>
        <View style={styles.quickRow}>
          <QuickTile
            Icon={CalendarDays}
            label="My Plan"
            onPress={onNavigateToPlan}
          />
          <QuickTile
            Icon={MessageCircle}
            label="Coach Chat"
            onPress={onNavigateToChat}
          />
          <QuickTile
            Icon={PenLine}
            label="Log a Run"
            onPress={onNavigateToLog}
          />
        </View>
      </View>
    </ScrollView>
  )
}

// ── sub-components ──────────────────────────────────────────────────────────

function TodaySessionCard({
  session,
  onPress,
}: {
  session: Session
  onPress: () => void
}) {
  const isRest = session.sessionType === 'REST'
  const Icon = SESSION_ICONS[session.sessionType]
  const isComplete =
    session.completionStatus === 'COMPLETE_MANUAL' ||
    session.completionStatus === 'COMPLETE_AUTO'

  if (isRest) {
    return (
      <View style={[styles.sessionCard, styles.restCard]}>
        <View style={styles.restIconWrap}>
          <Moon size={28} color={colors.textMuted} strokeWidth={1.6} />
        </View>
        <Text style={styles.restTitle}>Rest Day</Text>
        <Text style={styles.restSubtitle}>You've earned it — recovery is training too.</Text>
      </View>
    )
  }

  const diffColor = session.difficultyLabel
    ? DIFFICULTY_COLORS[session.difficultyLabel] ?? colors.textMuted
    : colors.textMuted

  return (
    <View style={styles.sessionCard}>
      <View style={styles.sessionAccentBar} />

      <View style={styles.sessionCardInner}>
        <View style={styles.sessionTypeRow}>
          <View style={styles.sessionIconWrap}>
            <Icon size={18} color={colors.accent} strokeWidth={1.8} />
          </View>
          <Text style={styles.sessionTypeLabel}>
            {session.sessionType.replace(/_/g, ' ')}
          </Text>
          {isComplete && (
            <CheckCircle2 size={16} color={colors.success} strokeWidth={2} style={styles.doneIcon} />
          )}
        </View>

        <Text style={styles.sessionTitle}>{session.title}</Text>

        <View style={styles.statRow}>
          {session.targetDurationMinutes != null && (
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{session.targetDurationMinutes}</Text>
              <Text style={styles.statUnit}>min</Text>
            </View>
          )}
          {session.targetDistanceKm != null && (
            <View style={styles.statChip}>
              <Text style={styles.statValue}>{session.targetDistanceKm}</Text>
              <Text style={styles.statUnit}>km</Text>
            </View>
          )}
          {session.difficultyLabel && (
            <View style={[styles.statChip, styles.difficultyChip]}>
              <Text style={[styles.difficultyLabel, { color: diffColor }]}>
                {session.difficultyLabel}
              </Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={[styles.ctaButton, isComplete && styles.ctaButtonDone]}
          onPress={onPress}
        >
          <Text style={[styles.ctaText, isComplete && styles.ctaTextDone]}>
            {isComplete ? 'View Session' : 'Start Session'}
          </Text>
          <ChevronRight
            size={16}
            color={isComplete ? colors.accent : colors.surface}
            strokeWidth={2}
          />
        </TouchableOpacity>
      </View>
    </View>
  )
}

function NoActiveWeekCard({ onViewPlan }: { onViewPlan: () => void }) {
  return (
    <View style={[styles.sessionCard, styles.restCard]}>
      <Text style={styles.restTitle}>No session today</Text>
      <Text style={styles.restSubtitle}>You're between training weeks.</Text>
      <TouchableOpacity style={styles.viewPlanLink} onPress={onViewPlan}>
        <Text style={styles.viewPlanText}>View full plan</Text>
        <ChevronRight size={14} color={colors.accent} strokeWidth={2} />
      </TouchableOpacity>
    </View>
  )
}

function WeekProgressCard({ progress }: { progress: WeekProgress }) {
  const { completed, active, weekLabel } = progress
  const pct = active > 0 ? Math.min(completed / active, 1) : 0
  const pctDisplay = Math.round(pct * 100)

  return (
    <View style={styles.progressCard}>
      <View style={styles.progressHeaderRow}>
        <Text style={styles.progressLabel}>{weekLabel}</Text>
        <Text style={styles.progressFraction}>
          {completed} of {active} sessions complete
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: pct > 0 ? (`${pctDisplay}%` as any) : 0 },
          ]}
        />
      </View>
    </View>
  )
}

function RaceCountdownCard({ days, raceDate }: { days: number; raceDate: string }) {
  return (
    <View style={styles.countdownCard}>
      <Text style={styles.countdownDays}>{days}</Text>
      <Text style={styles.countdownLabel}>days to race day</Text>
      <Text style={styles.countdownDate}>{formatRaceDate(raceDate)}</Text>
    </View>
  )
}

function QuickTile({
  Icon,
  label,
  onPress,
}: {
  Icon: React.ComponentType<{ size: number; color: string; strokeWidth: number }>
  label: string
  onPress: () => void
}) {
  return (
    <TouchableOpacity style={styles.quickTile} onPress={onPress}>
      <Icon size={22} color={colors.accent} strokeWidth={1.8} />
      <Text style={styles.quickTileLabel}>{label}</Text>
    </TouchableOpacity>
  )
}

// ── styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },

  header: { marginBottom: spacing.lg },
  greeting: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  motivational: {
    fontSize: 15,
    fontFamily: 'Nunito_400Regular',
    color: colors.textMuted,
    fontStyle: 'italic',
    lineHeight: 22,
  },

  section: { marginBottom: spacing.lg },
  sectionLabel: { ...typography.label, marginBottom: spacing.sm },

  // Session card
  sessionCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    ...shadows.card,
  },
  sessionAccentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: colors.accent,
  },
  sessionCardInner: { padding: spacing.lg, paddingLeft: spacing.lg + 4 },
  sessionTypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  sessionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTypeLabel: { ...typography.label, color: colors.accent, letterSpacing: 0.8 },
  doneIcon: { marginLeft: 'auto' as any },
  sessionTitle: { ...typography.h3, marginBottom: spacing.md },
  statRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg, flexWrap: 'wrap' },
  statChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    fontFamily: 'Nunito_700Bold',
  },
  statUnit: { ...typography.caption, color: colors.textMuted },
  difficultyChip: { backgroundColor: colors.background },
  difficultyLabel: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Nunito_600SemiBold',
  },

  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.accent,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...shadows.soft,
  },
  ctaButtonDone: {
    backgroundColor: colors.accentLight,
  },
  ctaText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Nunito_700Bold',
  },
  ctaTextDone: { color: colors.accent },

  // Rest day card
  restCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  restIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  restTitle: { ...typography.h3 },
  restSubtitle: {
    ...typography.body,
    textAlign: 'center',
    color: colors.textMuted,
  },
  viewPlanLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
  },
  viewPlanText: {
    fontSize: 14,
    color: colors.accent,
    fontFamily: 'Nunito_600SemiBold',
  },

  // Progress card
  progressCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    ...shadows.card,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: spacing.md,
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  progressLabel: { ...typography.bodyStrong },
  progressFraction: { ...typography.caption },
  progressTrack: {
    height: 8,
    backgroundColor: colors.borderLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: 4,
  },

  // Countdown card
  countdownCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  countdownDays: {
    fontSize: 52,
    fontWeight: '700',
    fontFamily: 'Nunito_700Bold',
    color: '#7A8C6E',
    lineHeight: 60,
  },
  countdownLabel: {
    fontSize: 16,
    fontFamily: 'Nunito_400Regular',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  countdownDate: {
    fontSize: 13,
    fontFamily: 'Nunito_400Regular',
    color: colors.textMuted,
    marginTop: spacing.xs,
  },

  // Quick access
  quickRow: { flexDirection: 'row', gap: spacing.sm },
  quickTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.card,
  },
  quickTileLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    fontFamily: 'Nunito_600SemiBold',
    textAlign: 'center',
  },
})
