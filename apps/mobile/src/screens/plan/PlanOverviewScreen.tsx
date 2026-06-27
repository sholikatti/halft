import React, { useEffect, useCallback, useState } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, StyleSheet, Alert, Platform } from 'react-native'
import { ChevronRight, Info, Flag, CalendarDays, Check, X } from 'lucide-react-native'
import { usePlanStore, TrainingWeek } from '../../store/plan-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography, shadows } from '../../theme'

// Always computed from actual dates — never relies on the stored totalWeeks snapshot
function computeWeeks(startDate: string, raceDate: string) {
  return Math.round(
    (new Date(raceDate).getTime() - new Date(startDate).getTime()) /
    (7 * 24 * 60 * 60 * 1000)
  )
}

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}

function minRaceDate() {
  const d = new Date(Date.now() + 10 * 7 * 24 * 60 * 60 * 1000)
  return d.toISOString().split('T')[0]
}

interface Props {
  onSelectWeek: (weekId: string) => void
}

const POLL_INTERVAL_MS = 3000

export default function PlanOverviewScreen({ onSelectWeek }: Props) {
  const { plan, isLoading, error, setPlan, clearPlan, setLoading, setError } = usePlanStore()
  const [editingDate, setEditingDate] = useState(false)
  const [pendingDate, setPendingDate] = useState('')
  const [updating, setUpdating] = useState(false)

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

  function openDateEditor() {
    setPendingDate(plan?.raceDate ?? '')
    setEditingDate(true)
  }

  function cancelDateEdit() {
    setEditingDate(false)
    setPendingDate('')
  }

  async function confirmDateChange() {
    if (!pendingDate || pendingDate === plan?.raceDate) {
      cancelDateEdit()
      return
    }

    // Alert.alert maps to window.confirm on web with unreliable button ordering;
    // use window.confirm directly on web for a reliable OK/Cancel prompt.
    const confirmed = Platform.OS === 'web'
      ? (window as any).confirm(
          'This will regenerate your training plan from scratch. Your session history will be archived. Continue?'
        )
      : await new Promise<boolean>((resolve) =>
          Alert.alert(
            'Change race date?',
            'This will regenerate your training plan from scratch. Your session history will be archived.',
            [
              { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
              { text: 'Regenerate Plan', style: 'destructive', onPress: () => resolve(true) },
            ]
          )
        )

    if (!confirmed) {
      cancelDateEdit()
      return
    }

    setEditingDate(false)
    setUpdating(true)
    clearPlan()
    try {
      const data = await api.patch<any>('/plans/current/race-date', { race_date: pendingDate })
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
          })),
        })),
      })
    } catch (e: any) {
      const msg = e.code === 'INVALID_RACE_DATE'
        ? 'Race date must be at least 10 weeks from today.'
        : e.message ?? 'Could not update race date.'
      Alert.alert('Error', msg)
      fetchPlan()
    } finally {
      setUpdating(false)
    }
  }

  if ((isLoading && !plan) || updating) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
        {updating && <Text style={styles.updatingText}>Building your new plan…</Text>}
      </View>
    )
  }

  if (error) {
    return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>
  }

  if (!plan) return null

  const isGenerating = plan.status === 'GENERATING'
  const totalWeeks = computeWeeks(plan.startDate, plan.raceDate)

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Training Plan</Text>
        <View style={styles.metaRow}>
          <Text style={styles.weeksText}>{totalWeeks} weeks</Text>

          {editingDate ? (
            <View style={styles.dateEditor}>
              <CalendarDays size={13} color={colors.accent} strokeWidth={2} />
              {Platform.OS === 'web' ? (
                // @ts-ignore
                <input
                  type="date"
                  value={pendingDate}
                  min={minRaceDate()}
                  onChange={(e: any) => setPendingDate(e.target.value)}
                  style={{
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontSize: 13,
                    fontFamily: 'Nunito_700Bold',
                    color: colors.accent,
                    cursor: 'pointer',
                  }}
                />
              ) : (
                <Text style={styles.dateEditorText}>{pendingDate}</Text>
              )}
              <TouchableOpacity onPress={confirmDateChange} style={styles.dateIconBtn}>
                <Check size={14} color={colors.accent} strokeWidth={2.5} />
              </TouchableOpacity>
              <TouchableOpacity onPress={cancelDateEdit} style={styles.dateIconBtn}>
                <X size={14} color={colors.textMuted} strokeWidth={2.5} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.racePill} onPress={openDateEditor}>
              <Flag size={11} color={colors.surface} strokeWidth={2.5} />
              <Text style={styles.racePillText}>Race {plan.raceDate}</Text>
              <CalendarDays size={11} color={colors.surface} strokeWidth={2} style={{ opacity: 0.75 }} />
            </TouchableOpacity>
          )}
        </View>

        {isGenerating && (
          <View style={styles.noticeBanner}>
            <ActivityIndicator size="small" color={colors.accent} />
            <Text style={styles.noticeText}>Adding coaching tips…</Text>
          </View>
        )}
        {plan.qualitySessionsExcluded && plan.qualityExclusionReason && (
          <View style={styles.noticeBanner}>
            <Info size={16} color={colors.accent} strokeWidth={1.8} style={{ marginTop: 2 }} />
            <Text style={[styles.noticeText, styles.noticeTextBlock]}>{plan.qualityExclusionReason}</Text>
          </View>
        )}
      </View>

      <FlatList
        data={plan.weeks}
        keyExtractor={(item) => item.weekId}
        renderItem={({ item }) => <WeekRow week={item} onPress={() => onSelectWeek(item.weekId)} />}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.motivational}>You've got this. One week at a time.</Text>
        }
      />
    </View>
  )
}

function WeekRow({ week, onPress }: { week: TrainingWeek; onPress: () => void }) {
  const label = week.isRaceWeek ? 'Race Week' : week.isRecoveryWeek ? 'Recovery' : week.isTaperWeek ? 'Taper' : `Week ${week.weekNumber}`
  const sessionCount = week.sessions.filter((s) => s.sessionType !== 'REST').length
  const summary = week.completionSummary
  const completed = summary?.completed_sessions ?? 0
  const active = summary?.active_sessions ?? sessionCount
  const progressPct = active > 0 ? completed / active : 0
  const isInProgress = completed > 0 && completed < active

  return (
    <TouchableOpacity style={[styles.weekRow, isInProgress && styles.weekRowInProgress]} onPress={onPress}>
      {isInProgress && <View style={styles.weekAccentBar} />}
      <View style={styles.weekMain}>
        <View style={styles.weekTitleRow}>
          <Text style={[styles.weekLabel, isInProgress && styles.weekLabelActive]}>{label}</Text>
          {summary && (
            <Text style={[styles.progressFraction, isInProgress && styles.progressFractionActive]}>
              {completed}/{active}
            </Text>
          )}
        </View>
        <Text style={styles.weekMeta}>{sessionCount} sessions · {kmAndMiles(week.totalDistanceKm)}</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: progressPct > 0 ? `${Math.round(progressPct * 100)}%` as any : 0 }]} />
        </View>
      </View>
      <ChevronRight size={18} color={colors.textDisabled} strokeWidth={1.8} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  updatingText: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: colors.text,
    fontFamily: 'Nunito_700Bold',
    lineHeight: 42,
    marginBottom: spacing.sm,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  weeksText: { ...typography.body, color: colors.textMuted, fontSize: 15 },
  racePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  racePillText: { color: colors.surface, fontSize: 12, fontWeight: '700', fontFamily: 'Nunito_700Bold' },
  dateEditor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  dateEditorText: { fontSize: 13, color: colors.accent, fontFamily: 'Nunito_700Bold' },
  dateIconBtn: { padding: 2 },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    backgroundColor: colors.accentLight,
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  noticeText: { fontSize: 14, color: colors.accent, fontFamily: 'Nunito_600SemiBold' },
  noticeTextBlock: { flex: 1, lineHeight: 20 },
  motivational: {
    fontStyle: 'italic',
    fontSize: 14,
    color: colors.textMuted,
    fontFamily: 'Nunito_400Regular',
    textAlign: 'center',
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  list: { padding: spacing.md, gap: spacing.sm },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: spacing.md + 4,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.sm,
    overflow: 'hidden',
    ...shadows.card,
  },
  weekRowInProgress: {},
  weekAccentBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: colors.accent,
  },
  weekMain: { flex: 1 },
  weekTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  weekLabel: { ...typography.bodyStrong, fontSize: 16 },
  weekLabelActive: { color: colors.accent },
  weekMeta: { ...typography.caption, marginBottom: spacing.sm },
  progressTrack: { height: 6, backgroundColor: colors.borderLight, borderRadius: 3, overflow: 'hidden' },
  progressBar: { height: '100%', backgroundColor: colors.accent, borderRadius: 3 },
  progressFraction: { fontSize: 12, fontWeight: '700', color: colors.textMuted, fontFamily: 'Nunito_700Bold' },
  progressFractionActive: { color: colors.accent },
  error: { color: colors.danger, fontSize: 15 },
})
