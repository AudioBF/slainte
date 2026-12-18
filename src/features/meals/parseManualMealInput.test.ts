import { describe, expect, it } from 'vitest';
import { parseLocaleNumber, parseManualMealInput } from './parseManualMealInput';

describe('parseLocaleNumber', () => {
  it('treats blank as null (missing), not zero', () => {
    expect(parseLocaleNumber('')).toBeNull();
    expect(parseLocaleNumber('   ')).toBeNull();
  });

  it('parses deliberate zero', () => {
    expect(parseLocaleNumber('0')).toBe(0);
    expect(parseLocaleNumber('0,0')).toBe(0);
  });

  it('accepts locale decimals', () => {
    expect(parseLocaleNumber('12,5')).toBe(12.5);
    expect(parseLocaleNumber('12.5')).toBe(12.5);
    expect(parseLocaleNumber('1.250,5')).toBe(1250.5);
  });

  it('rejects non-finite / garbage', () => {
    expect(Number.isNaN(parseLocaleNumber('abc') as number)).toBe(true);
    expect(Number.isNaN(parseLocaleNumber('Infinity') as number)).toBe(true);
  });
});

describe('parseManualMealInput', () => {
  const base = {
    name: 'Ovos mexidos',
    calories: '220',
    protein: '18',
    carbs: '2',
    fat: '14',
    slot: 'breakfast',
    date: '2026-12-18',
  };

  it('accepts a valid manual meal', () => {
    const result = parseManualMealInput(base);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.name).toBe('Ovos mexidos');
    expect(result.value.calories).toBe(220);
    expect(result.value.protein).toBe(18);
  });

  it('rejects missing name', () => {
    const result = parseManualMealInput({ ...base, name: '  ' });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.name).toBeTruthy();
  });

  it('rejects missing nutritional fields', () => {
    const result = parseManualMealInput({
      ...base,
      calories: '',
      protein: '',
      carbs: '',
      fat: '',
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.calories).toBeTruthy();
    expect(result.errors.protein).toBeTruthy();
    expect(result.errors.carbs).toBeTruthy();
    expect(result.errors.fat).toBeTruthy();
  });

  it('allows deliberate zeros', () => {
    const result = parseManualMealInput({
      ...base,
      calories: '0',
      protein: '0',
      carbs: '0',
      fat: '0',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.calories).toBe(0);
    expect(result.value.protein).toBe(0);
  });

  it('rejects negatives and non-finite', () => {
    expect(parseManualMealInput({ ...base, calories: '-1' }).ok).toBe(false);
    expect(parseManualMealInput({ ...base, protein: 'NaN' }).ok).toBe(false);
  });

  it('parses decimal macros', () => {
    const result = parseManualMealInput({
      ...base,
      protein: '18,5',
      carbs: '2.25',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.protein).toBe(18.5);
    expect(result.value.carbs).toBe(2.25);
  });

  it('rejects invalid date', () => {
    const result = parseManualMealInput({ ...base, date: '18/12/2026' });
    expect(result.ok).toBe(false);
  });
});
