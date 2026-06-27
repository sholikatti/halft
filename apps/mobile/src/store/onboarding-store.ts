import { create } from 'zustand'

export type ExperienceLevel = 'NEVER' | 'OCCASIONALLY' | 'REGULARLY_5K'

export interface OnboardingAnswers {
  experienceLevel?: ExperienceLevel
  availableDaysPerWeek?: number
  strengthTrains?: boolean
  strengthDaysPerWeek?: number
  goalRaceDate?: string
}

interface OnboardingState {
  currentStep: number
  answers: OnboardingAnswers
  isLoading: boolean
  error: string | null
  setStep: (step: number) => void
  saveAnswer: (key: keyof OnboardingAnswers, value: OnboardingAnswers[keyof OnboardingAnswers]) => void
  reset: () => void
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  currentStep: 1,
  answers: {},
  isLoading: false,
  error: null,
  setStep: (step) => set({ currentStep: step }),
  saveAnswer: (key, value) =>
    set((state) => ({ answers: { ...state.answers, [key]: value } })),
  reset: () => set({ currentStep: 1, answers: {}, error: null }),
}))
