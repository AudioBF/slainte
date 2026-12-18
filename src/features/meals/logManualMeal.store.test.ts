import { beforeEach, describe, expect, it } from 'vitest';
import { sumMacros } from '../../store/selectors';
import { useAppStore } from '../../store/useAppStore';

describe('logManualMeal store action', () => {
  beforeEach(() => {
    useAppStore.setState({
      loggedMeals: [],
      plannedMeals: [],
    });
  });

  it('persists a valid manual meal into daily totals', () => {
    const result = useAppStore.getState().logManualMeal({
      name: 'Iogurte',
      calories: 120,
      protein: 10,
      carbs: 12,
      fat: 3,
      weightGrams: 150,
      slot: 'snack',
      date: '2026-12-18',
    });
    expect(result.ok).toBe(true);
    const meals = useAppStore.getState().loggedMeals;
    expect(meals).toHaveLength(1);
    expect(meals[0].fromPlan).toBe(false);
    expect(sumMacros(meals).calories).toBe(120);
  });

  it('rejects invalid numbers', () => {
    const result = useAppStore.getState().logManualMeal({
      name: 'X',
      calories: Number.NaN,
      protein: 1,
      carbs: 1,
      fat: 1,
      weightGrams: 0,
      slot: 'lunch',
      date: '2026-12-18',
    });
    expect(result).toEqual({ ok: false, reason: 'invalid' });
    expect(useAppStore.getState().loggedMeals).toHaveLength(0);
  });

  it('blocks duplicate planned meal registration', () => {
    const first = useAppStore.getState().logManualMeal({
      name: 'Almoço',
      calories: 500,
      protein: 40,
      carbs: 40,
      fat: 15,
      weightGrams: 0,
      slot: 'lunch',
      date: '2026-12-18',
      plannedMealId: 'plan-1',
    });
    expect(first.ok).toBe(true);
    const second = useAppStore.getState().logManualMeal({
      name: 'Almoço again',
      calories: 500,
      protein: 40,
      carbs: 40,
      fat: 15,
      weightGrams: 0,
      slot: 'lunch',
      date: '2026-12-18',
      plannedMealId: 'plan-1',
    });
    expect(second).toEqual({ ok: false, reason: 'duplicate_planned' });
    expect(useAppStore.getState().loggedMeals).toHaveLength(1);
  });

  it('supports edit and delete of manual meals', () => {
    const created = useAppStore.getState().logManualMeal({
      name: 'Snack',
      calories: 100,
      protein: 5,
      carbs: 10,
      fat: 4,
      weightGrams: 0,
      slot: 'snack',
      date: '2026-12-18',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    useAppStore.getState().updateLoggedMeal(created.mealId, { name: 'Snack editado' });
    expect(useAppStore.getState().loggedMeals[0].name).toBe('Snack editado');
    useAppStore.getState().removeLoggedMeal(created.mealId);
    expect(useAppStore.getState().loggedMeals).toHaveLength(0);
  });

  it('does not call AI — action is sync store-only', () => {
    const before = useAppStore.getState().photoDraft;
    useAppStore.getState().logManualMeal({
      name: 'Manual only',
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      weightGrams: 0,
      slot: 'dinner',
      date: '2026-12-18',
    });
    expect(useAppStore.getState().photoDraft).toBe(before);
  });
});
