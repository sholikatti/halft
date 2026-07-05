import React, { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { TrendingUp, Activity, Award, Zap } from 'lucide-react-native'
import { usePlanStore } from '../../store/plan-store'
import { useRunStore } from '../../store/run-store'
import { computeProgressStats, WeeklyDistancePoint, PaceTrendPoint } from '../../utils/progress-stats'
import { colors, spacing, radius, shadows, typography } from '../../theme'

export default function ProgressScreen() {
  const plan = usePlanStore((s) => s.plan)
  const runs = useRunStore((s) => s.runs)

  const stats = useMemo(() => {
    if (!plan) return null
    return computeProgressStats(plan.weeks, runs, plan.startDate)
  }, [plan, runs])

  if (!stats || !stats.hasAnyRuns) {
    return (
      <View style={styles.empty}>
        <View style={styles.emptyIcon}>
          <Activity size={40} color={colors.textDisabled} strokeWidth={1.5} />
        </View>
        <Text style={styles.emptyTitle}>No runs logged yet</Text>
        <Text style={styles.emptyHint}>Log your first run to start seeing your progress.</Text>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Completion Rate + Streak */}
      <View style={styles.row}>
        <StatCard
          icon={<Award size={20} color={colors.accent} strokeWidth={2} />}
          label="Completion Rate"
          value={
            stats.completionRate !== null
              ? `${Math.round(stats.completionRate * 100)}%`
              : null
          }
          emptyText="Just getting started"
        />
        <StatCard
          icon={<Zap size={20} color={colors.warning} strokeWidth={2} />}
          label="Streak"
          value={stats.streakWeeks > 0 ? `${stats.streakWeeks}-week streak` : null}
          emptyText={stats.weeklyDistance.length === 0 ? '—' : 'Keep going!'}
        />
      </View>

      {/* Pace Trend */}
      {stats.paceTrend.length > 0 && (
        <Section icon={<TrendingUp size={18} color={colors.accent} strokeWidth={2} />} title="Pace Trend">
          <PaceTrendChart trend={stats.paceTrend} />
        </Section>
      )}

      {/* Weekly Distance */}
      {stats.weeklyDistance.length > 0 && (
        <Section icon={<Activity size={18} color={colors.accent} strokeWidth={2} />} title="Weekly Distance">
          {stats.weeklyDistance.map((w) => (
            <WeekRow key={w.weekId} week={w} />
          ))}
        </Section>
      )}

      {/* Lifetime totals */}
      <View style={[styles.row, { marginTop: spacing.sm }]}>
        <StatCard label="Total Runs" value={String(stats.totalRunsLogged)} />
        <StatCard label="All-Time Distance" value={`${stats.totalDistanceAllTimeKm.toFixed(1)} km`} />
      </View>
    </ScrollView>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        {icon}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {children}
    </View>
  )
}

function StatCard({
  label,
  value,
  icon,
  emptyText,
}: {
  label: string
  value: string | null
  icon?: React.ReactNode
  emptyText?: string
}) {
  return (
    <View style={styles.statCard}>
      {icon && <View style={styles.statIcon}>{icon}</View>}
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={value ? styles.statValue : styles.statEmpty}>
        {value ?? emptyText ?? '—'}
      </Text>
    </View>
  )
}

function WeekRow({ week }: { week: WeeklyDistancePoint }) {
  const pct = week.plannedKm > 0 ? Math.min(week.actualKm / week.plannedKm, 1) : 0
  const isSpecial = week.isRecoveryWeek || week.isTaperWeek

  return (
    <View style={styles.weekRow}>
      <View style={styles.weekMeta}>
        <Text style={styles.weekLabel}>{week.label}</Text>
        {isSpecial && (
          <View style={styles.weekBadge}>
            <Text style={styles.weekBadgeText}>
              {week.isRecoveryWeek ? 'RECOVERY' : 'TAPER'}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.weekBar}>
        <View style={[styles.weekBarFill, { flex: pct }]} />
        <View style={{ flex: 1 - pct }} />
      </View>
      <View style={styles.weekDistances}>
        <Text style={styles.weekActual}>{week.actualKm.toFixed(1)} km</Text>
        <Text style={styles.weekPlanned}>/ {week.plannedKm.toFixed(0)} km</Text>
      </View>
    </View>
  )
}

function PaceTrendChart({ trend }: { trend: PaceTrendPoint[] }) {
  const maxSec = Math.max(...trend.map((p) => p.paceSeconds))
  const minSec = Math.min(...trend.map((p) => p.paceSeconds))
  const range = maxSec - minSec || 1

  return (
    <View style={styles.paceChart}>
      {trend.map((point, i) => {
        const heightPct = (point.paceSeconds - minSec) / range
        // Taller bar = slower pace (higher seconds). We invert for visual: faster = taller.
        const barHeightPct = 1 - heightPct
        return (
          <View key={point.runId} style={styles.paceBarWrapper}>
            <View style={styles.paceBarTrack}>
              <View
                style={[
                  styles.paceBarFill,
                  { flex: barHeightPct > 0 ? barHeightPct : 0.02 },
                ]}
              />
              <View style={{ flex: 1 - (barHeightPct > 0 ? barHeightPct : 0.02) }} />
            </View>
            <Text style={styles.paceLabel}>{point.pacePerKm}</Text>
          </View>
        )
      })}
    </View>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    ...shadows.soft,
  },
  emptyTitle: { ...typography.h3, marginBottom: spacing.sm },
  emptyHint: { ...typography.body, textAlign: 'center' },

  row: { flexDirection: 'row', gap: spacing.sm },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadows.card,
  },
  statIcon: { marginBottom: spacing.xs },
  statLabel: { ...typography.label, marginBottom: spacing.xs },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.text, fontFamily: 'Nunito_700Bold' },
  statEmpty: { fontSize: 14, color: colors.textMuted, fontFamily: 'Nunito_400Regular' },

  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadows.card,
    gap: spacing.sm,
  },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs },
  sectionTitle: { ...typography.bodyStrong },

  weekRow: { gap: spacing.xs },
  weekMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  weekLabel: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' as const },
  weekBadge: {
    backgroundColor: colors.accentLight,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  weekBadgeText: { fontSize: 9, fontWeight: '700' as const, color: colors.accent, letterSpacing: 0.6, fontFamily: 'Nunito_700Bold' },
  weekBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.borderLight,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  weekBarFill: { backgroundColor: colors.accent, borderRadius: 3 },
  weekDistances: { flexDirection: 'row', gap: spacing.xs, alignItems: 'baseline' },
  weekActual: { fontSize: 14, fontWeight: '700' as const, color: colors.text, fontFamily: 'Nunito_700Bold' },
  weekPlanned: { ...typography.caption },

  paceChart: { flexDirection: 'row', gap: 6, height: 80, alignItems: 'flex-end' },
  paceBarWrapper: { flex: 1, alignItems: 'center', gap: 4 },
  paceBarTrack: { flex: 1, width: '100%', flexDirection: 'column' },
  paceBarFill: { backgroundColor: colors.accent, borderRadius: 3, width: '100%' },
  paceLabel: { fontSize: 9, color: colors.textMuted, fontFamily: 'Nunito_400Regular', textAlign: 'center' },
})
