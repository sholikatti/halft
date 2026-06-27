export const colors = {
  accent: '#FF6B35',
  accentLight: '#FFF5F2',
  accentMuted: '#FF6B3533',
  text: '#111111',
  textSecondary: '#555555',
  textMuted: '#888888',
  textDisabled: '#BBBBBB',
  border: '#E5E5E5',
  borderLight: '#F0F0F0',
  surface: '#FAFAFA',
  background: '#FFFFFF',
  success: '#4CAF50',
  successLight: '#F0FFF4',
  warning: '#FF9800',
  danger: '#F44336',
}

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const, color: colors.text },
  h2: { fontSize: 24, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 16, color: colors.textSecondary, lineHeight: 24 },
  bodyStrong: { fontSize: 16, fontWeight: '600' as const, color: colors.text },
  caption: { fontSize: 13, color: colors.textMuted },
  label: { fontSize: 12, color: colors.textMuted, textTransform: 'uppercase' as const, letterSpacing: 1 },
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
}

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
}
