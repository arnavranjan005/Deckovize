/**
 * Deckoviz Light-Mode Glassmorphic Design Tokens (Phase 1)
 */
export const colors = {
  // Warm porcelain & alabaster canvas backgrounds
  canvasBase: '#F6F9FC',
  canvasElevated: '#EDF4F8',
  canvasWarmWash: '#F9FBFD',

  // Core Navy Blue anchors
  navyPrimary: '#14284A',
  navySecondary: '#1C3560',
  navyMuted: '#4A607A',
  navySubtle: 'rgba(12, 31, 63, 0.08)',
  navyGlass: 'rgba(19, 43, 82, 0.12)',

  // Luminous Icy Teal accents
  tealGlow: '#5CE1E6',
  tealSoft: '#8CEEF2',
  tealDeep: '#2BB8C4',
  tealHalo: 'rgba(92, 225, 230, 0.24)',
  tealWash: 'rgba(140, 238, 242, 0.22)',

  // Glass surface layers & specular highlights
  glassSurface: 'rgba(255, 255, 255, 0.62)',
  glassSurfaceStrong: 'rgba(255, 255, 255, 0.80)',
  glassFallbackAndroid: 'rgba(244, 249, 253, 0.90)',
  glassBorder: 'rgba(255, 255, 255, 0.85)',
  glassInnerHighlight: 'rgba(255, 255, 255, 0.95)',
  glassSubtleBorder: 'rgba(12, 31, 63, 0.07)',

  // Semantic feedback
  successTeal: '#1FA6B2',
  shadowNavy: '#14284A',
  white: '#FFFFFF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  xxl: 40,
} as const;

export const radii = {
  chip: 14,
  button: 18,
  card: 24,
  sheet: 32,
  pill: 999,
} as const;

export const springs = {
  tactile: {
    damping: 18,
    stiffness: 280,
    mass: 0.8,
  },
  gentle: {
    damping: 22,
    stiffness: 160,
    mass: 1,
  },
  switcher: {
    damping: 20,
    stiffness: 240,
    mass: 0.9,
  },
} as const;

export const shadows = {
  glass: {
    shadowColor: colors.shadowNavy,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6,
  },
  floating: {
    shadowColor: colors.shadowNavy,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 10,
  },
  tealGlow: {
    shadowColor: colors.tealDeep,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 5,
  },
} as const;

export const themeTokens = {
  colors,
  spacing,
  radii,
  springs,
  shadows,
} as const;

export type ThemeTokens = typeof themeTokens;
