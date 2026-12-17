import type { AccountOwner } from './types';

/** Legacy device-wide key (BL-002). Never write new state here. */
export const LEGACY_APP_STATE_KEY = '@slainte/app-state/v1';

export const GUEST_APP_STATE_KEY = '@slainte/app-state/v2/guest';
export const LEGACY_QUARANTINE_KEY = '@slainte/app-state/v2/legacy-quarantine';
export const LEGACY_MIGRATION_META_KEY = '@slainte/app-state/v2/legacy-migration-meta';

/** Logical Zustand persist name — scoped storage ignores it and uses the active owner key. */
export const ACTIVE_PERSIST_LOGICAL_NAME = '@slainte/app-state/active';

export function userAppStateKey(userId: string): string {
  return `@slainte/app-state/v2/user/${userId}`;
}

export function storageKeyForOwner(owner: AccountOwner): string {
  if (owner.kind === 'guest') return GUEST_APP_STATE_KEY;
  return userAppStateKey(owner.userId);
}
