import { describe, expect, it } from 'vitest';
import type { LoggedMeal, PlannedMeal } from '../../types';
import { selectDiaryTimeline } from './selectDiaryTimeline';

const planned: PlannedMeal[] = [
  {
    id: 'p-lunch',
    dayIndex: 3, // Thursday
    slot: 'lunch',
    time: '13:00',
    name: 'Salmão',
    calories: 500,
    protein: 40,
    carbs: 30,
    fat: 20,
  },
  {
    id: 'p-dinner',
    dayIndex: 3,
    slot: 'dinner',
    time: '19:30',
    name: 'Omelete',
    calories: 400,
    protein: 30,
    carbs: 10,
    fat: 25,
  },
];

describe('selectDiaryTimeline', () => {
  it('merges logged and unlogged planned without counting planned as consumed', () => {
    const logged: LoggedMeal[] = [
      {
        id: 'l1',
        date: '2026-12-17', // Thursday
        slot: 'breakfast',
        name: 'Aveia',
        components: [
          {
            id: 'c1',
            name: 'Aveia',
            weightGrams: 80,
            calories: 300,
            protein: 10,
            carbs: 50,
            fat: 5,
          },
        ],
      },
    ];

    const timeline = selectDiaryTimeline({
      dateISO: '2026-12-17',
      todayISO: '2026-12-17',
      loggedMeals: logged,
      plannedMeals: planned,
    });

    expect(timeline.items).toHaveLength(3);
    expect(timeline.items.filter((i) => i.kind === 'logged')).toHaveLength(1);
    expect(timeline.items.filter((i) => i.kind === 'planned')).toHaveLength(2);
    const plannedCalories = timeline.items
      .filter((i) => i.kind === 'planned')
      .reduce((sum, i) => sum + (i.kind === 'planned' ? i.meal.calories : 0), 0);
    // Consumers must not add planned into actual — helper only exposes them as planned rows.
    expect(plannedCalories).toBe(900);
  });

  it('omits planned rows already logged and marks canRegister only for today', () => {
    const logged: LoggedMeal[] = [
      {
        id: 'l2',
        date: '2026-12-17',
        slot: 'lunch',
        name: 'Salmão',
        fromPlan: true,
        plannedMealId: 'p-lunch',
        components: [
          {
            id: 'c2',
            name: 'Salmão',
            weightGrams: 0,
            calories: 500,
            protein: 40,
            carbs: 30,
            fat: 20,
          },
        ],
      },
    ];

    const today = selectDiaryTimeline({
      dateISO: '2026-12-17',
      todayISO: '2026-12-17',
      loggedMeals: logged,
      plannedMeals: planned,
    });
    expect(today.items.filter((i) => i.kind === 'planned')).toHaveLength(1);
    expect(today.items.find((i) => i.kind === 'planned' && i.meal.id === 'p-dinner')).toMatchObject({
      canRegister: true,
    });

    const past = selectDiaryTimeline({
      dateISO: '2026-12-17',
      todayISO: '2026-12-18',
      loggedMeals: logged,
      plannedMeals: planned,
    });
    expect(past.items.find((i) => i.kind === 'planned')).toMatchObject({ canRegister: false });
  });

  it('handles missing plan', () => {
    const timeline = selectDiaryTimeline({
      dateISO: '2026-12-17',
      todayISO: '2026-12-17',
      loggedMeals: [],
      plannedMeals: [],
    });
    expect(timeline.items).toHaveLength(0);
    expect(timeline.planAvailableForDate).toBe(false);
  });
});
