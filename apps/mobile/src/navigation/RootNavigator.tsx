import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet, Alert } from 'react-native'
import { Home, CalendarDays, Activity, Menu } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import AuthScreen from '../screens/auth/AuthScreen'
import OnboardingNavigator from '../screens/onboarding/OnboardingNavigator'
import SettingsDrawer from '../screens/settings/SettingsDrawer'
import HomeScreen from '../screens/home/HomeScreen'
import PlanNavigator from './PlanNavigator'
import LogNavigator from './LogNavigator'
import { api, loadToken, clearToken, loadUserEmail, clearUserEmail, loadUserFirstName, clearUserFirstName } from '../services/api-client'
import { colors, spacing, typography, shadows, radius } from '../theme'

type AppScreen = 'loading' | 'auth' | 'onboarding' | 'app' | 'error'
type Tab = 'home' | 'plan' | 'log'

export default function RootNavigator() {
  const [screen, setScreen] = useState<AppScreen>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('home')
  const [showSettings, setShowSettings] = useState(false)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [userFirstName, setUserFirstName] = useState<string | null>(null)
  const [targetSessionId, setTargetSessionId] = useState<string | null>(null)
  const insets = useSafeAreaInsets()

  async function bootstrap() {
    setScreen('loading')
    setLoadError(null)

    let token: string | null = null
    try {
      token = await loadToken()
    } catch {
      // AsyncStorage unavailable — treat as logged out
    }

    if (!token) {
      setScreen('auth')
      return
    }

    setUserEmail(loadUserEmail())
    setUserFirstName(loadUserFirstName())
    checkPlan()
  }

  function checkPlan() {
    api
      .get<{ plan_id: string }>('/plans/current')
      .then(() => setScreen('app'))
      .catch((err: { status?: number; message?: string }) => {
        if (err.status === 404) {
          setScreen('onboarding')
        } else if (err.status === 401) {
          setScreen('auth')
        } else {
          setLoadError(err.message ?? 'Could not reach the server. Is the API running?')
          setScreen('error')
        }
      })
  }

  useEffect(() => { bootstrap() }, [])

  const handleAuth = (token: string) => {
    setUserEmail(loadUserEmail())
    setUserFirstName(loadUserFirstName())
    checkPlan()
  }

  const handleLogout = async () => {
    await clearToken()
    clearUserEmail()
    clearUserFirstName()
    setUserEmail(null)
    setUserFirstName(null)
    setActiveTab('home')
    setScreen('auth')
  }

  function handleNavigateToSession(sessionId: string) {
    setTargetSessionId(sessionId)
    setActiveTab('plan')
  }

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
        <TouchableOpacity style={styles.retryButton} onPress={bootstrap}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (screen === 'auth') {
    return <AuthScreen onAuth={handleAuth} />
  }

  if (screen === 'onboarding') {
    return <OnboardingNavigator onComplete={() => { setUserEmail(loadUserEmail()); setScreen('app') }} />
  }

  return (
    <View style={styles.root}>
      <View style={styles.content}>
        {activeTab === 'home' && (
          <HomeScreen
            userEmail={userEmail}
            userFirstName={userFirstName}
            onNavigateToSession={handleNavigateToSession}
            onNavigateToPlan={() => setActiveTab('plan')}
            onNavigateToLog={() => setActiveTab('log')}
            onNavigateToChat={() =>
              Alert.alert('Coming soon', 'Coach Chat is on its way — stay tuned!')
            }
          />
        )}
        {activeTab === 'plan' && (
          <PlanNavigator
            targetSessionId={targetSessionId}
            onTargetConsumed={() => setTargetSessionId(null)}
          />
        )}
        {activeTab === 'log' && <LogNavigator />}
      </View>

      <View style={styles.tabBar}>
        <TabItem
          label="Home"
          Icon={Home}
          active={activeTab === 'home'}
          onPress={() => setActiveTab('home')}
        />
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

      <TouchableOpacity
        style={[styles.menuButton, { top: insets.top + spacing.md }]}
        onPress={() => setShowSettings(true)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        <Menu size={22} color={colors.text} strokeWidth={1.8} />
      </TouchableOpacity>

      <SettingsDrawer
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        onLogout={handleLogout}
      />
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
  menuButton: {
    position: 'absolute',
    right: spacing.lg,
    padding: spacing.xs,
    zIndex: 100,
  },
})
