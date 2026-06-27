import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { CheckCircle2 } from 'lucide-react-native'
import { useOnboardingStore } from '../../store/onboarding-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface Props {
  onNext: (strengthTrains: boolean) => void
}

export default function StepStrengthTrainsScreen({ onNext }: Props) {
  const { answers, saveAnswer } = useOnboardingStore()

  const handleSelect = (value: boolean) => {
    saveAnswer('strengthTrains', value)
    onNext(value)
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.question}>Do you currently do any strength training?</Text>
        <Text style={styles.hint}>
          Things like weight lifting, resistance training, or gym workouts count.
        </Text>
        <View style={styles.options}>
          {[
            { label: 'Yes, I strength train', value: true },
            { label: "No, I don't strength train", value: false },
          ].map(({ label, value }) => {
            const selected = answers.strengthTrains === value
            return (
              <TouchableOpacity
                key={label}
                style={[styles.option, selected && styles.optionSelected]}
                onPress={() => handleSelect(value)}
              >
                <Text style={[styles.optionText, selected && styles.optionTextSelected]}>{label}</Text>
                {selected && <CheckCircle2 size={20} color={colors.accent} strokeWidth={2} />}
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
  options: { gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  optionSelected: { backgroundColor: colors.accentLight, ...shadows.soft },
  optionText: { ...typography.bodyStrong },
  optionTextSelected: { color: colors.accent },
})
