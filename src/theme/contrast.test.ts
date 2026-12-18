import { describe, expect, it } from 'vitest';
import {
  CONTRAST_PAIRS,
  CONTRAST_THRESHOLDS,
  contrastRatio,
  evaluateContrastPair,
  parseHexColor,
  relativeLuminance,
} from './contrast';
import { darkPalette, lightPalette } from './palettes';

describe('contrast helpers', () => {
  it('parses 6-digit hex', () => {
    expect(parseHexColor('#1B4332')).toEqual({ r: 27, g: 67, b: 50 });
  });

  it('parses 3-digit hex', () => {
    expect(parseHexColor('#fff')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
  });

  it('relative luminance is in [0, 1]', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBe(1);
    expect(relativeLuminance(lightPalette.primary)).toBeGreaterThan(0);
    expect(relativeLuminance(lightPalette.primary)).toBeLessThan(1);
  });
});

describe('semantic palette AA pairs', () => {
  it('defines both light and dark pairs', () => {
    expect(CONTRAST_PAIRS.some((p) => p.scheme === 'light')).toBe(true);
    expect(CONTRAST_PAIRS.some((p) => p.scheme === 'dark')).toBe(true);
  });

  it.each(CONTRAST_PAIRS.map((pair) => [pair.id, pair] as const))(
    '%s meets its WCAG AA threshold',
    (_id, pair) => {
      const result = evaluateContrastPair(pair);
      expect(
        result.pass,
        `${pair.id}: ${result.ratio.toFixed(2)} < ${result.threshold} (${pair.fg} on ${pair.bg})`,
      ).toBe(true);
    },
  );

  it('legacy-failing carbs gold on white would not pass text AA', () => {
    // Regression guard: the pre-R1.1 gold (#F4B942) failed AA; new carbs text must not.
    expect(contrastRatio('#F4B942', '#FFFFFF')).toBeLessThan(CONTRAST_THRESHOLDS.text);
    expect(contrastRatio(lightPalette.carbs, lightPalette.surface)).toBeGreaterThanOrEqual(
      CONTRAST_THRESHOLDS.text,
    );
  });

  it('legacy-failing muted sage on cream would not pass text AA', () => {
    expect(contrastRatio('#52796F', '#F5F0E8')).toBeLessThan(CONTRAST_THRESHOLDS.text);
    expect(contrastRatio(lightPalette.textMuted, lightPalette.bg)).toBeGreaterThanOrEqual(
      CONTRAST_THRESHOLDS.text,
    );
  });

  it('secondary button fill with white label passes text AA', () => {
    expect(contrastRatio(lightPalette.onPrimary, lightPalette.accent)).toBeGreaterThanOrEqual(
      CONTRAST_THRESHOLDS.text,
    );
    expect(contrastRatio(darkPalette.onPrimary, darkPalette.primary)).toBeGreaterThanOrEqual(
      CONTRAST_THRESHOLDS.text,
    );
  });
});
