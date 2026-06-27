import React, { useState } from 'react'

function kmAndMiles(km: number) {
  return `${km} km (${(km * 0.621371).toFixed(1)} mi)`
}
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from 'react-native'
import { usePlanStore } from '../../store/plan-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography } from '../../theme'

interface Props {
  sessionId: string
  onBack: () => void
}

export default function SessionDetailScreen({ sessionId, onBack }: Props) {
  const { plan, updateSession } = usePlanStore()
  const session = plan?.weeks.flatMap((w) => w.sessions).find((s) => s.sessionId === sessionId)
  const [working, setWorking] = useState(false)

  if (!session) return null

  const isPending = session.descriptionStatus === 'PENDING'
  const isIncomplete = session.completionStatus === 'INCOMPLETE'
  const isAutoComplete = session.completionStatus === 'COMPLETE_AUTO'
  const isManualComplete = session.completionStatus === 'COMPLETE_MANUAL'
  const isSkipped = session.completionStatus === 'SKIPPED'

  async function handleCompletion(status: 'COMPLETE_MANUAL' | 'SKIPPED' | 'INCOMPLETE') {
    setWorking(true)
    try {
      await api.patch(`/sessions/${sessionId}/completion`, { status })
      updateSession(sessionId, { completionStatus: status })
    } catch (e: any) {
      Alert.alert('Error', e.message ?? 'Could not update session.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity onPress={onBack}>
        <Text style={styles.back}>‹ Week</Text>
      </TouchableOpacity>

      <Text style={styles.type}>{session.sessionType.replace('_', ' ')}</Text>
      <Text style={styles.title}>{session.title}</Text>

      <View style={styles.stats}>
        {session.targetDurationMinutes && (
          <View style={styles.stat}>
            <Text style={styles.statValue}>{session.targetDurationMinutes}</Text>
            <Text style={styles.statLabel}>minutes</Text>
          </View>
        )}
        {session.targetDistanceKm && (
          <View style={styles.stat}>
            <Text style={styles.statValue}>{kmAndMiles(session.targetDistanceKm)}</Text>
            <Text style={styles.statLabel}>distance</Text>
          </View>
        )}
        {session.difficultyLabel && (
          <View style={styles.stat}>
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
            {working
              ? <ActivityIndicator size="small" color={colors.background} />
              : <Text style={styles.doneButtonText}>Mark as Done</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.skipButton, working && styles.buttonDisabled]}
            onPress={() => handleCompletion('SKIPPED')}
            disabled={working}
          >
            <Text style={styles.skipButtonText}>Skip</Text>
          </TouchableOpacity>
        </View>
      )}

      {isAutoComplete && (
        <View style={styles.autoCompleteBanner}>
          <Text style={styles.autoCompleteText}>✓ Auto-completed via logged run</Text>
          {session.linkedRunId && (
            <Text style={styles.autoCompleteHint}>A run you logged was matched to this session.</Text>
          )}
        </View>
      )}

      {isManualComplete && (
        <View style={styles.manualCompleteBanner}>
          <Text style={styles.manualCompleteText}>✓ Marked as done</Text>
          <TouchableOpacity onPress={() => handleCompletion('INCOMPLETE')} disabled={working}>
            <Text style={styles.undoText}>Undo</Text>
          </TouchableOpacity>
        </View>
      )}

      {isSkipped && (
        <View style={styles.skippedBanner}>
          <Text style={styles.skippedText}>Skipped</Text>
          <TouchableOpacity onPress={() => handleCompletion('INCOMPLETE')} disabled={working}>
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
              <Text style={styles.body}>{session.coachingTip}</Text>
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
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg },
  back: { fontSize: 17, color: colors.accent, marginBottom: spacing.lg },
  type: { ...typography.label, marginBottom: spacing.xs },
  title: { ...typography.h1, marginBottom: spacing.lg },
  stats: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.xl },
  stat: { alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700', color: colors.accent },
  statLabel: { ...typography.caption, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  doneButton: { flex: 1, backgroundColor: colors.accent, padding: 14, borderRadius: radius.md, alignItems: 'center' },
  doneButtonText: { color: colors.background, fontWeight: '700', fontSize: 16 },
  skipButton: { flex: 1, borderWidth: 1.5, borderColor: colors.border, padding: 14, borderRadius: radius.md, alignItems: 'center' },
  skipButtonText: { color: colors.textSecondary, fontWeight: '600', fontSize: 16 },
  buttonDisabled: { opacity: 0.5 },
  autoCompleteBanner: { backgroundColor: colors.successLight, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, borderLeftWidth: 3, borderLeftColor: colors.success },
  autoCompleteText: { fontSize: 15, fontWeight: '700', color: '#2E7D32' },
  autoCompleteHint: { fontSize: 13, color: colors.success, marginTop: spacing.xs },
  manualCompleteBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.successLight, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, borderLeftWidth: 3, borderLeftColor: colors.success },
  manualCompleteText: { fontSize: 15, fontWeight: '700', color: '#2E7D32' },
  skippedBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md, marginBottom: spacing.lg, borderLeftWidth: 3, borderLeftColor: colors.border },
  skippedText: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  undoText: { fontSize: 14, color: colors.accent, fontWeight: '600' },
  section: { marginBottom: spacing.lg },
  sectionTitle: { ...typography.bodyStrong, marginBottom: spacing.sm },
  body: { ...typography.body },
  tipBox: { backgroundColor: colors.accentLight, padding: spacing.md, borderRadius: radius.md },
  tipLabel: { ...typography.label, color: colors.accent, marginBottom: spacing.sm },
  pendingBox: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.md },
  pendingText: { fontSize: 15, color: colors.textSecondary },
  exerciseRow: { paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  exerciseName: { ...typography.bodyStrong },
  exerciseSets: { fontSize: 14, color: colors.accent, marginTop: 2 },
  exerciseNotes: { ...typography.caption, marginTop: spacing.xs, fontStyle: 'italic' },
})
