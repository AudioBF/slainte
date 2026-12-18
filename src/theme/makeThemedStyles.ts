import { useMemo } from 'react';
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { useTheme } from './ThemeProvider';
import type { ColorScheme, SemanticPalette } from './palettes';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export type ThemedStyleFactory<T extends NamedStyles<T>> = (input: {
  palette: SemanticPalette;
  scheme: ColorScheme;
  reduceMotion: boolean;
}) => T;

/**
 * Memoized StyleSheet factory keyed by scheme + reduceMotion.
 * Use for components that opt into ThemeProvider; legacy screens may keep
 * static `StyleSheet.create` against `colors` until dark migration.
 */
export function makeThemedStyles<T extends NamedStyles<T>>(factory: ThemedStyleFactory<T>) {
  return function useThemedStyles(): T {
    const { palette, scheme, reduceMotion } = useTheme();
    return useMemo(
      () => StyleSheet.create(factory({ palette, scheme, reduceMotion })) as T,
      [palette, scheme, reduceMotion],
    );
  };
}
