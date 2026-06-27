import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { CalendarDays, Activity } from 'lucide-react-native'
import OnboardingNavigator from '../screens/onboarding/OnboardingNavigator'
import PlanNavigator from './PlanNavigator'
import LogNavigator from './LogNavigator'
import { api } from '../services/api-client'
import { colors, spacing, typography, shadows, radius } from '../theme'

type AppScreen = 'loading' | 'onboarding' | 'app' | 'error'
type Tab = 'plan' | 'log'

export default function RootNavigator() {
  const [screen, setScreen] = useState<AppScreen>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('plan')

  function checkPlan() {
    setScreen('loading')
    setLoadError(null)
    api
      .get<{ plan_id: string }>('/plans/current')
      .then(() => setScreen('app'))
      .catch((err: { status?: number; message?: string }) => {
        if (err.status === 404) {
          setScreen('onboarding')
        } else {
          setLoadError(err.message ?? 'Could not reach the server. Is the API running?')
          setScreen('error')
        }
      })
  }

  useEffect(() => {
    checkPlan()
  }, [])

  if (screen === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    )
  }

  if (screen === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Something went wrong</Text>
        <Text style={styles.errorMessage}>{loadError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={checkPlan}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (screen === 'onboarding') {
    return <OnboardingNavigator onComplete={() => setScreen('app')} />
  }

  return (
    <View style={styles.root}>
      <View style={styles.content}>
        {activeTab === 'plan' ? <PlanNavigator /> : <LogNavigator />}
      </View>
      <View style={styles.tabBar}>
        <TabItem
          label="Plan"
          Icon={CalendarDays}
          active={activeTab === 'plan'}
          onPress={() => setActiveTab('plan')}
        />
        <TabItem
          label="Log"
          Icon={Activity}
          active={activeTab === 'log'}
          onPress={() => setActiveTab('log')}
        />
      </View>
    </View>
  )
}

function TabItem({
  label,
  Icon,
  active,
  onPress,
}: {
  label: string
  Icon: React.ComponentType<{ size: number; color: string; strokeWidth: number }>
  active: boolean
  onPress: () => void
}) {
  const iconColor = active ? colors.accent : colors.textDisabled
  return (
    <TouchableOpacity style={styles.tab} onPress={onPress}>
      {active && <View style={styles.tabIndicator} />}
      <Icon size={22} color={iconColor} strokeWidth={1.8} />
      <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: spacing.xl },
  errorTitle: { ...typography.h3, marginBottom: spacing.sm, textAlign: 'center' },
  errorMessage: { ...typography.body, textAlign: 'center', color: colors.textSecondary, marginBottom: spacing.xl },
  retryButton: {
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...shadows.soft,
  },
  retryText: { color: colors.surface, fontWeight: '700', fontSize: 16, fontFamily: 'Nunito_700Bold' },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.surface,
    paddingBottom: 20,
    ...shadows.soft,
  },
  tab: { flex: 1, alignItems: 'center', paddingTop: spacing.sm + 4, paddingBottom: 4, gap: 3 },
  tabIndicator: {
    position: 'absolute',
    top: 0,
    left: '25%',
    right: '25%',
    height: 2.5,
    backgroundColor: colors.accent,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  tabLabel: { fontSize: 11, color: colors.textDisabled, fontFamily: 'Nunito_600SemiBold', letterSpacing: 0.3 },
  tabLabelActive: { color: colors.accent },
})
