import { getDublinDateISO, isValidCivilDateISO } from '../day-targets';
import {
  isTargetDirection,
  type BodyProfile,
  type BodyProgressEntry,
  type TargetDirection,
} from './types';

const WEIGHT_MIN = 20;
const WEIGHT_MAX = 400;
const HEIGHT_MIN = 50;
const HEIGHT_MAX = 250;
const MEASURE_MIN = 10;
const MEASURE_MAX = 300;
const NOTES_MAX = 500;

export type BodyValidationIssue = {
  field: string;
  message: string;
};

export type ValidateBodyEntryInput = {
  dateISO: string;
  weightKg: number;
  waistCm?: number | null;
  chestCm?: number | null;
  hipsCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  notes?: string | null;
};

export type ValidateBodyEntryResult =
  | { ok: true; issues: [] }
  | { ok: false; issues: BodyValidationIssue[] };

function finitePositiveInRange(
  value: number | null | undefined,
  min: number,
  max: number,
): boolean {
  return value != null && Number.isFinite(value) && value > 0 && value >= min && value <= max;
}

function optionalMeasureOk(value: number | null | undefined): boolean {
  if (value == null) return true;
  return finitePositiveInRange(value, MEASURE_MIN, MEASURE_MAX);
}

export function validateWeightKg(weightKg: unknown): boolean {
  return typeof weightKg === 'number' && finitePositiveInRange(weightKg, WEIGHT_MIN, WEIGHT_MAX);
}

export function validateHeightCm(heightCm: unknown): boolean {
  if (heightCm == null) return true;
  return typeof heightCm === 'number' && finitePositiveInRange(heightCm, HEIGHT_MIN, HEIGHT_MAX);
}

export function validateTargetWeightKg(targetWeightKg: unknown): boolean {
  if (targetWeightKg == null) return true;
  return (
    typeof targetWeightKg === 'number' &&
    finitePositiveInRange(targetWeightKg, WEIGHT_MIN, WEIGHT_MAX)
  );
}

export function validateBodyProgressEntryInput(
  input: ValidateBodyEntryInput,
): ValidateBodyEntryResult {
  const issues: BodyValidationIssue[] = [];

  if (!isValidCivilDateISO(input.dateISO)) {
    issues.push({ field: 'dateISO', message: 'Data civil inválida.' });
  }
  if (!validateWeightKg(input.weightKg)) {
    issues.push({ field: 'weightKg', message: 'Peso obrigatório, maior que zero.' });
  }
  if (!optionalMeasureOk(input.waistCm)) {
    issues.push({ field: 'waistCm', message: 'Cintura inválida.' });
  }
  if (!optionalMeasureOk(input.chestCm)) {
    issues.push({ field: 'chestCm', message: 'Peito inválido.' });
  }
  if (!optionalMeasureOk(input.hipsCm)) {
    issues.push({ field: 'hipsCm', message: 'Quadril inválido.' });
  }
  if (!optionalMeasureOk(input.armCm)) {
    issues.push({ field: 'armCm', message: 'Braço inválido.' });
  }
  if (!optionalMeasureOk(input.thighCm)) {
    issues.push({ field: 'thighCm', message: 'Coxa inválida.' });
  }
  if (input.notes != null && (typeof input.notes !== 'string' || input.notes.length > NOTES_MAX)) {
    issues.push({ field: 'notes', message: 'Notas demasiado longas.' });
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, issues: [] };
}

export function validateBodyProfile(profile: Partial<BodyProfile>): ValidateBodyEntryResult {
  const issues: BodyValidationIssue[] = [];
  if (profile.heightCm !== undefined && !validateHeightCm(profile.heightCm)) {
    issues.push({ field: 'heightCm', message: 'Altura inválida.' });
  }
  if (profile.targetWeightKg !== undefined && !validateTargetWeightKg(profile.targetWeightKg)) {
    issues.push({ field: 'targetWeightKg', message: 'Peso-alvo inválido.' });
  }
  if (
    profile.targetDirection !== undefined &&
    !isTargetDirection(profile.targetDirection)
  ) {
    issues.push({ field: 'targetDirection', message: 'Direção inválida.' });
  }
  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, issues: [] };
}

export function defaultDublinDateISO(now: Date = new Date()): string {
  return getDublinDateISO(now);
}

export function findEntryByDateISO(
  entries: readonly BodyProgressEntry[],
  dateISO: string,
): BodyProgressEntry | null {
  return entries.find((entry) => entry.dateISO === dateISO) ?? null;
}

export function wouldViolateUniqueDate(
  entries: readonly BodyProgressEntry[],
  dateISO: string,
  exceptId?: string,
): boolean {
  return entries.some(
    (entry) => entry.dateISO === dateISO && entry.id !== exceptId,
  );
}

export function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : NaN;
}

export { isTargetDirection };
export type { TargetDirection };
