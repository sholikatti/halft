import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform, TextInput } from 'react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography } from '../../theme'

interface Props {
  onNext: (dateStr: string) => void
}

const MIN_WEEKS = 10
const MIN_DATE = new Date(Date.now() + MIN_WEEKS * 7 * 24 * 60 * 60 * 1000)

function toDateString(d: Date) {
  return d.toISOString().split('T')[0]
}

export default function StepRaceDateScreen({ onNext }: Props) {
  const { saveAnswer } = useOnboardingStore()
  const [dateStr, setDateStr] = useState(toDateString(new Date(MIN_DATE.getTime() + 10 * 7 * 24 * 60 * 60 * 1000)))
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = () => {
    const selected = new Date(dateStr)
    if (isNaN(selected.getTime()) || selected < MIN_DATE) {
      setError(`Your race date must be at least ${MIN_WEEKS} weeks away for a safe plan.`)
      return
    }
    setError(null)
    saveAnswer('goalRaceDate', dateStr)
    onNext(dateStr)
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.question}>When is your race?</Text>
        <Text style={styles.hint}>
          Pick the date of your goal half-marathon. We need at least {MIN_WEEKS} weeks to build a safe plan.
        </Text>

        {error && <Text style={styles.error}>{error}</Text>}

        {Platform.OS === 'web' ? (
          // @ts-ignore — input type="date" is valid HTML but not in RN types
          <input
            type="date"
            value={dateStr}
            min={toDateString(MIN_DATE)}
            onChange={(e: any) => setDateStr(e.target.value)}
            style={{
              fontSize: 16,
              padding: 14,
              borderRadius: radius.sm,
              border: `1.5px solid ${colors.border}`,
              marginBottom: spacing.sm,
              width: '100%',
              outline: 'none',
              color: colors.text,
              backgroundColor: colors.surface,
            }}
          />
        ) : (
          <TextInput
            style={styles.textInput}
            value={dateStr}
            onChangeText={setDateStr}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.textDisabled}
            keyboardType="numeric"
          />
        )}

        <TouchableOpacity style={styles.button} onPress={handleConfirm}>
          <Text style={styles.buttonText}>Build My Plan</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  inner: { width: '100%', maxWidth: 400, paddingHorizontal: spacing.lg },
  question: { ...typography.h2, textAlign: 'center', marginBottom: spacing.sm },
  hint: { ...typography.body, textAlign: 'center', marginBottom: spacing.lg },
  error: { color: colors.danger, fontSize: 14, marginBottom: spacing.sm, backgroundColor: '#FFEBEE', padding: spacing.sm + 4, borderRadius: radius.sm },
  textInput: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  button: { backgroundColor: colors.accent, padding: 18, borderRadius: radius.md, alignItems: 'center', marginTop: spacing.lg },
  buttonText: { color: colors.background, fontSize: 17, fontWeight: '700' },
})
