import React from 'react'
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Wind, Activity, Route, Zap, Flame, Timer, Dumbbell, Moon, ClipboardList,
  ChevronLeft, ChevronRight, CheckCircle2, MinusCircle,
} from 'lucide-react-native'
import { usePlanStore, Session } from '../../store/plan-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}

// MODERATE uses a warm neutral so it stays cohesive with the sage palette
const DIFFICULTY_COLORS: Record<string, string> = {
  EASY: colors.success,
  MODERATE: colors.textMuted,
  HARD: colors.danger,
}

const RUN_TYPES = new Set(['WALK_RUN', 'EASY_RUN', 'LONG_RUN', 'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'])

interface Props {
  weekId: string
  onSelectSession: (sessionId: string) => void
  onBack: () => void
}

function SessionTypeIcon({ type, faded }: { type: string; faded: boolean }) {
  const isRun = RUN_TYPES.has(type)
  const base = faded ? colors.textDisabled : isRun ? colors.accent : colors.textMuted
  const props = { size: 20, color: base, strokeWidth: 1.8 }
  switch (type) {
    case 'WALK_RUN':     return <Wind {...props} />
    case 'EASY_RUN':     return <Activity {...props} />
    case 'LONG_RUN':     return <Route {...props} />
    case 'FARTLEK':      return <Zap {...props} />
    case 'TEMPO_RUN':    return <Flame {...props} />
    case 'INTERVAL_RUN': return <Timer {...props} />
    case 'STRENGTH':     return <Dumbbell {...props} />
    case 'REST':         return <Moon {...props} />
    default:             return <ClipboardList {...props} />
  }
}

export default function WeekDetailScreen({ weekId, onSelectSession, onBack }: Props) {
  const { plan } = usePlanStore()
  const insets = useSafeAreaInsets()
  const week = plan?.weeks.find((w) => w.weekId === weekId)

  if (!week) return null

  const label = week.isRaceWeek ? 'Race Week' : week.isRecoveryWeek ? 'Recovery Week' : week.isTaperWeek ? 'Taper Week' : `Week ${week.weekNumber}`
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const summary = week.completionSummary
  const completedCount = summary?.completed_sessions ?? 0
  const activeCount = summary?.active_sessions ?? week.sessions.filter((s) => s.sessionType !== 'REST').length
  const progressPct = activeCount > 0 ? completedCount / activeCount : 0

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <TouchableOpacity style={styles.back} onPress={onBack}>
        <ChevronLeft size={18} color={colors.accent} strokeWidth={2} />
        <Text style={styles.backText}>Plan</Text>
      </TouchableOpacity>
      <View style={styles.header}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.meta}>{kmAndMiles(week.totalDistanceKm)} · {activeCount} active sessions</Text>
        <View style={styles.progressSection}>
          <View style={styles.progressLabelRow}>
            <Text style={styles.progressText}>
              {completedCount} of {activeCount} sessions done
            </Text>
            <Text style={styles.progressPct}>{Math.round(progressPct * 100)}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: progressPct > 0 ? `${Math.round(progressPct * 100)}%` as any : 0 }]} />
          </View>
        </View>
      </View>
      <FlatList
        data={week.sessions}
        keyExtractor={(item) => item.sessionId}
        renderItem={({ item }) => (
          <SessionRow
            session={item}
            dayLabel={days[(item.dayOfWeek - 1) % 7]}
            onPress={() => item.sessionType !== 'REST' && onSelectSession(item.sessionId)}
          />
        )}
        contentContainerStyle={styles.list}
      />
    </View>
  )
}

function StatusIndicator({ status }: { status: Session['completionStatus'] }) {
  if (status === 'COMPLETE_AUTO' || status === 'COMPLETE_MANUAL') {
    return <CheckCircle2 size={22} color={colors.accent} strokeWidth={2} />
  }
  if (status === 'SKIPPED') {
    return <MinusCircle size={22} color={colors.textDisabled} strokeWidth={1.5} />
  }
  return <View style={styles.statusEmpty} />
}

function SessionRow({ session, dayLabel, onPress }: { session: Session; dayLabel: string; onPress: () => void }) {
  const isRest = session.sessionType === 'REST'
  const isSkipped = session.completionStatus === 'SKIPPED'
  const isRunSession = RUN_TYPES.has(session.sessionType)

  // Rest days: quiet divider row — no card, no shadow, visually recessive
  if (isRest) {
    return (
      <View style={styles.restRow}>
        <Moon size={14} color={colors.textDisabled} strokeWidth={1.5} />
        <Text style={styles.restDayTag}>{dayLabel}</Text>
        <Text style={styles.restTitle}>{session.title}</Text>
      </View>
    )
  }

  // Active session: full card with presence
  return (
    <TouchableOpacity
      style={[styles.sessionCard, isRunSession && styles.sessionCardRun]}
      onPress={onPress}
    >
      <View style={[styles.leftBorder, isRunSession ? styles.leftBorderAccent : styles.leftBorderNeutral]} />
      <View style={[styles.iconWrap, isSkipped && styles.iconWrapFaded]}>
        <SessionTypeIcon type={session.sessionType} faded={isSkipped} />
      </View>
      <View style={styles.sessionInfo}>
        <View style={styles.dayTagWrap}>
          <Text style={styles.dayTag}>{dayLabel}</Text>
        </View>
        <Text style={[styles.sessionTitle, isSkipped && styles.textSkipped]}>{session.title}</Text>
        {session.targetDurationMinutes && (
          <Text style={[styles.sessionMeta, isSkipped && styles.textSkipped]}>{session.targetDurationMinutes} min</Text>
        )}
        {session.targetDistanceKm && (
          <Text style={[styles.sessionMeta, isSkipped && styles.textSkipped]}>{session.targetDistanceKm} km</Text>
        )}
        {session.completionStatus === 'COMPLETE_AUTO' && (
          <Text style={styles.linkedRun}>Logged run linked</Text>
        )}
      </View>
      {session.difficultyLabel && (
        <View style={[styles.diffBadge, { backgroundColor: (DIFFICULTY_COLORS[session.difficultyLabel] ?? colors.textMuted) + '18' }]}>
          <Text style={[styles.diffText, { color: DIFFICULTY_COLORS[session.difficultyLabel] ?? colors.textMuted }]}>
            {session.difficultyLabel}
          </Text>
        </View>
      )}
      <StatusIndicator status={session.completionStatus} />
      <ChevronRight size={16} color={colors.textDisabled} strokeWidth={1.8} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: spacing.md, paddingBottom: spacing.sm },
  backText: { fontSize: 16, color: colors.accent, fontFamily: 'Nunito_600SemiBold' },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  title: { ...typography.h2, marginBottom: spacing.xs },
  meta: { ...typography.body, color: colors.textMuted, fontSize: 14, marginBottom: spacing.md },
  progressSection: {},
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  progressText: { fontSize: 13, color: colors.textSecondary, fontFamily: 'Nunito_400Regular' },
  progressPct: { fontSize: 14, fontWeight: '700', color: colors.accent, fontFamily: 'Nunito_700Bold' },
  progressTrack: { height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 4 },

  list: { padding: spacing.md, paddingTop: spacing.sm, gap: spacing.sm },

  // Rest day row — flat, no card
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  restDayTag: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textDisabled,
    fontFamily: 'Nunito_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginRight: 2,
  },
  restTitle: { fontSize: 14, color: colors.textDisabled, fontFamily: 'Nunito_400Regular' },

  // Active session card
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    gap: spacing.sm,
    ...shadows.card,
  },
  sessionCardRun: { backgroundColor: colors.accentLight },
  leftBorder: { width: 4, alignSelf: 'stretch' },
  leftBorderAccent: { backgroundColor: colors.accent },
  leftBorderNeutral: { backgroundColor: colors.borderLight },
  iconWrap: { width: 32, alignItems: 'center' },
  iconWrapFaded: { opacity: 0.4 },
  sessionInfo: { flex: 1 },
  dayTagWrap: { marginBottom: 4 },
  dayTag: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    fontFamily: 'Nunito_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  sessionTitle: { ...typography.bodyStrong, fontSize: 15 },
  sessionMeta: { ...typography.caption, marginTop: 2 },
  textSkipped: { color: colors.textDisabled, textDecorationLine: 'line-through' },
  linkedRun: { fontSize: 12, color: colors.accent, marginTop: 3, fontFamily: 'Nunito_600SemiBold' },
  statusEmpty: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.border },
  diffBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  diffText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: 'Nunito_700Bold' },
})
