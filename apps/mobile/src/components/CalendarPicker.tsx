import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Pressable,
} from 'react-native'
import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { colors, spacing, radius, typography, shadows } from '../theme'

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

interface Props {
  visible: boolean
  value: string      // YYYY-MM-DD, currently selected date
  minDate: string    // YYYY-MM-DD, earliest selectable date
  onConfirm: (date: string) => void
  onClose: () => void
}

function parseDate(str: string): { year: number; month: number; day: number } {
  const [year, month, day] = str.split('-').map(Number)
  return { year, month: month - 1, day } // month is 0-indexed
}

function toDateString(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

export default function CalendarPicker({ visible, value, minDate, onConfirm, onClose }: Props) {
  const initial = parseDate(value)
  const [viewYear, setViewYear] = useState(initial.year)
  const [viewMonth, setViewMonth] = useState(initial.month)
  const [selected, setSelected] = useState(value)

  useEffect(() => {
    if (visible) {
      const d = parseDate(value)
      setViewYear(d.year)
      setViewMonth(d.month)
      setSelected(value)
    }
  }, [visible, value])

  const min = parseDate(minDate)
  const today = new Date()
  const todayStr = toDateString(today.getFullYear(), today.getMonth(), today.getDate())

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11)
      setViewYear(y => y - 1)
    } else {
      setViewMonth(m => m - 1)
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0)
      setViewYear(y => y + 1)
    } else {
      setViewMonth(m => m + 1)
    }
  }

  const canGoPrev = viewYear > min.year || (viewYear === min.year && viewMonth > min.month)

  // Build grid as rows of 7
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay()
  const totalDays = daysInMonth(viewYear, viewMonth)
  const flat: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ]
  while (flat.length % 7 !== 0) flat.push(null)
  const rows: (number | null)[][] = []
  for (let i = 0; i < flat.length; i += 7) rows.push(flat.slice(i, i + 7))

  function isDisabled(day: number): boolean {
    const d = toDateString(viewYear, viewMonth, day)
    return d < minDate
  }

  function handleDayPress(day: number) {
    if (isDisabled(day)) return
    setSelected(toDateString(viewYear, viewMonth, day))
  }

  function handleConfirm() {
    onConfirm(selected)
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          {/* Month navigation */}
          <View style={styles.monthHeader}>
            <TouchableOpacity
              onPress={prevMonth}
              disabled={!canGoPrev}
              style={styles.navBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <ChevronLeft size={20} color={canGoPrev ? colors.text : colors.textDisabled} strokeWidth={2} />
            </TouchableOpacity>
            <Text style={styles.monthTitle}>{MONTH_NAMES[viewMonth]} {viewYear}</Text>
            <TouchableOpacity
              onPress={nextMonth}
              style={styles.navBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <ChevronRight size={20} color={colors.text} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          {/* Day-of-week labels */}
          <View style={styles.row}>
            {DAY_LABELS.map(d => (
              <View key={d} style={styles.cell}>
                <Text style={styles.dayLabel}>{d}</Text>
              </View>
            ))}
          </View>

          {/* Day grid */}
          {rows.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.gridRow}>
              {row.map((day, colIndex) => {
                if (!day) return <View key={`blank-${rowIndex}-${colIndex}`} style={styles.cell} />
                const dateStr = toDateString(viewYear, viewMonth, day)
                const isSelected = dateStr === selected
                const isToday = dateStr === todayStr
                const disabled = isDisabled(day)
                return (
                  <TouchableOpacity
                    key={dateStr}
                    style={styles.cell}
                    onPress={() => handleDayPress(day)}
                    disabled={disabled}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.dayInner, isSelected && styles.daySelected]}>
                      <Text style={[
                        styles.dayText,
                        isSelected && styles.dayTextSelected,
                        disabled && styles.dayTextDisabled,
                        isToday && !isSelected && styles.dayTextToday,
                      ]}>
                        {day}
                      </Text>
                      {isToday && !isSelected && <View style={styles.todayDot} />}
                    </View>
                  </TouchableOpacity>
                )
              })}
            </View>
          ))}

          {/* Confirm */}
          <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirm}>
            <Text style={styles.confirmText}>Set Race Date</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const CELL_SIZE = 40

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    width: '100%',
    maxWidth: 360,
    ...shadows.card,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  navBtn: {
    padding: spacing.xs,
  },
  monthTitle: {
    ...typography.h3,
    fontSize: 18,
  },
  row: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  gridRow: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    alignItems: 'center',
    marginBottom: 4,
  },
  dayLabel: {
    ...typography.label,
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  dayInner: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: CELL_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: colors.accent,
  },
  dayText: {
    fontSize: 15,
    fontFamily: 'Nunito_600SemiBold',
    color: colors.text,
  },
  dayTextSelected: {
    color: colors.surface,
    fontFamily: 'Nunito_700Bold',
  },
  dayTextDisabled: {
    color: colors.textDisabled,
  },
  dayTextToday: {
    color: colors.accent,
    fontFamily: 'Nunito_700Bold',
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
    position: 'absolute',
    bottom: 4,
  },
  confirmBtn: {
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  confirmText: {
    color: colors.surface,
    fontSize: 16,
    fontFamily: 'Nunito_700Bold',
  },
})
