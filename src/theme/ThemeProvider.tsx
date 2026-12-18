import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import { env } from '../lib/env';
import { colors as lightCompatColors } from './colors';
import { getPalette, type ColorScheme, type SemanticPalette } from './palettes';

type ThemeContextValue = {
  /** Resolved scheme applied to themed styles. */
  scheme: ColorScheme;
  palette: SemanticPalette;
  /**
   * Legacy light-compat map (same object as `colors` export). Prefer `palette`
   * for new themed code.
   */
  colors: typeof lightCompatColors;
  /** True only when dark theme flag is ON and migration is considered complete. */
  darkThemeEnabled: boolean;
  reduceMotion: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

type Props = {
  children: ReactNode;
};

/**
 * Provides scheme + semantic palette.
 *
 * Dark mode follows the OS only when `EXPO_PUBLIC_USE_DARK_THEME=true`.
 * Until the app-wide migration is finished that flag stays OFF, so the
 * provider always resolves to light — matching production appearance.
 */
export function ThemeProvider({ children }: Props) {
  const systemScheme = useColorScheme();
  const darkThemeEnabled = env.useDarkTheme;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  const scheme: ColorScheme = useMemo(() => {
    if (!darkThemeEnabled) return 'light';
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [darkThemeEnabled, systemScheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      scheme,
      palette: getPalette(scheme),
      colors: lightCompatColors,
      darkThemeEnabled,
      reduceMotion,
    }),
    [scheme, darkThemeEnabled, reduceMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      scheme: 'light',
      palette: getPalette('light'),
      colors: lightCompatColors,
      darkThemeEnabled: false,
      reduceMotion: false,
    };
  }
  return ctx;
}
