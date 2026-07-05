import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import RunLogScreen from '../screens/log/RunLogScreen'
import LogRunScreen from '../screens/log/LogRunScreen'
import ProgressScreen from '../screens/log/ProgressScreen'
import { useRunStore, LoggedRun } from '../store/run-store'
import { api } from '../services/api-client'
import { colors, spacing, radius, typography } from '../theme'

type LogScreen = 'list' | 'log' | 'progress'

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

  return (
    <View style={styles.container}>
      <SegmentedToggle
        active={screen === 'progress' ? 'progress' : 'list'}
        onChange={(tab) => setScreen(tab)}
      />
      {screen === 'progress' ? (
        <ProgressScreen />
      ) : (
        <RunLogScreen onLogRun={() => setScreen('log')} />
      )}
    </View>
  )
}

function SegmentedToggle({
  active,
  onChange,
}: {
  active: 'list' | 'progress'
  onChange: (tab: 'list' | 'progress') => void
}) {
  return (
    <View style={styles.toggle}>
      <TouchableOpacity
        style={[styles.toggleBtn, active === 'list' && styles.toggleBtnActive]}
        onPress={() => onChange('list')}
        activeOpacity={0.7}
      >
        <Text style={[styles.toggleLabel, active === 'list' && styles.toggleLabelActive]}>
          History
        </Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.toggleBtn, active === 'progress' && styles.toggleBtnActive]}
        onPress={() => onChange('progress')}
        activeOpacity={0.7}
      >
        <Text style={[styles.toggleLabel, active === 'progress' && styles.toggleLabelActive]}>
          Progress
        </Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  toggle: {
    flexDirection: 'row',
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    backgroundColor: colors.borderLight,
    borderRadius: radius.md,
    padding: 3,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: colors.surface,
    shadowColor: '#2C2C2A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleLabel: {
    ...typography.caption,
    fontWeight: '600' as const,
    color: colors.textMuted,
    fontFamily: 'Nunito_600SemiBold',
  },
  toggleLabelActive: {
    color: colors.text,
  },
})
