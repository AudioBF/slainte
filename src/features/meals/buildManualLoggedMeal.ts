import { createId } from '../../lib/id';
import type { LoggedMeal } from '../../types';
import type { ParsedManualMeal } from './parseManualMealInput';

export type BuildManualLoggedMealInput = ParsedManualMeal & {
  plannedMealId?: string;
  id?: string;
  componentId?: string;
};

/** Build a LoggedMeal from validated manual input — no invented macros. */
export function buildManualLoggedMeal(input: BuildManualLoggedMealInput): LoggedMeal {
  return {
    id: input.id ?? createId('meal'),
    date: input.date,
    slot: input.slot,
    name: input.name,
    fromPlan: Boolean(input.plannedMealId),
    plannedMealId: input.plannedMealId,
    components: [
      {
        id: input.componentId ?? createId('comp'),
        name: input.name,
        weightGrams: input.weightGrams,
        calories: input.calories,
        protein: input.protein,
        carbs: input.carbs,
        fat: input.fat,
      },
    ],
  };
}
