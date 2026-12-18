/**
 * Pure parsing/validation for manual meal registration.
 * Blank inputs stay blank (null); deliberate "0" is a finite zero.
 * Locale-aware: accepts "," or "." as decimal separator.
 */

export type ManualMealNumericField = 'calories' | 'protein' | 'carbs' | 'fat' | 'weightGrams';

export type ManualMealRawInput = {
  name: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  weightGrams?: string;
  slot: string;
  date: string;
};

export type ParsedManualMeal = {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  weightGrams: number;
  slot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  date: string;
};

export type ManualMealParseResult =
  | { ok: true; value: ParsedManualMeal }
  | { ok: false; errors: Partial<Record<keyof ManualMealRawInput | 'form', string>> };

const SLOTS = new Set(['breakfast', 'lunch', 'dinner', 'snack']);

/** Normalize locale decimals ("1,5" → 1.5) without inventing values for blanks. */
export function parseLocaleNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  // Allow thousands separators only when a decimal comma/dot is present.
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed;
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return NaN;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : NaN;
}

function requireNonNegative(
  raw: string,
  field: ManualMealNumericField,
  errors: Partial<Record<keyof ManualMealRawInput | 'form', string>>,
): number | undefined {
  const parsed = parseLocaleNumber(raw);
  if (parsed === null) {
    errors[field] = 'Obrigatório';
    return undefined;
  }
  if (!Number.isFinite(parsed)) {
    errors[field] = 'Número inválido';
    return undefined;
  }
  if (parsed < 0) {
    errors[field] = 'Não pode ser negativo';
    return undefined;
  }
  return parsed;
}

export function parseManualMealInput(input: ManualMealRawInput): ManualMealParseResult {
  const errors: Partial<Record<keyof ManualMealRawInput | 'form', string>> = {};

  const name = input.name.trim();
  if (!name) {
    errors.name = 'Informe o nome da refeição';
  }

  if (!SLOTS.has(input.slot)) {
    errors.slot = 'Tipo de refeição inválido';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.date = 'Data inválida';
  }

  const calories = requireNonNegative(input.calories, 'calories', errors);
  const protein = requireNonNegative(input.protein, 'protein', errors);
  const carbs = requireNonNegative(input.carbs, 'carbs', errors);
  const fat = requireNonNegative(input.fat, 'fat', errors);

  let weightGrams = 0;
  if (input.weightGrams != null && input.weightGrams.trim() !== '') {
    const w = requireNonNegative(input.weightGrams, 'weightGrams', errors);
    if (w !== undefined) weightGrams = w;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      name,
      calories: calories!,
      protein: protein!,
      carbs: carbs!,
      fat: fat!,
      weightGrams,
      slot: input.slot as ParsedManualMeal['slot'],
      date: input.date,
    },
  };
}
