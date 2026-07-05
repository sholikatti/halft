import React from 'react'
import { Text, TouchableOpacity, StyleSheet } from 'react-native'
import { Info } from 'lucide-react-native'
import { LatestAdjustment } from '../store/plan-store'
import { colors, spacing, radius } from '../theme'

interface Props {
  adjustment: LatestAdjustment | null
  onPress: () => void
}

export default function AdjustmentBanner({ adjustment, onPress }: Props) {
  if (!adjustment) return null

  return (
    <TouchableOpacity style={styles.noticeBanner} onPress={onPress} activeOpacity={0.7}>
      <Info size={16} color={colors.accent} strokeWidth={1.8} style={{ marginTop: 2 }} />
      <Text style={[styles.noticeText, styles.noticeTextBlock]}>{adjustment.explanation}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.md,
    backgroundColor: colors.accentLight,
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  noticeText: { fontSize: 14, color: colors.accent, fontFamily: 'Nunito_600SemiBold' },
  noticeTextBlock: { flex: 1, lineHeight: 20 },
})
