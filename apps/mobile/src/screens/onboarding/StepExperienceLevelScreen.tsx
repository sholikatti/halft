import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useOnboardingStore, ExperienceLevel } from '../../store/onboarding-store'
import { colors, spacing, radius, typography } from '../../theme'

const OPTIONS: { label: string; value: ExperienceLevel; description: string }[] = [
  { label: "I've never run before", value: 'NEVER', description: 'Walk/run intervals to start' },
  { label: 'I run occasionally', value: 'OCCASIONALLY', description: 'Build from short easy runs' },
  { label: 'I run regularly (5k+)', value: 'REGULARLY_5K', description: 'Ready to increase distance' },
]

interface Props {
  onNext: (value: ExperienceLevel) => void
}

export default function StepExperienceLevelScreen({ onNext }: Props) {
  const { answers, saveAnswer } = useOnboardingStore()

  const handleSelect = (value: ExperienceLevel) => {
    saveAnswer('experienceLevel', value)
    onNext(value)
  }

  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        <Text style={styles.question}>How would you describe your running experience?</Text>
        <Text style={styles.hint}>Your plan will be tailored to where you are right now.</Text>
        <View style={styles.options}>
          {OPTIONS.map((opt) => {
            const selected = answers.experienceLevel === opt.value
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.option, selected && styles.optionSelected]}
                onPress={() => handleSelect(opt.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.optionLabel, selected && styles.optionLabelSelected]}>{opt.label}</Text>
                <Text style={[styles.optionDesc, selected && styles.optionDescSelected]}>{opt.description}</Text>
              </TouchableOpacity>
            )
          })}
        </View>
        <Text style={styles.disclosure}>Your data is never shared.</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  inner: { width: '100%', maxWidth: 400, paddingHorizontal: spacing.lg },
  question: { ...typography.h2, textAlign: 'center', marginBottom: spacing.sm },
  hint: { ...typography.body, textAlign: 'center', marginBottom: spacing.xl },
  options: { gap: spacing.sm },
  option: {
    padding: spacing.md + 4,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  optionSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentLight,
  },
  optionLabel: { ...typography.bodyStrong, marginBottom: 2 },
  optionLabelSelected: { color: colors.accent },
  optionDesc: { ...typography.caption, color: colors.textMuted },
  optionDescSelected: { color: colors.accent },
  disclosure: { ...typography.caption, textAlign: 'center', marginTop: spacing.xl, fontStyle: 'italic' },
})
