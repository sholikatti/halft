import React from 'react'
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native'
import { Plus, Trash2, Activity } from 'lucide-react-native'
import { useRunStore, LoggedRun } from '../../store/run-store'
import { api } from '../../services/api-client'
import { colors, spacing, radius, typography, shadows } from '../../theme'

interface Props {
  onLogRun: () => void
}

const EFFORT_COLORS: Record<string, string> = {
  EASY: colors.success,
  MODERATE: colors.warning,
  HARD: colors.danger,
}

export default function RunLogScreen({ onLogRun }: Props) {
  const { runs, removeRun } = useRunStore()

  function handleDelete(run: LoggedRun) {
    Alert.alert('Delete run?', `${run.date} · ${run.distanceKm} km`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/runs/${run.runId}`)
            removeRun(run.runId)
          } catch {
            Alert.alert('Error', 'Could not delete run.')
          }
        },
      },
    ])
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Run Log</Text>
        <TouchableOpacity style={styles.logButton} onPress={onLogRun}>
          <Plus size={16} color={colors.surface} strokeWidth={2.5} />
          <Text style={styles.logButtonText}>Log a Run</Text>
        </TouchableOpacity>
      </View>

      {runs.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Activity size={40} color={colors.textDisabled} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>No runs logged yet</Text>
          <Text style={styles.emptyHint}>Tap "Log a Run" to record your first run.</Text>
        </View>
      ) : (
        <FlatList
          data={runs}
          keyExtractor={(item) => item.runId}
          renderItem={({ item }) => <RunRow run={item} onDelete={() => handleDelete(item)} />}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  )
}

function RunRow({ run, onDelete }: { run: LoggedRun; onDelete: () => void }) {
  const effortColor = run.effortLabel ? (EFFORT_COLORS[run.effortLabel] ?? '#999') : null
  return (
    <View style={styles.card}>
      <View style={styles.cardMain}>
        <Text style={styles.cardDate}>{run.date}</Text>
        <Text style={styles.cardDistance}>
          {run.distanceKm} km{' '}
          <Text style={styles.cardDistanceMi}>({run.distanceMiles} mi)</Text>
        </Text>
        <Text style={styles.cardMeta}>
          {run.durationMinutes} min · <Text style={styles.pace}>{run.pacePerKm}/km</Text>
        </Text>
        {run.effortLabel && effortColor && (
          <View style={[styles.effortBadge, { backgroundColor: effortColor + '18' }]}>
            <Text style={[styles.effortText, { color: effortColor }]}>{run.effortLabel}</Text>
          </View>
        )}
      </View>
      <TouchableOpacity onPress={onDelete} style={styles.deleteBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Trash2 size={18} color={colors.textDisabled} strokeWidth={1.8} />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  title: { ...typography.h1 },
  logButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    ...shadows.soft,
  },
  logButtonText: { color: colors.surface, fontWeight: '700', fontSize: 14, fontFamily: 'Nunito_700Bold' },
  list: { padding: spacing.md, gap: spacing.sm },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    ...shadows.soft,
  },
  emptyTitle: { ...typography.h3, marginBottom: spacing.sm },
  emptyHint: { ...typography.body, textAlign: 'center' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    ...shadows.card,
  },
  cardMain: { flex: 1 },
  cardDate: { ...typography.label, marginBottom: spacing.xs },
  cardDistance: { fontSize: 22, fontWeight: '700', color: colors.text, fontFamily: 'Nunito_700Bold' },
  cardDistanceMi: { fontSize: 15, fontWeight: '400', color: colors.textMuted, fontFamily: 'Nunito_400Regular' },
  cardMeta: { ...typography.caption, marginTop: 3 },
  pace: { color: colors.accent, fontWeight: '600', fontFamily: 'Nunito_600SemiBold' },
  effortBadge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, marginTop: spacing.sm },
  effortText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: 'Nunito_700Bold' },
  deleteBtn: { padding: spacing.xs, marginLeft: spacing.sm },
})
