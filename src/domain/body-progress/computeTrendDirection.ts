import { computeWeeklyChange } from './computeWeeklyChange';
import {
  FLAT_KG_PER_WEEK,
  MIN_TREND_ENTRIES,
  MIN_TREND_SPAN_DAYS,
  civilDaysBetween,
  type BodyProgressEntry,
  type TrendDirection,
} from './types';
import { sortEntriesAscending } from './normalizeBodyProgressEntries';

export function hasSufficientTrendSample(
  entries: readonly BodyProgressEntry[],
): boolean {
  const sorted = sortEntriesAscending(entries);
  if (sorted.length < MIN_TREND_ENTRIES) return false;
  const span = civilDaysBetween(sorted[0].dateISO, sorted[sorted.length - 1].dateISO);
  return span != null && span >= MIN_TREND_SPAN_DAYS;
}

export function computeTrendDirection(
  entries: readonly BodyProgressEntry[],
  minPoints: number = MIN_TREND_ENTRIES,
): TrendDirection {
  const sorted = sortEntriesAscending(entries);
  if (sorted.length < minPoints) return 'insufficient';
  if (!hasSufficientTrendSample(sorted)) return 'insufficient';
  const weekly = computeWeeklyChange(sorted);
  if (weekly == null) return 'insufficient';
  if (Math.abs(weekly) < FLAT_KG_PER_WEEK) return 'flat';
  return weekly > 0 ? 'up' : 'down';
}
