import { describe, expect, it } from 'vitest';
import { parseManualMealEntryFlag } from './parseManualMealEntryFlag';

describe('parseManualMealEntryFlag', () => {
  it('defaults OFF when unset or empty', () => {
    expect(parseManualMealEntryFlag(undefined)).toBe(false);
    expect(parseManualMealEntryFlag(null)).toBe(false);
    expect(parseManualMealEntryFlag('')).toBe(false);
  });

  it('enables only exact "true"', () => {
    expect(parseManualMealEntryFlag('true')).toBe(true);
    expect(parseManualMealEntryFlag('TRUE')).toBe(false);
    expect(parseManualMealEntryFlag('1')).toBe(false);
    expect(parseManualMealEntryFlag('false')).toBe(false);
  });
});
