import React, { useRef, useEffect } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Animated,
  StyleSheet,
  Pressable,
} from 'react-native'
import { X, LogOut } from 'lucide-react-native'
import { colors, spacing, radius, typography, shadows } from '../../theme'

const DRAWER_WIDTH = 280

interface Props {
  visible: boolean
  onClose: () => void
  onLogout: () => void
}

export default function SettingsDrawer({ visible, onClose, onLogout }: Props) {
  const slideX = useRef(new Animated.Value(DRAWER_WIDTH)).current
  const fadeAnim = useRef(new Animated.Value(0)).current
  const [modalVisible, setModalVisible] = React.useState(false)

  useEffect(() => {
    if (visible) {
      setModalVisible(true)
      Animated.parallel([
        Animated.spring(slideX, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 220 }),
        Animated.timing(fadeAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start()
    } else {
      Animated.parallel([
        Animated.timing(slideX, { toValue: DRAWER_WIDTH, duration: 200, useNativeDriver: true }),
        Animated.timing(fadeAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
      ]).start(() => setModalVisible(false))
    }
  }, [visible])

  return (
    <Modal visible={modalVisible} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.drawer, { transform: [{ translateX: slideX }] }]}>
          <View style={styles.drawerHeader}>
            <Text style={styles.drawerTitle}>Settings</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <X size={20} color={colors.textSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <View style={styles.section}>
            <TouchableOpacity style={styles.menuItem} onPress={onLogout}>
              <LogOut size={18} color={colors.danger} strokeWidth={1.8} />
              <Text style={styles.menuItemTextDanger}>Log out</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  drawer: {
    width: DRAWER_WIDTH,
    backgroundColor: colors.surface,
    height: '100%',
    ...shadows.card,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  drawerTitle: { ...typography.h3 },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginHorizontal: spacing.lg,
  },
  section: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  menuItemTextDanger: {
    ...typography.bodyStrong,
    color: colors.danger,
  },
})
