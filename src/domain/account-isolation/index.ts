export type {
  AccountOwner,
  AccountOwnerKind,
  AccountOwnershipStamp,
  LegacyMigrationMeta,
  SessionContext,
  SessionPhase,
  SyncOperationContext,
} from './types';
export {
  EMPTY_LEGACY_MIGRATION_META,
  LOCAL_ONLY_PROFILE_IDS,
} from './types';
export {
  ACTIVE_PERSIST_LOGICAL_NAME,
  GUEST_APP_STATE_KEY,
  LEGACY_APP_STATE_KEY,
  LEGACY_MIGRATION_META_KEY,
  LEGACY_QUARANTINE_KEY,
  storageKeyForOwner,
  userAppStateKey,
} from './storageKeys';
export {
  bumpEpoch,
  canPersistForSession,
  captureSyncOperationContext,
  createInitialSessionContext,
  isAccountReady,
  isSyncContextValid,
  ownerFromAuthUserId,
  ownersEqual,
  withOwner,
  withPhase,
} from './sessionContext';
export type { OwnedSliceView } from './ownership';
export {
  hasPrivatePayload,
  isLocalOnlyProfileId,
  sliceBelongsToAuthenticatedUser,
  sliceMatchesOwner,
  stampForOwner,
} from './ownership';
export type { ParsedLegacyAppState } from './legacyMigration';
export {
  canMigrateLegacyToUser,
  canPromoteLegacyToGuest,
  markMigratedToUser,
  markPromotedToGuest,
  markQuarantined,
  normalizeLegacyMigrationMeta,
  parseLegacyAppState,
  planLegacyHandling,
  readLegacyProfileId,
  shouldMigrateLegacyToUser,
  shouldPromoteLegacyToGuest,
  shouldQuarantineLegacy,
} from './legacyMigration';
export type { LegacyOwnershipAudit, LegacyOwnershipDecision } from './legacyOwnershipAudit';
export {
  auditLegacyPayloadForOwner,
  legacyPayloadHasPrivateData,
  legacyPayloadHasUnverifiableOwnership,
} from './legacyOwnershipAudit';
