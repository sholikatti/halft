import React, { useState, useEffect } from 'react'
import PlanOverviewScreen from '../screens/plan/PlanOverviewScreen'
import WeekDetailScreen from '../screens/plan/WeekDetailScreen'
import SessionDetailScreen from '../screens/plan/SessionDetailScreen'
import AdjustmentHistoryScreen from '../screens/plan/AdjustmentHistoryScreen'

type Screen = 'overview' | 'week' | 'session' | 'adjustments'

interface Props {
  targetSessionId?: string | null
  onTargetConsumed?: () => void
}

export default function PlanNavigator({ targetSessionId, onTargetConsumed }: Props) {
  const [screen, setScreen] = useState<Screen>('overview')
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(null)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)

  useEffect(() => {
    if (targetSessionId) {
      setSelectedSessionId(targetSessionId)
      setScreen('session')
      onTargetConsumed?.()
    }
  }, [targetSessionId])

  if (screen === 'adjustments') {
    return <AdjustmentHistoryScreen onBack={() => setScreen('overview')} />
  }

  if (screen === 'session' && selectedSessionId) {
    return (
      <SessionDetailScreen
        sessionId={selectedSessionId}
        onBack={() => setScreen(selectedWeekId ? 'week' : 'overview')}
      />
    )
  }

  if (screen === 'week' && selectedWeekId) {
    return (
      <WeekDetailScreen
        weekId={selectedWeekId}
        onSelectSession={(id) => { setSelectedSessionId(id); setScreen('session') }}
        onBack={() => setScreen('overview')}
      />
    )
  }

  return (
    <PlanOverviewScreen
      onSelectWeek={(id) => { setSelectedWeekId(id); setScreen('week') }}
      onViewHistory={() => setScreen('adjustments')}
    />
  )
}
