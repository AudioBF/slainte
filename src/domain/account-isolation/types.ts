/**
 * Account isolation types (Sprint R2).
 * Pure domain — no storage, React, or network imports.
 */

export type AccountOwnerKind = 'guest' | 'user';

export type AccountOwner =
  | { kind: 'guest' }
  | { kind: 'user'; userId: string };

export type SessionPhase =
  | 'bootstrapping'
  | 'auth_resolving'
  | 'account_hydrating'
  | 'account_ready'
  | 'session_transition';

export type SessionContext = {
  epoch: number;
  owner: AccountOwner;
  phase: SessionPhase;
};

/** Immutable context captured when a cloud sync operation starts. */
export type SyncOperationContext = {
  epoch: number;
  ownerUserId: string;
};

export type AccountOwnershipStamp = {
  accountOwnerKind: AccountOwnerKind | null;
  accountOwnerUserId: string | null;
};

export type LegacyMigrationMeta = {
  /** Schema of this meta document. */
  version: 1;
  /** Legacy v1 payload copied into quarantine at least once. */
  quarantined: boolean;
  /** Unsigned local-only v1 promoted into the guest namespace. */
  promotedToGuest: boolean;
  /** Auth userIds that received a verified same-owner legacy migrate. */
  migratedToUserIds: string[];
};

export const EMPTY_LEGACY_MIGRATION_META: LegacyMigrationMeta = {
  version: 1,
  quarantined: false,
  promotedToGuest: false,
  migratedToUserIds: [],
};

/** Well-known unsigned local identities that must never be treated as auth UUIDs. */
export const LOCAL_ONLY_PROFILE_IDS = new Set(['local-user', 'qa-local-user']);
