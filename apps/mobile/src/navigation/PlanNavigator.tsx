import React, { useState } from 'react'
import PlanOverviewScreen from '../screens/plan/PlanOverviewScreen'
import WeekDetailScreen from '../screens/plan/WeekDetailScreen'
import SessionDetailScreen from '../screens/plan/SessionDetailScreen'

type Screen = 'overview' | 'week' | 'session'

export default function PlanNavigator() {
  const [screen, setScreen] = useState<Screen>('overview')
  const [selectedWeekId, setSelectedWeekId] = useState<string | null>(null)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)

  if (screen === 'session' && selectedSessionId) {
    return (
      <SessionDetailScreen
        sessionId={selectedSessionId}
        onBack={() => setScreen('week')}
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
    />
  )
}
