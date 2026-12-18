import { describe, expect, it } from 'vitest';
import { getPalette } from './palettes';

/**
 * makeThemedStyles itself needs RN hooks; this unit covers the factory contract
 * that ThemeProvider / makeThemedStyles rely on: palette identity per scheme.
 */
describe('themed style factory inputs', () => {
  it('returns distinct palettes for light and dark', () => {
    const light = getPalette('light');
    const dark = getPalette('dark');
    expect(light.bg).not.toBe(dark.bg);
    expect(light.primary).toBe('#1B4332');
    expect(dark.primary).toBe('#5EE3A1');
  });

  it('keeps light as the production-safe default scheme', () => {
    expect(getPalette('light').surface).toBe('#FFFFFF');
    expect(getPalette('light').text).toBe('#12201A');
  });
});
