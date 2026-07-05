import React, { useState } from 'react'
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, Alert, Modal, Pressable } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, CheckCircle2, SkipForward, RotateCcw, X } from 'lucide-react-native'
import { usePlanStore, SkipReason } from '../../store/plan-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography, shadows } from '../../theme'

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}

const SKIP_REASON_OPTIONS: { value: SkipReason; label: string }[] = [
  { value: 'BUSY', label: 'Busy' },
  { value: 'FATIGUED', label: 'Tired' },
  { value: 'MINOR_PAIN', label: 'Minor ache or pain' },
  { value: 'NOT_MOTIVATED', label: 'Not feeling it' },
]

const SKIP_REASON_LABELS: Record<SkipReason, string> = {
  BUSY: 'Busy',
  FATIGUED: 'Tired',
  MINOR_PAIN: 'Minor ache or pain',
  NOT_MOTIVATED: 'Not feeling it',
}

interface Props {
  sessionId: string
  onBack: () => void
}

export default function SessionDetailScreen({ sessionId, onBack }: Props) {
  const { plan, updateSession } = usePlanStore()
  const insets = useSafeAreaInsets()
  const session = plan?.weeks.flatMap((w) => w.sessions).find((s) => s.sessionId === sessionId)
  const [working, setWorking] = useState(false)
  const [showSkipPicker, setShowSkipPicker] = useState(false)

  if (!session) return null

  const isPending = session.descriptionStatus === 'PENDING'
  const isIncomplete = session.completionStatus === 'INCOMPLETE'
  const isAutoComplete = session.completionStatus === 'COMPLETE_AUTO'
  const isManualComplete = session.completionStatus === 'COMPLETE_MANUAL'
  const isSkipped = session.completionStatus === 'SKIPPED'

  async function handleCompletion(status: 'COMPLETE_MANUAL' | 'INCOMPLETE') {
    setWorking(true)
    try {
      await api.patch(`/sessions/${sessionId}/completion`, { status })
      updateSession(sessionId, { completionStatus: status, skipReason: null })
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not update session.')
    } finally {
      setWorking(false)
    }
  }

  async function handleSkip(reason: SkipReason | null) {
    setShowSkipPicker(false)
    setWorking(true)
    try {
      const body: { status: 'SKIPPED'; skip_reason?: SkipReason } = { status: 'SKIPPED' }
      if (reason) body.skip_reason = reason
      const data = await api.patch<any>(`/sessions/${sessionId}/completion`, body)
      updateSession(sessionId, { completionStatus: 'SKIPPED', skipReason: reason })

      if (data?.triggered_adjustment?.explanation) {
        Alert.alert('Your plan just adjusted', data.triggered_adjustment.explanation)
      }
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not update session.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.md }]}>
      <TouchableOpacity style={styles.backRow} onPress={onBack}>
        <ChevronLeft size={18} color={colors.accent} strokeWidth={2} />
        <Text style={styles.back}>Week</Text>
      </TouchableOpacity>

      <Text style={styles.type}>{session.sessionType.replace(/_/g, ' ')}</Text>
      <Text style={styles.title}>{session.title}</Text>

      <View style={styles.stats}>
        {session.targetDurationMinutes && (
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{session.targetDurationMinutes}</Text>
            <Text style={styles.statLabel}>minutes</Text>
          </View>
        )}
        {session.targetDistanceKm && (
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{kmAndMiles(session.targetDistanceKm)}</Text>
            <Text style={styles.statLabel}>distance</Text>
          </View>
        )}
        {session.difficultyLabel && (
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{session.difficultyLabel}</Text>
            <Text style={styles.statLabel}>effort</Text>
          </View>
        )}
      </View>

      {isIncomplete && (
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.doneButton, working && styles.buttonDisabled]}
            onPress={() => handleCompletion('COMPLETE_MANUAL')}
            disabled={working}
          >
            {working ? (
              <ActivityIndicator size="small" color={colors.surface} />
            ) : (
              <>
                <CheckCircle2 size={18} color={colors.surface} strokeWidth={2} />
                <Text style={styles.doneButtonText}>Mark as Done</Text>
              </>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.skipButton, working && styles.buttonDisabled]}
            onPress={() => setShowSkipPicker(true)}
            disabled={working}
          >
            <SkipForward size={16} color={colors.textSecondary} strokeWidth={1.8} />
            <Text style={styles.skipButtonText}>Skip</Text>
          </TouchableOpacity>
        </View>
      )}

      {isAutoComplete && (
        <View style={styles.autoCompleteBanner}>
          <CheckCircle2 size={18} color={colors.success} strokeWidth={2} />
          <View style={{ flex: 1 }}>
            <Text style={styles.autoCompleteText}>Auto-completed via logged run</Text>
            {session.linkedRunId && (
              <Text style={styles.autoCompleteHint}>A run you logged was matched to this session.</Text>
            )}
          </View>
        </View>
      )}

      {isManualComplete && (
        <View style={styles.manualCompleteBanner}>
          <CheckCircle2 size={18} color={colors.success} strokeWidth={2} />
          <Text style={styles.manualCompleteText}>Marked as done</Text>
          <TouchableOpacity style={styles.undoBtn} onPress={() => handleCompletion('INCOMPLETE')} disabled={working}>
            <RotateCcw size={14} color={colors.accent} strokeWidth={2} />
            <Text style={styles.undoText}>Undo</Text>
          </TouchableOpacity>
        </View>
      )}

      {isSkipped && (
        <View style={styles.skippedBanner}>
          <SkipForward size={16} color={colors.textMuted} strokeWidth={1.8} />
          <Text style={styles.skippedText}>
            Skipped{session.skipReason ? ` · ${SKIP_REASON_LABELS[session.skipReason]}` : ''}
          </Text>
          <TouchableOpacity style={styles.undoBtn} onPress={() => handleCompletion('INCOMPLETE')} disabled={working}>
            <RotateCcw size={14} color={colors.accent} strokeWidth={2} />
            <Text style={styles.undoText}>Undo</Text>
          </TouchableOpacity>
        </View>
      )}

      {isPending ? (
        <View style={styles.pendingBox}>
          <ActivityIndicator size="small" color={colors.accent} />
          <Text style={styles.pendingText}>Your coach is writing your session notes…</Text>
        </View>
      ) : (
        <>
          {session.description && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About this session</Text>
              <Text style={styles.body}>{session.description}</Text>
            </View>
          )}
          {session.coachingTip && (
            <View style={[styles.section, styles.tipBox]}>
              <Text style={styles.tipLabel}>Coach's tip</Text>
              <Text style={[styles.body, styles.tipBody]}>{session.coachingTip}</Text>
            </View>
          )}
        </>
      )}

      {session.exercises && session.exercises.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exercises</Text>
          {session.exercises.map((ex, i) => (
            <View key={i} style={styles.exerciseRow}>
              <Text style={styles.exerciseName}>{ex.name}</Text>
              <Text style={styles.exerciseSets}>{ex.sets} × {ex.reps}</Text>
              {ex.notes && <Text style={styles.exerciseNotes}>{ex.notes}</Text>}
            </View>
          ))}
        </View>
      )}
    </ScrollView>

    <Modal visible={showSkipPicker} transparent animationType="fade" onRequestClose={() => setShowSkipPicker(false)}>
      <Pressable style={styles.skipBackdrop} onPress={() => setShowSkipPicker(false)}>
        <Pressable style={styles.skipCard} onPress={(e) => e.stopPropagation()}>
          <View style={styles.skipCardHeader}>
            <Text style={styles.skipCardTitle}>Why are you skipping?</Text>
            <TouchableOpacity onPress={() => setShowSkipPicker(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color={colors.textMuted} strokeWidth={2} />
            </TouchableOpacity>
          </View>
          <Text style={styles.skipCardSubtitle}>Totally optional — this just helps your coach respond well.</Text>

          {SKIP_REASON_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={styles.skipOption}
              onPress={() => handleSkip(option.value)}
              disabled={working}
            >
              <Text style={styles.skipOptionText}>{option.label}</Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.skipWithoutReasonBtn}
            onPress={() => handleSkip(null)}
            disabled={working}
          >
            <Text style={styles.skipWithoutReasonText}>Skip without saying</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.xl },
  back: { fontSize: 16, color: colors.accent, fontFamily: 'Nunito_600SemiBold' },
  type: { ...typography.label, marginBottom: spacing.xs },
  title: { ...typography.h1, marginBottom: spacing.lg },
  stats: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xl, flexWrap: 'wrap' },
  statCard: {
    flex: 1,
    minWidth: 80,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    ...shadows.soft,
  },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.accent, fontFamily: 'Nunito_700Bold' },
  statLabel: { ...typography.caption, marginTop: 4 },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  doneButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    padding: 16,
    borderRadius: radius.md,
    ...shadows.soft,
  },
  doneButtonText: { color: colors.surface, fontWeight: '700', fontSize: 16, fontFamily: 'Nunito_700Bold' },
  skipButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    padding: 16,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  skipButtonText: { color: colors.textSecondary, fontWeight: '600', fontSize: 16, fontFamily: 'Nunito_600SemiBold' },
  buttonDisabled: { opacity: 0.5 },
  autoCompleteBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.successLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.success,
  },
  autoCompleteText: { fontSize: 15, fontWeight: '700', color: colors.success, fontFamily: 'Nunito_700Bold' },
  autoCompleteHint: { fontSize: 13, color: colors.success, marginTop: spacing.xs, fontFamily: 'Nunito_400Regular' },
  manualCompleteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.success,
  },
  manualCompleteText: { fontSize: 15, fontWeight: '700', color: colors.success, fontFamily: 'Nunito_700Bold', flex: 1 },
  skippedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    borderLeftWidth: 3,
    borderLeftColor: colors.border,
    ...shadows.soft,
  },
  skippedText: { fontSize: 15, fontWeight: '600', color: colors.textMuted, fontFamily: 'Nunito_600SemiBold', flex: 1 },
  undoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  undoText: { fontSize: 14, color: colors.accent, fontWeight: '600', fontFamily: 'Nunito_600SemiBold' },
  section: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.bodyStrong, marginBottom: spacing.sm },
  body: { ...typography.body },
  tipBox: {
    backgroundColor: colors.accentLight,
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  tipLabel: { ...typography.label, color: colors.accent, marginBottom: spacing.sm },
  tipBody: { color: colors.text },
  pendingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    ...shadows.soft,
  },
  pendingText: { fontSize: 15, color: colors.textSecondary, fontFamily: 'Nunito_400Regular' },
  exerciseRow: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  exerciseName: { ...typography.bodyStrong },
  exerciseSets: { fontSize: 14, color: colors.accent, marginTop: 2, fontFamily: 'Nunito_600SemiBold' },
  exerciseNotes: { ...typography.caption, marginTop: spacing.xs, fontStyle: 'italic' },
  skipBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  skipCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 360,
    ...shadows.card,
  },
  skipCardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  skipCardTitle: { ...typography.h3, fontSize: 18 },
  skipCardSubtitle: { ...typography.caption, marginBottom: spacing.md },
  skipOption: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  skipOptionText: { ...typography.bodyStrong, fontWeight: '500' },
  skipWithoutReasonBtn: {
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  skipWithoutReasonText: { fontSize: 14, color: colors.textMuted, fontFamily: 'Nunito_600SemiBold' },
})
