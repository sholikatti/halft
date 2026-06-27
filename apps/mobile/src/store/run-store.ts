import { create } from 'zustand'

export interface LoggedRun {
  runId: string
  date: string
  distanceKm: number
  distanceMiles: number
  durationMinutes: number
  pacePerKm: string
  pacePerMile: string
  effortLabel: string | null
  notes: string | null
  linkedSessionId: string | null
}

interface RunState {
  runs: LoggedRun[]
  isLoading: boolean
  error: string | null
  setRuns: (runs: LoggedRun[]) => void
  addRun: (run: LoggedRun) => void
  removeRun: (runId: string) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
}

export const useRunStore = create<RunState>((set) => ({
  runs: [],
  isLoading: false,
  error: null,
  setRuns: (runs) => set({ runs }),
  addRun: (run) => set((state) => ({ runs: [run, ...state.runs] })),
  removeRun: (runId) => set((state) => ({ runs: state.runs.filter((r) => r.runId !== runId) })),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}))
