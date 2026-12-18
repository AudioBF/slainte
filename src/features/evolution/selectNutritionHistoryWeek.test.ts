import { describe, expect, it } from 'vitest';
import type { LoggedMeal } from '../../types';
import {
  hasNutritionRecordsFromMeals,
  selectNutritionHistoryWeek,
} from './selectNutritionHistoryWeek';

const emptyProfile = {
  dailyGoals: { calories: 2000, protein: 150, carbs: 200, fat: 70 },
};

function meal(
  date: string,
  calories: number,
  extras?: Partial<LoggedMeal['components'][0]>,
): LoggedMeal {
  return {
    id: `m-${date}-${calories}`,
    date,
    slot: 'lunch',
    name: 'Test',
    components: [
      {
        id: 'c1',
        name: 'Item',
        weightGrams: 100,
        calories,
        protein: extras?.protein ?? 10,
        carbs: extras?.carbs ?? 20,
        fat: extras?.fat ?? 5,
      },
    ],
  };
}

describe('selectNutritionHistoryWeek', () => {
  it('treats meal presence as records even when calories are zero', () => {
    const today = '2026-12-17'; // Thursday
    const history = selectNutritionHistoryWeek({
      profile: emptyProfile,
      dayTypeTemplates: [],
      weeklySchedule: { entries: [] },
      dailyTargetOverrides: [],
      loggedMeals: [meal(today, 0)],
      referenceDateISO: today,
      todayISO: today,
      flagEnabled: false,
      currentBaseCalories: 2000,
    });
    expect(history).not.toBeNull();
    expect(history!.hasRecords).toBe(true);
    expect(history!.recordedDays).toBe(1);
    const day = history!.days.find((d) => d.dateISO === today)!;
    expect(day.recordKind).toBe('logged_zero');
    expect(day.chartCalories).toBe(0);
  });

  it('keeps missing days as no_log with null chart calories', () => {
    const today = '2026-12-17';
    const history = selectNutritionHistoryWeek({
      profile: emptyProfile,
      dayTypeTemplates: [],
      weeklySchedule: { entries: [] },
      dailyTargetOverrides: [],
      loggedMeals: [meal('2026-12-15', 500)],
      referenceDateISO: today,
      todayISO: today,
      flagEnabled: false,
      currentBaseCalories: 2000,
    });
    const missing = history!.days.find((d) => d.dateISO === '2026-12-16')!;
    expect(missing.status).toBe('no_log');
    expect(missing.chartCalories).toBeNull();
    expect(missing.recordKind).toBe('no_log');
  });

  it('averages macros only over recorded days', () => {
    const today = '2026-12-17';
    const history = selectNutritionHistoryWeek({
      profile: emptyProfile,
      dayTypeTemplates: [],
      weeklySchedule: { entries: [] },
      dailyTargetOverrides: [],
      loggedMeals: [
        meal('2026-12-15', 1000, { protein: 40, carbs: 100, fat: 20 }),
        meal('2026-12-16', 2000, { protein: 80, carbs: 200, fat: 40 }),
      ],
      referenceDateISO: today,
      todayISO: today,
      flagEnabled: false,
      currentBaseCalories: 2000,
    });
    expect(history!.recordedDays).toBe(2);
    expect(history!.averageActualMacros).toEqual({
      calories: 1500,
      protein: 60,
      carbs: 150,
      fat: 30,
    });
  });

  it('excludes planned meals by construction (only LoggedMeal input)', () => {
    const today = '2026-12-17';
    const history = selectNutritionHistoryWeek({
      profile: emptyProfile,
      dayTypeTemplates: [],
      weeklySchedule: { entries: [] },
      dailyTargetOverrides: [],
      loggedMeals: [],
      referenceDateISO: today,
      todayISO: today,
      flagEnabled: false,
      currentBaseCalories: 2000,
    });
    expect(history!.hasRecords).toBe(false);
    expect(history!.averageActualMacros).toBeNull();
  });
});

describe('hasNutritionRecordsFromMeals', () => {
  it('detects records from mealCount, not calorie sign', () => {
    expect(
      hasNutritionRecordsFromMeals([
        { status: 'logged', mealCount: 1 },
        { status: 'no_log', mealCount: 0 },
      ]),
    ).toBe(true);
    expect(hasNutritionRecordsFromMeals([{ status: 'no_log', mealCount: 0 }])).toBe(false);
  });
});
