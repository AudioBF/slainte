import { describe, expect, it } from 'vitest';
import { parseFitnessNavFlag } from './parseFitnessNavFlag';

describe('parseFitnessNavFlag', () => {
  it('defaults OFF when missing or empty', () => {
    expect(parseFitnessNavFlag(undefined)).toBe(false);
    expect(parseFitnessNavFlag(null)).toBe(false);
    expect(parseFitnessNavFlag('')).toBe(false);
  });

  it('enables only the exact string "true"', () => {
    expect(parseFitnessNavFlag('true')).toBe(true);
    expect(parseFitnessNavFlag('false')).toBe(false);
    expect(parseFitnessNavFlag('TRUE')).toBe(false);
    expect(parseFitnessNavFlag('1')).toBe(false);
    expect(parseFitnessNavFlag('yes')).toBe(false);
  });
});
