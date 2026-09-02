import { isValidCivilDateISO } from '../day-targets';

export type TargetDirection = 'lose' | 'gain' | 'maintain' | 'recompose';

export const TARGET_DIRECTIONS: readonly TargetDirection[] = [
  'lose',
  'gain',
  'maintain',
  'recompose',
] as const;

export type BodyProfile = {
  heightCm: number | null;
  targetWeightKg: number | null;
  targetDirection: TargetDirection;
};

export type BodyProgressEntry = {
  id: string;
  userId: string;
  dateISO: string;
  weightKg: number;
  waistCm?: number | null;
  chestCm?: number | null;
  hipsCm?: number | null;
  armCm?: number | null;
  thighCm?: number | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BodyProgressSyncStatus = 'idle' | 'syncing' | 'ok' | 'error';

export type TrendDirection = 'up' | 'down' | 'flat' | 'insufficient';

export type BodyHeaderMetrics = {
  currentWeightKg: number | null;
  startingWeightKg: number | null;
  deltaFromStartKg: number | null;
  deltaFromPreviousKg: number | null;
  distanceToTargetKg: number | null;
};

export const EMPTY_BODY_PROFILE: BodyProfile = {
  heightCm: null,
  targetWeightKg: null,
  targetDirection: 'maintain',
};

export type BodyProgressState = {
  bodyProfile: BodyProfile;
  bodyProgressEntries: BodyProgressEntry[];
  bodyProgressOwnerUserId: string | null;
  bodyProgressSyncStatus: BodyProgressSyncStatus;
  bodyProgressLastSyncedAt: string | null;
};

export function createEmptyBodyProgressState(): BodyProgressState {
  return {
    bodyProfile: createEmptyBodyProfile(),
    bodyProgressEntries: [],
    bodyProgressOwnerUserId: null,
    bodyProgressSyncStatus: 'idle',
    bodyProgressLastSyncedAt: null,
  };
}

export const MIN_TREND_ENTRIES = 3;
export const MIN_TREND_SPAN_DAYS = 14;
/** |kg/semana| abaixo disto conta como estável. */
export const FLAT_KG_PER_WEEK = 0.15;

export function createEmptyBodyProfile(): BodyProfile {
  return {
    heightCm: null,
    targetWeightKg: null,
    targetDirection: 'maintain',
  };
}

export function isTargetDirection(value: unknown): value is TargetDirection {
  return (
    value === 'lose' ||
    value === 'gain' ||
    value === 'maintain' ||
    value === 'recompose'
  );
}

export function isBodyProfileEmpty(profile: BodyProfile): boolean {
  return (
    profile.heightCm == null &&
    profile.targetWeightKg == null &&
    profile.targetDirection === 'maintain'
  );
}

export function civilDaysBetween(startISO: string, endISO: string): number | null {
  if (!isValidCivilDateISO(startISO) || !isValidCivilDateISO(endISO)) return null;
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const start = Date.UTC(sy, sm - 1, sd);
  const end = Date.UTC(ey, em - 1, ed);
  return Math.round((end - start) / 86_400_000);
}
