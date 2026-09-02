import { roundKg } from './computeWeightDelta';

export function computePercentChange(
  startKg: number | null,
  currentKg: number | null,
): number | null {
  if (startKg == null || currentKg == null) return null;
  if (!Number.isFinite(startKg) || !Number.isFinite(currentKg) || startKg === 0) {
    return null;
  }
  return roundKg(((currentKg - startKg) / startKg) * 100);
}
