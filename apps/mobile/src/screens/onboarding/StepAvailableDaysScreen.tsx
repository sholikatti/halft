import React, { useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography } from '../../theme'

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
  inner: { width: '100%', maxWidth: 400, paddingHorizontal: spacing.lg },
  question: { ...typography.h2, textAlign: 'center', marginBottom: spacing.sm },
  hint: { ...typography.body, textAlign: 'center', marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  dayButton: {
    width: 88,
    height: 88,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  dayButtonSelected: { borderColor: colors.accent, backgroundColor: colors.accent },
  dayNum: { fontSize: 28, fontWeight: '700', color: colors.text },
  dayNumSelected: { color: colors.background },
  dayLabel: { fontSize: 13, color: colors.textMuted },
  dayLabelSelected: { color: colors.background },
})
