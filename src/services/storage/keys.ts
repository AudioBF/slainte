import {
  ACTIVE_PERSIST_LOGICAL_NAME,
  GUEST_APP_STATE_KEY,
  LEGACY_APP_STATE_KEY,
  LEGACY_MIGRATION_META_KEY,
  LEGACY_QUARANTINE_KEY,
  userAppStateKey,
} from '../../domain/account-isolation';

export const STORAGE_KEYS = {
  /** @deprecated BL-002 device-wide key. Read/quarantine only — never write new state. */
  appState: LEGACY_APP_STATE_KEY,
  /** Logical Zustand persist name; scoped storage routes to the active owner key. */
  appStateActive: ACTIVE_PERSIST_LOGICAL_NAME,
  guestAppState: GUEST_APP_STATE_KEY,
  legacyQuarantine: LEGACY_QUARANTINE_KEY,
  legacyMigrationMeta: LEGACY_MIGRATION_META_KEY,
  userAppState: userAppStateKey,
  /** Legacy unused key — kept for reference only. */
  onboardingComplete: '@slainte/onboarding-complete',
} as const;
