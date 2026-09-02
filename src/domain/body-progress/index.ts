export type { BodyHeaderMetrics, BodyProfile, BodyProgressEntry, BodyProgressState, BodyProgressSyncStatus, TargetDirection, TrendDirection } from './types';
export {
  EMPTY_BODY_PROFILE,
  FLAT_KG_PER_WEEK,
  MIN_TREND_ENTRIES,
  MIN_TREND_SPAN_DAYS,
  TARGET_DIRECTIONS,
  civilDaysBetween,
  createEmptyBodyProfile,
  createEmptyBodyProgressState,
  isBodyProfileEmpty,
  isTargetDirection,
} from './types';
export { parseBodyProgressFlag } from './parseBodyProgressFlag';
export {
  defaultDublinDateISO,
  findEntryByDateISO,
  parseOptionalNumber,
  validateBodyProfile,
  validateBodyProgressEntryInput,
  validateHeightCm,
  validateTargetWeightKg,
  validateWeightKg,
  wouldViolateUniqueDate,
} from './validators';
export type { BodyValidationIssue, ValidateBodyEntryInput, ValidateBodyEntryResult } from './validators';
export {
  countEntriesInPeriod,
  deriveCurrentWeight,
  derivePreviousWeight,
  deriveStartingWeight,
  normalizeBodyProgressEntries,
  sortEntriesAscending,
} from './normalizeBodyProgressEntries';
export { computeWeightDelta, roundKg } from './computeWeightDelta';
export { computePercentChange } from './computePercentChange';
export { computeDistanceToTargetKg, computeTargetProgress } from './computeTargetProgress';
export { computeMovingAverage } from './computeMovingAverage';
export type { MovingAveragePoint } from './computeMovingAverage';
export { computeWeeklyAverage } from './computeWeeklyAverage';
export { computeWeeklyChange } from './computeWeeklyChange';
export { computeTrendDirection, hasSufficientTrendSample } from './computeTrendDirection';
export { computeHeaderMetrics } from './computeHeaderMetrics';
export {
  shouldKeepLocalBodyAfterCloudPull,
  shouldResetBodyProgressOnAuthChange,
} from './userBoundary';
