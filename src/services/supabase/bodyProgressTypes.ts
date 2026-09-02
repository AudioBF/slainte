import {
  createEmptyBodyProfile,
  isTargetDirection,
  type BodyProfile,
  type BodyProgressEntry,
} from '../../domain/body-progress';

export type CloudBodyProfileRow = {
  height_cm: number | string | null;
  target_weight_kg: number | string | null;
  target_direction: string | null;
};

export type CloudBodyEntryRow = {
  id: string;
  user_id: string;
  date_iso: string;
  weight_kg: number | string;
  waist_cm: number | string | null;
  chest_cm: number | string | null;
  hips_cm: number | string | null;
  arm_cm: number | string | null;
  thigh_cm: number | string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

function toNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function rowToBodyProfile(row: CloudBodyProfileRow | null | undefined): BodyProfile {
  const empty = createEmptyBodyProfile();
  if (!row) return empty;
  return {
    heightCm: toNumber(row.height_cm),
    targetWeightKg: toNumber(row.target_weight_kg),
    targetDirection: isTargetDirection(row.target_direction)
      ? row.target_direction
      : empty.targetDirection,
  };
}

export function bodyProfileToRow(profile: BodyProfile): {
  height_cm: number | null;
  target_weight_kg: number | null;
  target_direction: BodyProfile['targetDirection'];
} {
  return {
    height_cm: profile.heightCm,
    target_weight_kg: profile.targetWeightKg,
    target_direction: profile.targetDirection,
  };
}

export function rowToBodyEntry(row: CloudBodyEntryRow): BodyProgressEntry | null {
  const weightKg = toNumber(row.weight_kg);
  if (!weightKg || !row.id || !row.user_id || !row.date_iso) return null;
  const dateISO =
    typeof row.date_iso === 'string' ? row.date_iso.slice(0, 10) : String(row.date_iso);
  return {
    id: row.id,
    userId: row.user_id,
    dateISO,
    weightKg,
    waistCm: toNumber(row.waist_cm),
    chestCm: toNumber(row.chest_cm),
    hipsCm: toNumber(row.hips_cm),
    armCm: toNumber(row.arm_cm),
    thighCm: toNumber(row.thigh_cm),
    notes: row.notes ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function bodyEntryToRow(entry: BodyProgressEntry): Omit<CloudBodyEntryRow, 'date_iso'> & {
  date_iso: string;
} {
  return {
    id: entry.id,
    user_id: entry.userId,
    date_iso: entry.dateISO,
    weight_kg: entry.weightKg,
    waist_cm: entry.waistCm ?? null,
    chest_cm: entry.chestCm ?? null,
    hips_cm: entry.hipsCm ?? null,
    arm_cm: entry.armCm ?? null,
    thigh_cm: entry.thighCm ?? null,
    notes: entry.notes ?? null,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  };
}
