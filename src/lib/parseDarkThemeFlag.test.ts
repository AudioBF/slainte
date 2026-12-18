import { describe, expect, it } from 'vitest';
import { parseDarkThemeFlag } from './parseDarkThemeFlag';

describe('parseDarkThemeFlag', () => {
  it('defaults OFF when missing or empty', () => {
    expect(parseDarkThemeFlag(undefined)).toBe(false);
    expect(parseDarkThemeFlag(null)).toBe(false);
    expect(parseDarkThemeFlag('')).toBe(false);
  });

  it('enables only the exact string "true"', () => {
    expect(parseDarkThemeFlag('true')).toBe(true);
    expect(parseDarkThemeFlag('false')).toBe(false);
    expect(parseDarkThemeFlag('TRUE')).toBe(false);
    expect(parseDarkThemeFlag('1')).toBe(false);
    expect(parseDarkThemeFlag('yes')).toBe(false);
  });
});
