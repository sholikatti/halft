import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import StepExperienceLevelScreen from './StepExperienceLevelScreen'
import StepAvailableDaysScreen from './StepAvailableDaysScreen'
import StepStrengthTrainsScreen from './StepStrengthTrainsScreen'
import StepStrengthFrequencyScreen from './StepStrengthFrequencyScreen'
import StepRaceDateScreen from './StepRaceDateScreen'
import { useOnboardingStore } from '../../store/onboarding-store'
import { api } from '../../services/api-client'
import { colors, spacing, typography } from '../../theme'

interface Props {
  onComplete: () => void
}

export default function OnboardingNavigator({ onComplete }: Props) {
  const { currentStep, setStep } = useOnboardingStore()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isStarting, setIsStarting] = useState(true)
  const [startError, setStartError] = useState<string | null>(null)
  const [stepError, setStepError] = useState<string | null>(null)

  function start() {
    setIsStarting(true)
    setStartError(null)
    api.post<any>('/onboarding/start', {})
      .then((state) => {
        if (state.current_step > 1) setStep(state.current_step)
      })
      .catch((err: { message?: string; status?: number }) => {
        const msg = err.status === 409
          ? null  // already complete — parent will reroute
          : err.message ?? 'Could not start onboarding. Is the API running?'
        setStartError(msg)
      })
      .finally(() => setIsStarting(false))
  }

  useEffect(() => { start() }, [])

  const saveStep = async (step: number, answer: Record<string, unknown>) => {
    await api.patch('/onboarding/progress', { step, answer })
  }

  async function withStepError<T>(fn: () => Promise<T>): Promise<T | null> {
    setStepError(null)
    try {
      return await fn()
    } catch (err: any) {
      setStepError(err.message ?? 'Something went wrong. Please try again.')
      return null
    }
  }

  const handleExperienceLevel = async (experienceLevel: string) => {
    const ok = await withStepError(() => saveStep(1, { experience_level: experienceLevel }))
    if (ok !== null) setStep(2)
  }

  const handleAvailableDays = async (availableDaysPerWeek: number) => {
    const ok = await withStepError(() => saveStep(2, { available_days_per_week: availableDaysPerWeek }))
    if (ok !== null) setStep(3)
  }

  const handleStrengthTrains = async (strengthTrains: boolean) => {
    const ok = await withStepError(() => saveStep(3, { strength_trains: strengthTrains }))
    if (ok !== null) setStep(strengthTrains ? 4 : 5)
  }

  const handleStrengthFrequency = async (strengthDaysPerWeek: number) => {
    const ok = await withStepError(() => saveStep(4, { strength_days_per_week: strengthDaysPerWeek }))
    if (ok !== null) setStep(5)
  }

  const handleRaceDate = async (goalRaceDate: string) => {
    setIsSubmitting(true)
    const ok = await withStepError(async () => {
      await saveStep(5, { goal_race_date: goalRaceDate })
      await api.post('/onboarding/complete', {})
    })
    setIsSubmitting(false)
    if (ok !== null) onComplete()
  }

  if (isStarting || isSubmitting) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    )
  }

  if (startError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Could not load onboarding</Text>
        <Text style={styles.errorMessage}>{startError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={start}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      {stepError && (
        <View style={styles.stepErrorBanner}>
          <Text style={styles.stepErrorText}>{stepError}</Text>
        </View>
      )}
      {currentStep === 1 && <StepExperienceLevelScreen onNext={handleExperienceLevel} />}
      {currentStep === 2 && <StepAvailableDaysScreen onNext={handleAvailableDays} />}
      {currentStep === 3 && <StepStrengthTrainsScreen onNext={handleStrengthTrains} />}
      {currentStep === 4 && <StepStrengthFrequencyScreen onNext={handleStrengthFrequency} />}
      {currentStep >= 5 && <StepRaceDateScreen onNext={handleRaceDate} />}
    </View>
  )
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: spacing.xl },
  errorTitle: { ...typography.h3, marginBottom: spacing.sm, textAlign: 'center' },
  errorMessage: { ...typography.body, textAlign: 'center', color: colors.textSecondary, marginBottom: spacing.xl },
  retryButton: { backgroundColor: colors.accent, paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderRadius: 10 },
  retryText: { color: colors.background, fontWeight: '700', fontSize: 16 },
  stepErrorBanner: { backgroundColor: '#FFEBEE', padding: spacing.sm + 4, borderBottomWidth: 1, borderBottomColor: '#FFCDD2' },
  stepErrorText: { color: colors.danger, fontSize: 14, textAlign: 'center' },
})
