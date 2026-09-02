export function computeWeightDelta(
  startKg: number | null,
  currentKg: number | null,
): number | null {
  if (startKg == null || currentKg == null) return null;
  if (!Number.isFinite(startKg) || !Number.isFinite(currentKg)) return null;
  return roundKg(currentKg - startKg);
}

export function roundKg(value: number): number {
  return Math.round(value * 100) / 100;
}
