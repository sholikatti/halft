import React, { useEffect, useCallback } from 'react'

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { usePlanStore, TrainingWeek } from '../../store/plan-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography } from '../../theme'

interface Props {
  onSelectWeek: (weekId: string) => void
}

const POLL_INTERVAL_MS = 3000

export default function PlanOverviewScreen({ onSelectWeek }: Props) {
  const { plan, isLoading, error, setPlan, setLoading, setError } = usePlanStore()

  const fetchPlan = useCallback(async () => {
    try {
      const data = await api.get<any>('/plans/current')
      setPlan({
        planId: data.plan_id,
        status: data.status,
        totalWeeks: data.total_weeks,
        startDate: data.start_date,
        raceDate: data.race_date,
        qualitySessionsExcluded: data.quality_sessions_excluded ?? false,
        qualityExclusionReason: data.quality_exclusion_reason ?? null,
        weeks: data.weeks.map((w: any) => ({
          weekId: w.week_id,
          weekNumber: w.week_number,
          startDate: w.start_date,
          endDate: w.end_date,
          totalDistanceKm: w.total_distance_km,
          isRecoveryWeek: w.is_recovery_week,
          isTaperWeek: w.is_taper_week,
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
          })),
        })),
      })
    } catch (e: any) {
      setError(e.message)
    }
  }, [setPlan, setError])

  useEffect(() => {
    setLoading(true)
    fetchPlan().finally(() => setLoading(false))
  }, [fetchPlan, setLoading])

  useEffect(() => {
    if (!plan || plan.status === 'ACTIVE') return
    const id = setInterval(fetchPlan, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [plan, fetchPlan])

  if (isLoading && !plan) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.accent} /></View>
  }

  if (error) {
    return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>
  }

  if (!plan) return null

  const isGenerating = plan.status === 'GENERATING'

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Training Plan</Text>
        <Text style={styles.subtitle}>
          {plan.totalWeeks} weeks · Race: {plan.raceDate}
        </Text>
        {isGenerating && (
          <View style={styles.generatingBanner}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.generatingText}>Adding coaching tips…</Text>
          </View>
        )}
        {plan.qualitySessionsExcluded && plan.qualityExclusionReason && (
          <View style={styles.generatingBanner}>
            <Text style={styles.generatingText}>{plan.qualityExclusionReason}</Text>
          </View>
        )}
      </View>
      <FlatList
        data={plan.weeks}
        keyExtractor={(item) => item.weekId}
        renderItem={({ item }) => <WeekRow week={item} onPress={() => onSelectWeek(item.weekId)} />}
        contentContainerStyle={styles.list}
      />
    </View>
  )
}

function WeekRow({ week, onPress }: { week: TrainingWeek; onPress: () => void }) {
  const label = week.isRecoveryWeek ? 'Recovery' : week.isTaperWeek ? 'Taper' : `Week ${week.weekNumber}`
  const sessionCount = week.sessions.filter((s) => s.sessionType !== 'REST').length
  const summary = week.completionSummary
  const completed = summary?.completed_sessions ?? 0
  const active = summary?.active_sessions ?? sessionCount
  const progressPct = active > 0 ? completed / active : 0

  return (
    <TouchableOpacity style={styles.weekRow} onPress={onPress}>
      <View style={styles.weekMain}>
        <Text style={styles.weekLabel}>{label}</Text>
        <Text style={styles.weekMeta}>{sessionCount} sessions · {kmAndMiles(week.totalDistanceKm)} running</Text>
        {summary && (
          <View style={styles.progressOuter}>
            <View style={[styles.progressFill, { width: `${Math.round(progressPct * 100)}%` as any }]} />
          </View>
        )}
      </View>
      {summary && <Text style={styles.progressLabel}>{completed}/{active}</Text>}
      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  title: { ...typography.h1 },
  subtitle: { ...typography.body, marginTop: spacing.xs },
  generatingBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, backgroundColor: colors.accentLight, padding: spacing.sm + 2, borderRadius: radius.sm },
  generatingText: { fontSize: 14, color: colors.accent },
  list: { padding: spacing.md },
  weekRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: spacing.sm, gap: spacing.sm },
  weekMain: { flex: 1 },
  weekLabel: { ...typography.bodyStrong },
  weekMeta: { ...typography.caption, marginTop: 2 },
  progressOuter: { height: 3, backgroundColor: colors.borderLight, borderRadius: 2, marginTop: spacing.sm, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.accent, borderRadius: 2 },
  progressLabel: { fontSize: 13, fontWeight: '600', color: colors.accent, minWidth: 30, textAlign: 'right' },
  chevron: { fontSize: 20, color: colors.textDisabled },
  error: { color: colors.danger, fontSize: 15 },
})
