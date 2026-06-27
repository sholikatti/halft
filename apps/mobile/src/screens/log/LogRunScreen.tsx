import React, { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import { X, CheckCircle2 } from 'lucide-react-native'
import { api } from '../../services/api-client'
import { useRunStore, LoggedRun } from '../../store/run-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface Props {
  onCancel: () => void
  onSaved: () => void
}

type EffortLabel = 'EASY' | 'MODERATE' | 'HARD'
const EFFORTS: EffortLabel[] = ['EASY', 'MODERATE', 'HARD']

const EFFORT_COLORS: Record<EffortLabel, string> = {
  EASY: colors.success,
  MODERATE: colors.warning,
  HARD: colors.danger,
}

function todayString() {
  return new Date().toISOString().split('T')[0]
}

export default function LogRunScreen({ onCancel, onSaved }: Props) {
  const { addRun } = useRunStore()
  const [date, setDate] = useState(todayString())
  const [distanceKm, setDistanceKm] = useState('')
  const [durationMinutes, setDurationMinutes] = useState('')
  const [effort, setEffort] = useState<EffortLabel | null>(null)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    const dist = parseFloat(distanceKm)
    const dur = parseInt(durationMinutes, 10)

    if (!date) return Alert.alert('Missing date', 'Please enter a date.')
    if (!dist || isNaN(dist)) return Alert.alert('Missing distance', 'Please enter a valid distance.')
    if (!dur || isNaN(dur)) return Alert.alert('Missing duration', 'Please enter a valid duration.')

    setSaving(true)
    try {
      const result = await api.post<any>('/runs', {
        date,
        distance_km: dist,
        duration_minutes: dur,
        ...(effort ? { effort_label: effort } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      })

      const run: LoggedRun = {
        runId: result.run_id,
        date: result.date,
        distanceKm: result.distance_km,
        distanceMiles: result.distance_miles,
        durationMinutes: result.duration_minutes,
        pacePerKm: result.pace_per_km,
        pacePerMile: result.pace_per_mile,
        effortLabel: result.effort_label,
        notes: result.notes,
        linkedSessionId: result.auto_marked_session?.session_id ?? null,
      }
      addRun(run)
      onSaved()
    } catch (e: any) {
      const msg = e.code === 'INVALID_RUN_DATE'
        ? 'Run date cannot be in the future.'
        : e.code === 'INVALID_DISTANCE'
        ? 'Distance must be between 0 and 200 km.'
        : e.code === 'INVALID_DURATION'
        ? 'Duration must be between 0 and 1440 minutes.'
        : e.message ?? 'Could not save run.'
      Alert.alert('Error', msg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.topRow}>
        <Text style={styles.title}>Log a Run</Text>
        <TouchableOpacity style={styles.cancelBtn} onPress={onCancel} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <X size={20} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>
      </View>

      <View style={styles.formCard}>
        <Text style={styles.fieldLabel}>Date</Text>
        <TextInput
          style={styles.input}
          value={date}
          onChangeText={setDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.textDisabled}
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
        />

        <View style={styles.divider} />

        <Text style={styles.fieldLabel}>Distance (km)</Text>
        <TextInput
          style={styles.input}
          value={distanceKm}
          onChangeText={setDistanceKm}
          placeholder="e.g. 8.5"
          placeholderTextColor={colors.textDisabled}
          keyboardType="decimal-pad"
        />

        <View style={styles.divider} />

        <Text style={styles.fieldLabel}>Duration (minutes)</Text>
        <TextInput
          style={styles.input}
          value={durationMinutes}
          onChangeText={setDurationMinutes}
          placeholder="e.g. 55"
          placeholderTextColor={colors.textDisabled}
          keyboardType="number-pad"
        />
      </View>

      <Text style={styles.sectionLabel}>How hard was it?</Text>
      <View style={styles.effortRow}>
        {EFFORTS.map((e) => {
          const active = effort === e
          const effortColor = EFFORT_COLORS[e]
          return (
            <TouchableOpacity
              key={e}
              style={[styles.chip, active && { backgroundColor: effortColor + '18', borderColor: effortColor }]}
              onPress={() => setEffort(effort === e ? null : e)}
            >
              <Text style={[styles.chipText, active && { color: effortColor }]}>{e}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <Text style={styles.sectionLabel}>Notes <Text style={styles.optional}>(optional)</Text></Text>
      <View style={styles.notesCard}>
        <TextInput
          style={styles.notesInput}
          value={notes}
          onChangeText={setNotes}
          placeholder="How did it feel?"
          placeholderTextColor={colors.textDisabled}
          multiline
          numberOfLines={3}
        />
      </View>

      <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
        {saving ? (
          <ActivityIndicator color={colors.surface} />
        ) : (
          <>
            <CheckCircle2 size={18} color={colors.surface} strokeWidth={2} />
            <Text style={styles.saveButtonText}>Save Run</Text>
          </>
        )}
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xl },
  title: { ...typography.h2 },
  cancelBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  fieldLabel: { ...typography.label, marginBottom: spacing.xs, marginTop: spacing.xs },
  input: {
    paddingVertical: spacing.sm + 2,
    fontSize: 16,
    color: colors.text,
    fontFamily: 'Nunito_400Regular',
    backgroundColor: 'transparent',
  },
  divider: { height: 1, backgroundColor: colors.borderLight, marginVertical: spacing.xs },
  sectionLabel: { ...typography.label, marginBottom: spacing.sm },
  optional: { fontStyle: 'italic', textTransform: 'none', letterSpacing: 0, color: colors.textDisabled },
  effortRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.surface,
    ...shadows.soft,
  },
  chipText: { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: 'Nunito_700Bold' },
  notesCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
    ...shadows.soft,
  },
  notesInput: { height: 80, textAlignVertical: 'top', fontSize: 16, color: colors.text, fontFamily: 'Nunito_400Regular' },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.accent,
    padding: 18,
    borderRadius: radius.md,
    ...shadows.soft,
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { color: colors.surface, fontSize: 17, fontWeight: '700', fontFamily: 'Nunito_700Bold' },
})
