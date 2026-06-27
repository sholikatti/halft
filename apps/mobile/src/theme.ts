export const colors = {
  accent: '#7A8C6E',
  accentLight: '#F0F4ED',
  accentMuted: '#7A8C6E33',
  text: '#2C2C2A',
  textSecondary: '#6B6B67',
  textMuted: '#9B9B96',
  textDisabled: '#C4C4BF',
  border: '#E8E4DC',
  borderLight: '#F0EDE6',
  surface: '#FFFFFF',
  background: '#FAF8F5',
  success: '#6B9E6B',
  successLight: '#EFF5EF',
  warning: '#C4935A',
  danger: '#C4675A',
}

export const typography = {
  h1: { fontSize: 30, fontWeight: '700' as const, color: colors.text, fontFamily: 'Nunito_700Bold', lineHeight: 38 },
  h2: { fontSize: 24, fontWeight: '700' as const, color: colors.text, fontFamily: 'Nunito_700Bold', lineHeight: 32 },
  h3: { fontSize: 20, fontWeight: '700' as const, color: colors.text, fontFamily: 'Nunito_700Bold', lineHeight: 28 },
  body: { fontSize: 16, color: colors.textSecondary, lineHeight: 26, fontFamily: 'Nunito_400Regular' },
  bodyStrong: { fontSize: 16, fontWeight: '600' as const, color: colors.text, fontFamily: 'Nunito_600SemiBold', lineHeight: 24 },
  caption: { fontSize: 13, color: colors.textMuted, lineHeight: 20, fontFamily: 'Nunito_400Regular' },
  label: { fontSize: 11, color: colors.textMuted, textTransform: 'uppercase' as const, letterSpacing: 1.2, fontFamily: 'Nunito_600SemiBold' },
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 36,
  xxl: 56,
}

export const radius = {
  sm: 10,
  md: 16,
  lg: 20,
}

export const shadows = {
  card: {
    shadowColor: '#2C2C2A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 3,
  },
  soft: {
    shadowColor: '#2C2C2A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
}
