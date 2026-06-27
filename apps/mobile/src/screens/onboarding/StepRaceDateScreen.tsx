import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Platform, TextInput } from 'react-native'
import { CalendarDays, AlertCircle } from 'lucide-react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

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
        <View style={styles.iconWrap}>
          <CalendarDays size={36} color={colors.accent} strokeWidth={1.5} />
        </View>
        <Text style={styles.question}>When is your race?</Text>
        <Text style={styles.hint}>
          Pick the date of your goal half-marathon. We need at least {MIN_WEEKS} weeks to build a safe plan.
        </Text>

        {error && (
          <View style={styles.errorBanner}>
            <AlertCircle size={16} color={colors.danger} strokeWidth={2} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.inputCard}>
          {Platform.OS === 'web' ? (
            // @ts-ignore — input type="date" is valid HTML but not in RN types
            <input
              type="date"
              value={dateStr}
              min={toDateString(MIN_DATE)}
              onChange={(e: any) => setDateStr(e.target.value)}
              style={{
                fontSize: 17,
                padding: 0,
                border: 'none',
                outline: 'none',
                color: colors.text,
                backgroundColor: 'transparent',
                fontFamily: 'Nunito_400Regular',
                width: '100%',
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
        </View>

        <TouchableOpacity style={styles.button} onPress={handleConfirm}>
          <Text style={styles.buttonText}>Build My Plan</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  inner: { width: '100%', maxWidth: 420, paddingHorizontal: spacing.lg, alignItems: 'center' },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  question: { ...typography.h2, textAlign: 'center', marginBottom: spacing.sm },
  hint: { ...typography.body, textAlign: 'center', marginBottom: spacing.lg, alignSelf: 'stretch' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.danger + '14',
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    alignSelf: 'stretch',
    borderLeftWidth: 3,
    borderLeftColor: colors.danger,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 14, fontFamily: 'Nunito_400Regular', lineHeight: 20 },
  inputCard: {
    alignSelf: 'stretch',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md + 4,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  textInput: {
    fontSize: 17,
    color: colors.text,
    fontFamily: 'Nunito_400Regular',
  },
  button: {
    alignSelf: 'stretch',
    backgroundColor: colors.accent,
    padding: 18,
    borderRadius: radius.md,
    alignItems: 'center',
    marginTop: spacing.sm,
    ...shadows.soft,
  },
  buttonText: { color: colors.surface, fontSize: 17, fontWeight: '700', fontFamily: 'Nunito_700Bold' },
})
