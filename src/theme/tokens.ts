export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const elevation = {
  card: {
    shadowColor: '#1B4332',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  header: {
    shadowColor: '#1B4332',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  bar: {
    shadowColor: '#1B4332',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 8,
  },
} as const;

export const touch = {
  min: 44,
  workout: 48,
} as const;

export const size = {
  icon: {
    sm: 16,
    md: 20,
    lg: 24,
    xl: 32,
  },
  button: {
    md: 44,
    lg: 52,
  },
  /** Fallback only — prefer measured `useBottomTabBarHeight()` when available. */
  tabBarFallback: 64,
  contentMaxWidth: 520,
} as const;

export const motion = {
  fast: 120,
  base: 200,
  ring: 500,
  skeleton: 700,
} as const;
