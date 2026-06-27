import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface Props {
  onNext: (value: number) => void
}

export default function StepStrengthFrequencyScreen({ onNext }: Props) {
  const { answers, saveAnswer } = useOnboardingStore()

  const handleSelect = (days: number) => {
    saveAnswer('strengthDaysPerWeek', days)
    onNext(days)
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.question}>How many days per week do you strength train?</Text>
        <Text style={styles.hint}>Your plan won't add conflicting sessions on those days.</Text>
        <View style={styles.grid}>
          {[1, 2, 3, 4, 5].map((days) => {
            const active = answers.strengthDaysPerWeek === days
            return (
              <TouchableOpacity
                key={days}
                style={[styles.dayButton, active && styles.dayButtonSelected]}
                onPress={() => handleSelect(days)}
              >
                <Text style={[styles.num, active && styles.numSelected]}>{days}</Text>
                <Text style={[styles.label, active && styles.labelSelected]}>
                  {days === 1 ? 'day' : 'days'}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  inner: { width: '100%', maxWidth: 420, paddingHorizontal: spacing.lg },
  question: { ...typography.h2, textAlign: 'center', marginBottom: spacing.sm },
  hint: { ...typography.body, textAlign: 'center', marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  dayButton: {
    width: 92,
    height: 92,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  dayButtonSelected: { backgroundColor: colors.accent, ...shadows.soft },
  num: { fontSize: 30, fontWeight: '700', color: colors.text, fontFamily: 'Nunito_700Bold' },
  numSelected: { color: colors.surface },
  label: { fontSize: 13, color: colors.textMuted, fontFamily: 'Nunito_400Regular' },
  labelSelected: { color: colors.surface },
})
