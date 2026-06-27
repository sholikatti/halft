import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface Props {
  onNext: (value: number) => void
}

export default function StepAvailableDaysScreen({ onNext }: Props) {
  const { answers, saveAnswer } = useOnboardingStore()
  const [selected, setSelected] = useState<number | undefined>(answers.availableDaysPerWeek)

  const handleSelect = (days: number) => {
    setSelected(days)
    saveAnswer('availableDaysPerWeek', days)
    onNext(days)
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.question}>How many days per week can you train?</Text>
        <Text style={styles.hint}>Include both running and strength days. Rest days are built in.</Text>
        <View style={styles.grid}>
          {[2, 3, 4, 5, 6, 7].map((days) => {
            const active = selected === days
            return (
              <TouchableOpacity
                key={days}
                style={[styles.dayButton, active && styles.dayButtonSelected]}
                onPress={() => handleSelect(days)}
              >
                <Text style={[styles.dayNum, active && styles.dayNumSelected]}>{days}</Text>
                <Text style={[styles.dayLabel, active && styles.dayLabelSelected]}>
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
  dayNum: { fontSize: 30, fontWeight: '700', color: colors.text, fontFamily: 'Nunito_700Bold' },
  dayNumSelected: { color: colors.surface },
  dayLabel: { fontSize: 13, color: colors.textMuted, fontFamily: 'Nunito_400Regular' },
  dayLabelSelected: { color: colors.surface },
})
