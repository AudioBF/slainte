import type { MacroGoals, MacroTotals } from '../../types';

export type RemainingNutrition = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  caloriesOver: number;
  caloriesLabel: string;
  hasTarget: boolean;
};

/**
 * Remaining = target − actual (floored at 0).
 * When over target, caloriesOver > 0 and label is neutral ("Acima da meta por N kcal").
 * Missing/zero targets never produce NaN or Infinity percentages.
 */
export function selectRemainingNutrition(
  actual: MacroTotals,
  target: MacroGoals | null | undefined,
): RemainingNutrition {
  const hasTarget = Boolean(target && Number.isFinite(target.calories) && target.calories > 0);
  const safe = {
    calories: Number.isFinite(target?.calories) ? Math.max(0, target!.calories) : 0,
    protein: Number.isFinite(target?.protein) ? Math.max(0, target!.protein) : 0,
    carbs: Number.isFinite(target?.carbs) ? Math.max(0, target!.carbs) : 0,
    fat: Number.isFinite(target?.fat) ? Math.max(0, target!.fat) : 0,
  };
  const actualSafe = {
    calories: Number.isFinite(actual.calories) ? Math.max(0, actual.calories) : 0,
    protein: Number.isFinite(actual.protein) ? Math.max(0, actual.protein) : 0,
    carbs: Number.isFinite(actual.carbs) ? Math.max(0, actual.carbs) : 0,
    fat: Number.isFinite(actual.fat) ? Math.max(0, actual.fat) : 0,
  };

  const caloriesOver = hasTarget ? Math.max(0, Math.round(actualSafe.calories - safe.calories)) : 0;
  const remainingCalories = hasTarget
    ? Math.max(0, Math.round(safe.calories - actualSafe.calories))
    : 0;

  let caloriesLabel = 'Sem meta calórica';
  if (hasTarget) {
    caloriesLabel =
      caloriesOver > 0
        ? `Acima da meta por ${caloriesOver} kcal`
        : `Restam ${remainingCalories} kcal`;
  }

  return {
    calories: remainingCalories,
    protein: Math.max(0, Math.round(safe.protein - actualSafe.protein)),
    carbs: Math.max(0, Math.round(safe.carbs - actualSafe.carbs)),
    fat: Math.max(0, Math.round(safe.fat - actualSafe.fat)),
    caloriesOver,
    caloriesLabel,
    hasTarget,
  };
}
