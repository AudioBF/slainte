import { TextStyle } from 'react-native';
import { colors } from './colors';

/**
 * Type scale. Titles and numerals use Outfit (R1 identity).
 * Fraunces remains for brand wordmark only (`wordmark`).
 */
export const typography = {
  wordmark: {
    fontFamily: 'Fraunces_700Bold',
    fontSize: 28,
    lineHeight: 34,
    color: colors.text,
  } satisfies TextStyle,
  display: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 30,
    lineHeight: 36,
    color: colors.text,
  } satisfies TextStyle,
  /** @deprecated Prefer `h1` / `display`. Kept for existing ScreenHeader-adjacent call sites. */
  title: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    lineHeight: 28,
    color: colors.text,
  } satisfies TextStyle,
  h1: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 26,
    lineHeight: 32,
    color: colors.text,
  } satisfies TextStyle,
  h2: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 20,
    lineHeight: 26,
    color: colors.text,
  } satisfies TextStyle,
  subtitle: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    color: colors.text,
  } satisfies TextStyle,
  body: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 15,
    color: colors.text,
    lineHeight: 22,
  } satisfies TextStyle,
  bodySm: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  } satisfies TextStyle,
  caption: {
    fontFamily: 'Outfit_400Regular',
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 16,
  } satisfies TextStyle,
  label: {
    fontFamily: 'Outfit_500Medium',
    fontSize: 12,
    color: colors.textMuted,
    letterSpacing: 0.5,
    textTransform: 'uppercase' as const,
    lineHeight: 16,
  },
  /** Apply on top of another style for stable digit widths when the font supports tnum. */
  numeric: {
    fontVariant: ['tabular-nums'] as TextStyle['fontVariant'],
  } satisfies TextStyle,
};
