import { describe, expect, it } from 'vitest';
import { buildManualLoggedMeal } from './buildManualLoggedMeal';

describe('buildManualLoggedMeal', () => {
  it('maps validated input onto LoggedMeal without inventing macros', () => {
    const meal = buildManualLoggedMeal({
      id: 'meal-1',
      componentId: 'comp-1',
      name: 'Iogurte',
      calories: 120,
      protein: 10,
      carbs: 12,
      fat: 3,
      weightGrams: 150,
      slot: 'snack',
      date: '2026-12-18',
    });

    expect(meal.id).toBe('meal-1');
    expect(meal.fromPlan).toBe(false);
    expect(meal.components).toHaveLength(1);
    expect(meal.components[0]).toMatchObject({
      id: 'comp-1',
      name: 'Iogurte',
      calories: 120,
      protein: 10,
      carbs: 12,
      fat: 3,
      weightGrams: 150,
    });
  });

  it('marks planned linkage when plannedMealId is set', () => {
    const meal = buildManualLoggedMeal({
      id: 'meal-2',
      componentId: 'comp-2',
      name: 'Almoço',
      calories: 500,
      protein: 40,
      carbs: 40,
      fat: 15,
      weightGrams: 0,
      slot: 'lunch',
      date: '2026-12-18',
      plannedMealId: 'plan-9',
    });
    expect(meal.fromPlan).toBe(true);
    expect(meal.plannedMealId).toBe('plan-9');
  });
});
