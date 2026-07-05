import React, { useEffect, useState, useCallback } from 'react'
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronLeft, Sparkles, Activity, HeartPulse } from 'lucide-react-native'
import { api } from '../../services/api-client'
import { AdjustmentTriggerType } from '../../store/plan-store'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface AdjustmentEntry {
  adjustmentId: string
  triggerType: AdjustmentTriggerType
  explanation: string
  createdAt: string
}

function formatDate(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

const TRIGGER_ICONS: Record<AdjustmentTriggerType, React.ComponentType<{ size: number; color: string; strokeWidth: number }>> = {
  EFFORT_DIVERGENCE: Activity,
  PAIN_SIGNAL: HeartPulse,
}

const TRIGGER_LABELS: Record<AdjustmentTriggerType, string> = {
  EFFORT_DIVERGENCE: 'Effort-based adjustment',
  PAIN_SIGNAL: 'Pain-signal adjustment',
}

interface Props {
  onBack: () => void
}

export default function AdjustmentHistoryScreen({ onBack }: Props) {
  const insets = useSafeAreaInsets()
  const [adjustments, setAdjustments] = useState<AdjustmentEntry[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAdjustments = useCallback(async () => {
    try {
      const data = await api.get<any>('/plans/current/adjustments')
      setAdjustments(
        (data.adjustments ?? []).map((a: any) => ({
          adjustmentId: a.adjustment_id,
          triggerType: a.trigger_type,
          explanation: a.explanation,
          createdAt: a.created_at,
        }))
      )
    } catch (e: any) {
      setError(e.message ?? 'Could not load adjustment history.')
    }
  }, [])

  useEffect(() => {
    setIsLoading(true)
    fetchAdjustments().finally(() => setIsLoading(false))
  }, [fetchAdjustments])

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backRow} onPress={onBack}>
          <ChevronLeft size={18} color={colors.accent} strokeWidth={2} />
          <Text style={styles.back}>Plan</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Plan Adjustments</Text>
        <Text style={styles.subtitle}>Every automatic change your coach has made, and why.</Text>
      </View>

      {isLoading && (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )}

      {!isLoading && error && (
        <View style={styles.center}>
          <Text style={styles.error}>{error}</Text>
        </View>
      )}

      {!isLoading && !error && adjustments && adjustments.length === 0 && (
        <View style={styles.center}>
          <Sparkles size={28} color={colors.textMuted} strokeWidth={1.6} />
          <Text style={styles.emptyText}>
            No adjustments yet — your plan is running exactly as built.
          </Text>
        </View>
      )}

      {!isLoading && !error && adjustments && adjustments.length > 0 && (
        <FlatList
          data={adjustments}
          keyExtractor={(item) => item.adjustmentId}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <AdjustmentCard adjustment={item} />}
        />
      )}
    </View>
  )
}

function AdjustmentCard({ adjustment }: { adjustment: AdjustmentEntry }) {
  const Icon = TRIGGER_ICONS[adjustment.triggerType] ?? Sparkles
  const label = TRIGGER_LABELS[adjustment.triggerType] ?? 'Plan adjustment'

  return (
    <View style={styles.card}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.iconWrap}>
          <Icon size={16} color={colors.accent} strokeWidth={1.8} />
        </View>
        <Text style={styles.cardLabel}>{label}</Text>
      </View>
      <Text style={styles.explanation}>{adjustment.explanation}</Text>
      <Text style={styles.date}>{formatDate(adjustment.createdAt)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.md },
  back: { fontSize: 16, color: colors.accent, fontFamily: 'Nunito_600SemiBold' },
  title: { ...typography.h1, fontSize: 28, marginBottom: spacing.xs },
  subtitle: { ...typography.body, fontSize: 14, color: colors.textMuted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.xl },
  emptyText: { ...typography.body, textAlign: 'center', color: colors.textMuted },
  error: { color: colors.danger, fontSize: 15 },
  list: { padding: spacing.md, gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
    ...shadows.card,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: { ...typography.label, color: colors.accent },
  explanation: { ...typography.body, marginBottom: spacing.sm },
  date: { ...typography.caption },
})
