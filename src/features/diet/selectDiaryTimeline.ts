import { SLOT_ORDER } from '../../constants/meals';
import { getDublinWeekday } from '../../domain/day-targets';
import { isPlannedMealLoggedToday, isoToDayIndex, sumComponentMacros } from '../../store/selectors';
import type { LoggedMeal, PlannedMeal } from '../../types';

export type DiaryTimelineItem =
  | {
      kind: 'logged';
      id: string;
      sortKey: string;
      meal: LoggedMeal;
      calories: number;
      fromPhoto: boolean;
      linkedPlannedMealId?: string;
    }
  | {
      kind: 'planned';
      id: string;
      sortKey: string;
      meal: PlannedMeal;
      alreadyLogged: boolean;
      canRegister: boolean;
    };

export type DiaryTimeline = {
  dateISO: string;
  dayIndex: number;
  items: DiaryTimelineItem[];
  planAvailableForDate: boolean;
  note: string | null;
};

function dayIndexForDate(dateISO: string): number {
  const dublin = getDublinWeekday(dateISO);
  if (dublin != null) return dublin;
  return isoToDayIndex(dateISO);
}

/**
 * Merge logged meals for `dateISO` with planned meals for that weekday.
 * Planned meals are never counted as consumed; already-logged planned slots
 * are marked and omitted as open planned rows.
 */
export function selectDiaryTimeline(input: {
  dateISO: string;
  todayISO: string;
  loggedMeals: LoggedMeal[];
  plannedMeals: PlannedMeal[];
  /** When false, only logged meals are shown (legacy week without a plan). */
  includePlan?: boolean;
}): DiaryTimeline {
  const { dateISO, todayISO, loggedMeals, plannedMeals } = input;
  const includePlan = input.includePlan !== false;
  const dayIndex = dayIndexForDate(dateISO);
  const isToday = dateISO === todayISO;
  const hasAnyPlan = plannedMeals.length > 0;
  const planAvailableForDate = includePlan && hasAnyPlan;

  const logged = loggedMeals
    .filter((m) => m.date === dateISO)
    .map((meal): DiaryTimelineItem => {
      const totals = sumComponentMacros(meal.components);
      return {
        kind: 'logged',
        id: `logged:${meal.id}`,
        sortKey: `${SLOT_ORDER[meal.slot]}:${meal.id}`,
        meal,
        calories: totals.calories,
        fromPhoto: !meal.fromPlan,
        linkedPlannedMealId: meal.plannedMealId,
      };
    });

  const loggedPlannedIds = new Set(
    loggedMeals
      .filter((m) => m.date === dateISO && m.plannedMealId)
      .map((m) => m.plannedMealId as string),
  );

  const planned: DiaryTimelineItem[] = [];
  if (planAvailableForDate) {
    for (const meal of plannedMeals.filter((m) => m.dayIndex === dayIndex)) {
      const alreadyLogged =
        loggedPlannedIds.has(meal.id) ||
        (isToday && isPlannedMealLoggedToday(loggedMeals, meal.id));
      if (alreadyLogged) continue;
      planned.push({
        kind: 'planned',
        id: `planned:${meal.id}`,
        sortKey: `${SLOT_ORDER[meal.slot]}:planned:${meal.id}`,
        meal,
        alreadyLogged: false,
        canRegister: isToday,
      });
    }
  }

  const items = [...logged, ...planned].sort((a, b) =>
    a.sortKey < b.sortKey ? -1 : a.sortKey > b.sortKey ? 1 : 0,
  );

  let note: string | null = null;
  if (!hasAnyPlan) {
    note = null;
  } else if (!planAvailableForDate) {
    note = 'Plano disponível apenas para a semana atual';
  }

  return {
    dateISO,
    dayIndex,
    items,
    planAvailableForDate,
    note,
  };
}
