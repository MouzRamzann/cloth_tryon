/**
 * Design tokens. Warm, minimal, Pinterest-editorial.
 * Light mode first; screens should read colours from here, never hard-code them.
 */

export const colors = {
  background: '#E8DED1',
  surface: '#F2EBE1',
  card: '#FBF8F3',
  border: '#D5C8B8',
  text: '#1B1814',
  textMuted: '#6E645A',
  textOnAccent: '#FBF8F3',
  accent: '#A8532F',
  accentPressed: '#8E4527',
  accentSoft: '#EBD3C4',
  danger: '#9E2B25',
  overlay: 'rgba(27, 24, 20, 0.4)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

/**
 * System sans for now. A soft rounded sans (e.g. via @expo-google-fonts) needs a new
 * dependency, so it is deferred until approved; swap `family` here when it lands.
 */
export const typography = {
  family: undefined as string | undefined,
  display: { fontSize: 34, lineHeight: 40, fontWeight: '600' as const, letterSpacing: -0.5 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const, letterSpacing: -0.2 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' as const },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '500' as const, letterSpacing: 0.2 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const, letterSpacing: 0.3 },
} as const;

export const shadow = {
  card: {
    shadowColor: '#3B2E22',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
} as const;

export const theme = { colors, spacing, radii, typography, shadow } as const;
export type Theme = typeof theme;
