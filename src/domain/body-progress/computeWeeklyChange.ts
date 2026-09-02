import { roundKg } from './computeWeightDelta';
import { civilDaysBetween, type BodyProgressEntry } from './types';
import { sortEntriesAscending } from './normalizeBodyProgressEntries';

/**
 * Mudança média em kg/semana entre o primeiro e o último registro.
 * Precisa de pelo menos 2 pontos. Span 0 → null.
 */
export function computeWeeklyChange(
  entries: readonly BodyProgressEntry[],
): number | null {
  const sorted = sortEntriesAscending(entries);
  if (sorted.length < 2) return null;
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const span = civilDaysBetween(first.dateISO, last.dateISO);
  if (span == null || span <= 0) return null;
  const weeks = span / 7;
  return roundKg((last.weightKg - first.weightKg) / weeks);
}
