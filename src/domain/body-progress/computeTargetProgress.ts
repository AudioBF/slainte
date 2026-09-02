import { roundKg } from './computeWeightDelta';
import type { TargetDirection } from './types';

/**
 * Progresso 0–100 em direção ao alvo, a partir do peso inicial derivado.
 * `recompose` não tem lógica extra — devolve null.
 * Sem start/current/target, ou start === target (exceto maintain), null.
 */
export function computeTargetProgress(
  currentKg: number | null,
  targetKg: number | null,
  direction: TargetDirection,
  startKg: number | null = null,
): number | null {
  if (direction === 'recompose') return null;
  if (currentKg == null || targetKg == null) return null;
  if (!Number.isFinite(currentKg) || !Number.isFinite(targetKg)) return null;

  if (direction === 'maintain') {
    const distance = Math.abs(currentKg - targetKg);
    if (distance <= 1) return 100;
    if (startKg == null || !Number.isFinite(startKg) || startKg === targetKg) {
      return null;
    }
    const total = Math.abs(startKg - targetKg);
    if (total === 0) return null;
    const remaining = Math.abs(currentKg - targetKg);
    return clampPercent(((total - remaining) / total) * 100);
  }

  if (startKg == null || !Number.isFinite(startKg) || startKg === targetKg) {
    return null;
  }

  if (direction === 'lose') {
    if (currentKg <= targetKg) return 100;
    const total = startKg - targetKg;
    if (total <= 0) return null;
    return clampPercent(((startKg - currentKg) / total) * 100);
  }

  if (direction === 'gain') {
    if (currentKg >= targetKg) return 100;
    const total = targetKg - startKg;
    if (total <= 0) return null;
    return clampPercent(((currentKg - startKg) / total) * 100);
  }

  return null;
}

export function computeDistanceToTargetKg(
  currentKg: number | null,
  targetKg: number | null,
): number | null {
  if (currentKg == null || targetKg == null) return null;
  if (!Number.isFinite(currentKg) || !Number.isFinite(targetKg)) return null;
  return roundKg(currentKg - targetKg);
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 100) return 100;
  return roundKg(value);
}
