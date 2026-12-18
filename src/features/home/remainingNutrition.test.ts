import { describe, expect, it } from 'vitest';
import { selectRemainingNutrition } from './remainingNutrition';

describe('selectRemainingNutrition', () => {
  it('computes remaining under target', () => {
    const r = selectRemainingNutrition(
      { calories: 1000, protein: 50, carbs: 100, fat: 30 },
      { calories: 2000, protein: 150, carbs: 200, fat: 70 },
    );
    expect(r.calories).toBe(1000);
    expect(r.protein).toBe(100);
    expect(r.caloriesOver).toBe(0);
    expect(r.caloriesLabel).toBe('Restam 1000 kcal');
  });

  it('reports over-target neutrally without negative remaining', () => {
    const r = selectRemainingNutrition(
      { calories: 2500, protein: 180, carbs: 300, fat: 90 },
      { calories: 2000, protein: 150, carbs: 200, fat: 70 },
    );
    expect(r.calories).toBe(0);
    expect(r.caloriesOver).toBe(500);
    expect(r.caloriesLabel).toBe('Acima da meta por 500 kcal');
  });

  it('handles missing targets without invalid percentages', () => {
    const r = selectRemainingNutrition(
      { calories: 500, protein: 20, carbs: 40, fat: 10 },
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
    expect(r.hasTarget).toBe(false);
    expect(r.caloriesLabel).toBe('Sem meta calórica');
    expect(Number.isFinite(r.calories)).toBe(true);
  });
});
