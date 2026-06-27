import React from 'react'

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native'
import { usePlanStore, Session } from '../../store/plan-store'
import { colors, spacing, radius, typography } from '../../theme'

const SESSION_ICONS: Record<string, string> = {
  WALK_RUN: '🚶',
  EASY_RUN: '🏃',
  LONG_RUN: '🏃',
  FARTLEK: '⚡',
  TEMPO_RUN: '🔥',
  INTERVAL_RUN: '⏱️',
  STRENGTH: '💪',
  REST: '😴',
}

const DIFFICULTY_COLORS: Record<string, string> = {
  EASY: colors.accent,
  MODERATE: colors.accent,
  HARD: colors.accent,
}

const RUN_TYPES = new Set(['WALK_RUN', 'EASY_RUN', 'LONG_RUN', 'FARTLEK', 'TEMPO_RUN', 'INTERVAL_RUN'])

interface Props {
  weekId: string
  onSelectSession: (sessionId: string) => void
  onBack: () => void
}

export default function WeekDetailScreen({ weekId, onSelectSession, onBack }: Props) {
  const { plan } = usePlanStore()
  const week = plan?.weeks.find((w) => w.weekId === weekId)

  if (!week) return null

  const label = week.isRecoveryWeek ? 'Recovery Week' : week.isTaperWeek ? 'Taper Week' : `Week ${week.weekNumber}`
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const summary = week.completionSummary
  const completedCount = summary?.completed_sessions ?? 0
  const activeCount = summary?.active_sessions ?? week.sessions.filter((s) => s.sessionType !== 'REST').length
  const progressPct = activeCount > 0 ? completedCount / activeCount : 0

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.back} onPress={onBack}>
        <Text style={styles.backText}>‹ Plan</Text>
      </TouchableOpacity>
      <View style={styles.header}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.meta}>{kmAndMiles(week.totalDistanceKm)} · {activeCount} active sessions</Text>
        {summary && (
          <View style={styles.summarySection}>
            <Text style={styles.summaryText}>{completedCount} of {activeCount} sessions done</Text>
            <View style={styles.progressBar}>
              <View style={[styles.progressFill, { width: `${Math.round(progressPct * 100)}%` as any }]} />
            </View>
          </View>
        )}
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
    return (
      <View style={[styles.statusCircle, styles.statusDone]}>
        <Text style={styles.statusCheck}>✓</Text>
      </View>
    )
  }
  if (status === 'SKIPPED') {
    return (
      <View style={[styles.statusCircle, styles.statusSkipped]}>
        <Text style={styles.statusSkipText}>–</Text>
      </View>
    )
  }
  return <View style={[styles.statusCircle, styles.statusEmpty]} />
}

function SessionRow({ session, dayLabel, onPress }: { session: Session; dayLabel: string; onPress: () => void }) {
  const isRest = session.sessionType === 'REST'
  const isSkipped = session.completionStatus === 'SKIPPED'
  const isRunSession = RUN_TYPES.has(session.sessionType)

  return (
    <TouchableOpacity
      style={[
        styles.sessionRow,
        isRest && styles.restRow,
        isRunSession && !isRest && styles.runRow,
      ]}
      onPress={onPress}
      disabled={isRest}
    >
      <View style={[styles.leftBorder, isRunSession ? styles.leftBorderAccent : styles.leftBorderGrey]} />
      <Text style={[styles.icon, isSkipped && styles.iconFaded]}>{SESSION_ICONS[session.sessionType] ?? '📋'}</Text>
      <View style={styles.sessionInfo}>
        <Text style={[styles.dayLabel, isSkipped && styles.textSkipped]}>{dayLabel}</Text>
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
      {!isRest && <StatusIndicator status={session.completionStatus} />}
      {session.difficultyLabel && !isRest && (
        <View style={[styles.diffBadge, { backgroundColor: (DIFFICULTY_COLORS[session.difficultyLabel] ?? '#999') + '22' }]}>
          <Text style={[styles.diffText, { color: DIFFICULTY_COLORS[session.difficultyLabel] ?? '#999' }]}>
            {session.difficultyLabel}
          </Text>
        </View>
      )}
      {!isRest && <Text style={styles.chevron}>›</Text>}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  back: { padding: spacing.md, paddingBottom: 0 },
  backText: { fontSize: 17, color: colors.accent },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  title: { ...typography.h2 },
  meta: { ...typography.body, marginTop: spacing.xs },
  summarySection: { marginTop: spacing.md },
  summaryText: { ...typography.caption, marginBottom: 6 },
  progressBar: { height: 4, backgroundColor: colors.borderLight, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 2 },
  list: { padding: spacing.md },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingRight: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    gap: spacing.sm,
    overflow: 'hidden',
  },
  runRow: { backgroundColor: colors.accentLight },
  restRow: { opacity: 0.55 },
  leftBorder: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  leftBorderAccent: { backgroundColor: colors.accent },
  leftBorderGrey: { backgroundColor: colors.borderLight },
  icon: { fontSize: 22, marginLeft: 4 },
  iconFaded: { opacity: 0.35 },
  sessionInfo: { flex: 1 },
  dayLabel: { ...typography.label },
  sessionTitle: { ...typography.bodyStrong, marginTop: 2 },
  sessionMeta: { ...typography.caption, marginTop: 2 },
  textSkipped: { color: colors.textDisabled, textDecorationLine: 'line-through' },
  linkedRun: { fontSize: 12, color: colors.accent, marginTop: 3, fontWeight: '600' },
  statusCircle: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  statusDone: { backgroundColor: colors.accent },
  statusSkipped: { backgroundColor: colors.borderLight },
  statusEmpty: { borderWidth: 2, borderColor: colors.border },
  statusCheck: { color: colors.background, fontSize: 13, fontWeight: '700' },
  statusSkipText: { color: colors.textMuted, fontSize: 16 },
  diffBadge: { paddingHorizontal: spacing.sm + 2, paddingVertical: 3, borderRadius: radius.sm },
  diffText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  chevron: { fontSize: 20, color: colors.textDisabled },
})
