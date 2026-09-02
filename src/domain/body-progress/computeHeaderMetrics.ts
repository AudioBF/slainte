import { computeDistanceToTargetKg } from './computeTargetProgress';
import { computeWeightDelta } from './computeWeightDelta';
import {
  deriveCurrentWeight,
  derivePreviousWeight,
  deriveStartingWeight,
} from './normalizeBodyProgressEntries';
import type { BodyHeaderMetrics, BodyProgressEntry } from './types';

export function computeHeaderMetrics(
  entries: readonly BodyProgressEntry[],
  targetWeightKg: number | null,
): BodyHeaderMetrics {
  const currentWeightKg = deriveCurrentWeight(entries);
  const startingWeightKg = deriveStartingWeight(entries);
  const previousKg = derivePreviousWeight(entries);
  return {
    currentWeightKg,
    startingWeightKg,
    deltaFromStartKg: computeWeightDelta(startingWeightKg, currentWeightKg),
    deltaFromPreviousKg: computeWeightDelta(previousKg, currentWeightKg),
    distanceToTargetKg: computeDistanceToTargetKg(currentWeightKg, targetWeightKg),
  };
}
