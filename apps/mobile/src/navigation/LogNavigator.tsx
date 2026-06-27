import React, { useEffect, useState } from 'react'
import { View, ActivityIndicator } from 'react-native'
import RunLogScreen from '../screens/log/RunLogScreen'
import LogRunScreen from '../screens/log/LogRunScreen'
import { useRunStore, LoggedRun } from '../store/run-store'
import { api } from '../services/api-client'

type LogScreen = 'list' | 'log'

export default function LogNavigator() {
  const [screen, setScreen] = useState<LogScreen>('list')
  const { setRuns, setLoading, setError } = useRunStore()
  const [initializing, setInitializing] = useState(true)

  useEffect(() => {
    api
      .get<{ runs: any[] }>('/runs')
      .then((data) => {
        setRuns(
          data.runs.map((r) => ({
            runId: r.run_id,
            date: r.date,
            distanceKm: r.distance_km,
            distanceMiles: r.distance_miles,
            durationMinutes: r.duration_minutes,
            pacePerKm: r.pace_per_km,
            pacePerMile: r.pace_per_mile,
            effortLabel: r.effort_label,
            notes: r.notes,
            linkedSessionId: r.linked_session_id,
          } satisfies LoggedRun))
        )
      })
      .catch((e) => setError(e.message))
      .finally(() => setInitializing(false))
  }, [setRuns, setError])

  if (initializing) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#FF6B35" />
      </View>
    )
  }

  if (screen === 'log') {
    return (
      <LogRunScreen
        onCancel={() => setScreen('list')}
        onSaved={() => setScreen('list')}
      />
    )
  }

  return <RunLogScreen onLogRun={() => setScreen('log')} />
}
