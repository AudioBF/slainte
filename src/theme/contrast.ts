/**
 * WCAG relative-luminance / contrast helpers for design-token validation.
 * Pure functions — safe for unit tests without RN runtime.
 */

import { darkPalette, lightPalette, type SemanticPalette } from './palettes';

function channelToLinear(value: number): number {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** Parse #RGB / #RRGGBB (case-insensitive). Alpha hex ignored if present (#RRGGBBAA). */
export function parseHexColor(hex: string): { r: number; g: number; b: number } {
  const raw = hex.trim().replace(/^#/, '');
  if (raw.length === 3) {
    return {
      r: parseInt(raw[0] + raw[0], 16),
      g: parseInt(raw[1] + raw[1], 16),
      b: parseInt(raw[2] + raw[2], 16),
    };
  }
  if (raw.length === 6 || raw.length === 8) {
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
    };
  }
  throw new Error(`Unsupported color: ${hex}`);
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHexColor(hex);
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

/** WCAG contrast ratio between two opaque hex colors (≥ 1). */
export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ContrastRequirement = 'text' | 'largeText' | 'ui';

export const CONTRAST_THRESHOLDS: Record<ContrastRequirement, number> = {
  /** Normal text WCAG AA */
  text: 4.5,
  /** Large text (≥24px or ≥19px bold) WCAG AA */
  largeText: 3,
  /** Non-text UI / graphical objects WCAG AA */
  ui: 3,
};

export type ContrastPair = {
  id: string;
  scheme: 'light' | 'dark';
  fg: keyof SemanticPalette;
  bg: keyof SemanticPalette;
  requirement: ContrastRequirement;
};

/**
 * Role pairs that must pass AA. Progress tracks are decorative (value always
 * printed as text) and are intentionally omitted.
 */
export const CONTRAST_PAIRS: readonly ContrastPair[] = [
  // Light text
  { id: 'light-text-on-bg', scheme: 'light', fg: 'text', bg: 'bg', requirement: 'text' },
  { id: 'light-text-on-surface', scheme: 'light', fg: 'text', bg: 'surface', requirement: 'text' },
  { id: 'light-muted-on-bg', scheme: 'light', fg: 'textMuted', bg: 'bg', requirement: 'text' },
  { id: 'light-muted-on-surface', scheme: 'light', fg: 'textMuted', bg: 'surface', requirement: 'text' },
  { id: 'light-onPrimary-on-primary', scheme: 'light', fg: 'onPrimary', bg: 'primary', requirement: 'text' },
  { id: 'light-primary-on-surface', scheme: 'light', fg: 'primary', bg: 'surface', requirement: 'text' },
  { id: 'light-accent-on-surface', scheme: 'light', fg: 'accent', bg: 'surface', requirement: 'text' },
  { id: 'light-protein-on-surface', scheme: 'light', fg: 'protein', bg: 'surface', requirement: 'text' },
  { id: 'light-carbs-on-surface', scheme: 'light', fg: 'carbs', bg: 'surface', requirement: 'text' },
  { id: 'light-fat-on-surface', scheme: 'light', fg: 'fat', bg: 'surface', requirement: 'text' },
  { id: 'light-success-on-surface', scheme: 'light', fg: 'success', bg: 'surface', requirement: 'text' },
  { id: 'light-warning-on-surface', scheme: 'light', fg: 'warning', bg: 'surface', requirement: 'text' },
  { id: 'light-danger-on-surface', scheme: 'light', fg: 'danger', bg: 'surface', requirement: 'text' },
  { id: 'light-onPrimary-on-accent', scheme: 'light', fg: 'onPrimary', bg: 'accent', requirement: 'text' },
  { id: 'light-onPrimary-on-danger', scheme: 'light', fg: 'onPrimary', bg: 'danger', requirement: 'text' },
  { id: 'light-onPrimary-on-success', scheme: 'light', fg: 'onPrimary', bg: 'success', requirement: 'text' },
  // Light UI
  { id: 'light-proteinFill-on-surface', scheme: 'light', fg: 'proteinFill', bg: 'surface', requirement: 'ui' },
  { id: 'light-carbsFill-on-surface', scheme: 'light', fg: 'carbsFill', bg: 'surface', requirement: 'ui' },
  { id: 'light-fatFill-on-surface', scheme: 'light', fg: 'fatFill', bg: 'surface', requirement: 'ui' },
  { id: 'light-borderStrong-on-surface', scheme: 'light', fg: 'borderStrong', bg: 'surface', requirement: 'ui' },
  { id: 'light-focus-on-bg', scheme: 'light', fg: 'focus', bg: 'bg', requirement: 'ui' },
  // Dark text
  { id: 'dark-text-on-bg', scheme: 'dark', fg: 'text', bg: 'bg', requirement: 'text' },
  { id: 'dark-text-on-surface', scheme: 'dark', fg: 'text', bg: 'surface', requirement: 'text' },
  { id: 'dark-muted-on-bg', scheme: 'dark', fg: 'textMuted', bg: 'bg', requirement: 'text' },
  { id: 'dark-muted-on-surface', scheme: 'dark', fg: 'textMuted', bg: 'surface', requirement: 'text' },
  { id: 'dark-muted-on-raised', scheme: 'dark', fg: 'textMuted', bg: 'surfaceRaised', requirement: 'text' },
  { id: 'dark-onPrimary-on-primary', scheme: 'dark', fg: 'onPrimary', bg: 'primary', requirement: 'text' },
  { id: 'dark-primary-on-bg', scheme: 'dark', fg: 'primary', bg: 'bg', requirement: 'text' },
  { id: 'dark-accent-on-surface', scheme: 'dark', fg: 'accent', bg: 'surface', requirement: 'text' },
  { id: 'dark-protein-on-surface', scheme: 'dark', fg: 'protein', bg: 'surface', requirement: 'text' },
  { id: 'dark-carbs-on-surface', scheme: 'dark', fg: 'carbs', bg: 'surface', requirement: 'text' },
  { id: 'dark-fat-on-surface', scheme: 'dark', fg: 'fat', bg: 'surface', requirement: 'text' },
  { id: 'dark-success-on-surface', scheme: 'dark', fg: 'success', bg: 'surface', requirement: 'text' },
  { id: 'dark-warning-on-surface', scheme: 'dark', fg: 'warning', bg: 'surface', requirement: 'text' },
  { id: 'dark-danger-on-surface', scheme: 'dark', fg: 'danger', bg: 'surface', requirement: 'text' },
  { id: 'dark-info-on-surface', scheme: 'dark', fg: 'info', bg: 'surface', requirement: 'text' },
  // Dark UI
  { id: 'dark-borderStrong-on-surface', scheme: 'dark', fg: 'borderStrong', bg: 'surface', requirement: 'ui' },
  { id: 'dark-focus-on-bg', scheme: 'dark', fg: 'focus', bg: 'bg', requirement: 'ui' },
];

export function paletteForScheme(scheme: 'light' | 'dark'): SemanticPalette {
  return scheme === 'dark' ? darkPalette : lightPalette;
}

export function evaluateContrastPair(pair: ContrastPair): {
  ratio: number;
  threshold: number;
  pass: boolean;
} {
  const palette = paletteForScheme(pair.scheme);
  const ratio = contrastRatio(palette[pair.fg], palette[pair.bg]);
  const threshold = CONTRAST_THRESHOLDS[pair.requirement];
  return { ratio, threshold, pass: ratio + 1e-9 >= threshold };
}
