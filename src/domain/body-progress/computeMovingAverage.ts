import { roundKg } from './computeWeightDelta';
import { civilDaysBetween, type BodyProgressEntry } from './types';
import { sortEntriesAscending } from './normalizeBodyProgressEntries';

export type MovingAveragePoint = {
  dateISO: string;
  valueKg: number;
};

/**
 * Média móvel simples: para cada ponto, média dos pesos cuja data está
 * nos `windowDays` anteriores (inclusive).
 */
export function computeMovingAverage(
  entries: readonly BodyProgressEntry[],
  windowDays: number,
): MovingAveragePoint[] {
  if (windowDays < 1) return [];
  const sorted = sortEntriesAscending(entries);
  return sorted.map((point, index) => {
    const window: number[] = [];
    for (let i = 0; i <= index; i++) {
      const span = civilDaysBetween(sorted[i].dateISO, point.dateISO);
      if (span != null && span <= windowDays - 1) {
        window.push(sorted[i].weightKg);
      }
    }
    const sum = window.reduce((acc, kg) => acc + kg, 0);
    return {
      dateISO: point.dateISO,
      valueKg: roundKg(sum / window.length),
    };
  });
}
