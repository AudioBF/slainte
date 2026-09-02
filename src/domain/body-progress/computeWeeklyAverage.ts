import { roundKg } from './computeWeightDelta';
import { civilDaysBetween, type BodyProgressEntry } from './types';
import { sortEntriesAscending } from './normalizeBodyProgressEntries';

/** Média dos pesos cuja data está nos 7 dias civis que terminam no último registro. */
export function computeWeeklyAverage(
  entries: readonly BodyProgressEntry[],
): number | null {
  const sorted = sortEntriesAscending(entries);
  if (sorted.length === 0) return null;
  const last = sorted[sorted.length - 1];
  const inWindow = sorted.filter((entry) => {
    const span = civilDaysBetween(entry.dateISO, last.dateISO);
    return span != null && span >= 0 && span <= 7;
  });
  if (inWindow.length === 0) return null;
  const sum = inWindow.reduce((acc, entry) => acc + entry.weightKg, 0);
  return roundKg(sum / inWindow.length);
}
