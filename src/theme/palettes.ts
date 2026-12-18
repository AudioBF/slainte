/**
 * Semantic color palettes for Sláinte R1 ("Evergreen Performance").
 * Light is the active production appearance. Dark tokens are prepared but
 * unused until every screen migrates (EXPO_PUBLIC_USE_DARK_THEME).
 */

export type ColorScheme = 'light' | 'dark';

export type SemanticPalette = {
  bg: string;
  surface: string;
  surfaceRaised: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textOnPrimary: string;
  textOnDark: string;
  primary: string;
  onPrimary: string;
  accent: string;
  protein: string;
  proteinFill: string;
  carbs: string;
  carbsFill: string;
  fat: string;
  fatFill: string;
  success: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  focus: string;
  track: string;
  scrim: string;
  chartAccent: string;
  chartSecondary: string;
};

/** Light palette — AA text pairs ≥ 4.5:1; fills ≥ 3:1 on surface (see contrast.test.ts). */
export const lightPalette: SemanticPalette = {
  bg: '#F6F4EF',
  surface: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceSunken: '#EEEAE2',
  border: '#D9D4CA',
  borderStrong: '#7C8983',
  text: '#12201A',
  textMuted: '#4A5D55',
  textOnPrimary: '#FFFFFF',
  textOnDark: '#F5F0E8',
  primary: '#1B4332',
  onPrimary: '#FFFFFF',
  accent: '#B04A14',
  protein: '#B04A14',
  proteinFill: '#C8691F',
  carbs: '#8A5D00',
  carbsFill: '#B8820A',
  fat: '#2F6457',
  fatFill: '#3F7F70',
  success: '#1E7A4C',
  warning: '#8A5D00',
  warningBg: '#FFF3D6',
  danger: '#B42318',
  dangerBg: '#FDE8E6',
  info: '#2563EB',
  focus: '#2563EB',
  track: '#E6E2DA',
  scrim: 'rgba(18,32,26,0.45)',
  chartAccent: '#B04A14',
  chartSecondary: '#4A5D55',
};

/** Dark palette — prepared for later migration; not user-facing until complete. */
export const darkPalette: SemanticPalette = {
  bg: '#0D1310',
  surface: '#17201B',
  surfaceRaised: '#202B25',
  surfaceSunken: '#121915',
  border: '#2C3832',
  borderStrong: '#6B7B72',
  text: '#EDF2EE',
  textMuted: '#9DAEA5',
  textOnPrimary: '#06281A',
  textOnDark: '#EDF2EE',
  primary: '#5EE3A1',
  onPrimary: '#06281A',
  accent: '#FF9A5C',
  protein: '#FF9A5C',
  proteinFill: '#FF9A5C',
  carbs: '#F4C95D',
  carbsFill: '#F4C95D',
  fat: '#7FD1BE',
  fatFill: '#7FD1BE',
  success: '#5EE3A1',
  warning: '#F4C95D',
  warningBg: '#2A2410',
  danger: '#FF7A70',
  dangerBg: '#3A1C1A',
  info: '#8DB8FF',
  focus: '#8DB8FF',
  track: '#2C3832',
  scrim: 'rgba(0,0,0,0.6)',
  chartAccent: '#FF9A5C',
  chartSecondary: '#9DAEA5',
};

export function getPalette(scheme: ColorScheme): SemanticPalette {
  return scheme === 'dark' ? darkPalette : lightPalette;
}
