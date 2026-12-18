import type { MacroTotals } from '../../types';
import {
  selectWeekNutritionComparison,
  type SelectWeekNutritionComparisonInput,
  type WeekDayComparison,
  type WeekNutritionComparison,
} from '../../store/selectors/dayTargets';

export type NutritionDayRecordKind = 'future' | 'no_log' | 'logged_zero' | 'logged_positive';

export type NutritionHistoryDay = WeekDayComparison & {
  recordKind: NutritionDayRecordKind;
  /** Chart value: actual calories only when logged; null when missing/future (never invent 0). */
  chartCalories: number | null;
};

export type NutritionHistoryWeek = {
  comparison: WeekNutritionComparison;
  days: NutritionHistoryDay[];
  /** True when at least one day has meal records (including deliberate zero-calorie days). */
  hasRecords: boolean;
  recordedDays: number;
  averageActualMacros: MacroTotals | null;
  /** Current base target — for display captions only, never as confirmed historical target. */
  currentBaseCalories: number;
};

function classifyDay(day: WeekDayComparison): NutritionDayRecordKind {
  if (day.status === 'future') return 'future';
  if (day.status === 'no_log') return 'no_log';
  const calories = day.actual?.calories ?? 0;
  return calories > 0 ? 'logged_positive' : 'logged_zero';
}

/**
 * Seven-day nutrition history from logged meals only.
 * Planned meals are never included (selectActualForDate sums LoggedMeal only).
 * Missing days stay null on the chart — not plotted as zero consumption.
 */
export function selectNutritionHistoryWeek(
  input: SelectWeekNutritionComparisonInput & { currentBaseCalories: number },
): NutritionHistoryWeek | null {
  const comparison = selectWeekNutritionComparison(input);
  if (!comparison) return null;

  const days: NutritionHistoryDay[] = comparison.perDay.map((day) => {
    const recordKind = classifyDay(day);
    return {
      ...day,
      recordKind,
      chartCalories: day.status === 'logged' ? (day.actual?.calories ?? 0) : null,
    };
  });

  const logged = days.filter((d) => d.status === 'logged');
  const hasRecords = logged.length > 0;

  let averageActualMacros: MacroTotals | null = null;
  if (logged.length > 0) {
    const totals = logged.reduce(
      (acc, d) => ({
        calories: acc.calories + (d.actual?.calories ?? 0),
        protein: acc.protein + (d.actual?.protein ?? 0),
        carbs: acc.carbs + (d.actual?.carbs ?? 0),
        fat: acc.fat + (d.actual?.fat ?? 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
    averageActualMacros = {
      calories: Math.round(totals.calories / logged.length),
      protein: Math.round(totals.protein / logged.length),
      carbs: Math.round(totals.carbs / logged.length),
      fat: Math.round(totals.fat / logged.length),
    };
  }

  return {
    comparison,
    days,
    hasRecords,
    recordedDays: logged.length,
    averageActualMacros,
    currentBaseCalories: input.currentBaseCalories,
  };
}

/** Prefer meal presence over positive calorie totals. */
export function hasNutritionRecordsFromMeals(
  days: Array<{ status: string; mealCount: number }>,
): boolean {
  return days.some((d) => d.status === 'logged' || d.mealCount > 0);
}
