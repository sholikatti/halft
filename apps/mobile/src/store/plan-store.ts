import { create } from 'zustand'

export type SessionType = 'WALK_RUN' | 'EASY_RUN' | 'LONG_RUN' | 'FARTLEK' | 'TEMPO_RUN' | 'INTERVAL_RUN' | 'STRENGTH' | 'REST'
export type DescriptionStatus = 'PENDING' | 'READY' | 'FAILED'
export type PlanStatus = 'GENERATING' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'
export type CompletionStatus = 'INCOMPLETE' | 'COMPLETE_MANUAL' | 'COMPLETE_AUTO' | 'SKIPPED'
export type SkipReason = 'BUSY' | 'FATIGUED' | 'MINOR_PAIN' | 'NOT_MOTIVATED'
export type AdjustmentTriggerType = 'EFFORT_DIVERGENCE' | 'PAIN_SIGNAL'

export interface LatestAdjustment {
  adjustmentId: string
  triggerType: AdjustmentTriggerType
  explanation: string
  createdAt: string
}

export interface Exercise {
  name: string
  sets: number
  reps: number
  notes: string
}

export interface Session {
  sessionId: string
  dayOfWeek: number
  sessionType: SessionType
  title: string
  description: string | null
  coachingTip: string | null
  targetDurationMinutes: number | null
  targetDistanceKm: number | null
  exercises: Exercise[] | null
  difficultyLabel: 'EASY' | 'MODERATE' | 'HARD' | null
  descriptionStatus: DescriptionStatus
  completionStatus: CompletionStatus
  linkedRunId: string | null
  skipReason: SkipReason | null
}

export interface CompletionSummary {
  total_sessions: number
  active_sessions: number
  completed_sessions: number
  skipped_sessions: number
  incomplete_sessions: number
}

export interface TrainingWeek {
  weekId: string
  weekNumber: number
  startDate: string
  endDate: string
  totalDistanceKm: number
  isRecoveryWeek: boolean
  isTaperWeek: boolean
  isRaceWeek: boolean
  sessions: Session[]
  completionSummary?: CompletionSummary
}

export interface TrainingPlan {
  planId: string
  status: PlanStatus
  totalWeeks: number
  startDate: string
  raceDate: string
  weeks: TrainingWeek[]
  qualitySessionsExcluded: boolean
  qualityExclusionReason: string | null
  latestAdjustment: LatestAdjustment | null
}

interface PlanState {
  plan: TrainingPlan | null
  isLoading: boolean
  error: string | null
  setPlan: (plan: TrainingPlan) => void
  clearPlan: () => void
  updatePlanStatus: (status: PlanStatus) => void
  updateSession: (sessionId: string, patch: Partial<Pick<Session, 'completionStatus' | 'linkedRunId' | 'skipReason'>>) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export const usePlanStore = create<PlanState>((set) => ({
  plan: null,
  isLoading: false,
  error: null,
  setPlan: (plan) => set({ plan }),
  clearPlan: () => set({ plan: null }),
  updatePlanStatus: (status) =>
    set((state) => (state.plan ? { plan: { ...state.plan, status } } : {})),
  updateSession: (sessionId, patch) =>
    set((state) => {
      if (!state.plan) return {}
      return {
        plan: {
          ...state.plan,
          weeks: state.plan.weeks.map((w) => ({
            ...w,
            sessions: w.sessions.map((s) =>
              s.sessionId === sessionId ? { ...s, ...patch } : s
            ),
          })),
        },
      }
    }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}))
