import type { AccountOwner, LegacyMigrationMeta } from './types';
import { EMPTY_LEGACY_MIGRATION_META, LOCAL_ONLY_PROFILE_IDS } from './types';
import { isLocalOnlyProfileId } from './ownership';
import {
  auditLegacyPayloadForOwner,
  type LegacyOwnershipAudit,
} from './legacyOwnershipAudit';

export type ParsedLegacyAppState = {
  version?: number;
  state?: {
    profile?: { id?: string | null };
    [key: string]: unknown;
  };
};

export function normalizeLegacyMigrationMeta(raw: unknown): LegacyMigrationMeta {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_LEGACY_MIGRATION_META };
  const value = raw as Partial<LegacyMigrationMeta>;
  return {
    version: 1,
    quarantined: Boolean(value.quarantined),
    promotedToGuest: Boolean(value.promotedToGuest),
    migratedToUserIds: Array.isArray(value.migratedToUserIds)
      ? value.migratedToUserIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [],
  };
}

export function parseLegacyAppState(raw: string | null | undefined): ParsedLegacyAppState | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as ParsedLegacyAppState;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readLegacyProfileId(parsed: ParsedLegacyAppState | null): string | null {
  const id = parsed?.state?.profile?.id;
  return typeof id === 'string' && id.trim() ? id : null;
}

/**
 * Unsigned installs historically wrote to v1 with local-user / qa-local-user.
 * Profile-id alone is not enough — callers must also pass the ownership audit.
 */
export function canPromoteLegacyToGuest(profileId: string | null): boolean {
  if (!profileId) return true;
  return LOCAL_ONLY_PROFILE_IDS.has(profileId) || isLocalOnlyProfileId(profileId);
}

/**
 * R2.1: authenticated auto-migration is disabled.
 * Matching profile.id cannot prove exclusive ownership after BL-002 contamination.
 * @deprecated Always returns false — retained so call sites fail closed.
 */
export function canMigrateLegacyToUser(
  _profileId: string | null,
  owner: AccountOwner,
): boolean {
  if (owner.kind !== 'user') return false;
  return false;
}

export function shouldQuarantineLegacy(
  meta: LegacyMigrationMeta,
  legacyRaw: string | null,
): boolean {
  return Boolean(legacyRaw) && !meta.quarantined;
}

export function shouldPromoteLegacyToGuest(input: {
  meta: LegacyMigrationMeta;
  legacyRaw: string | null;
  guestRaw: string | null;
  profileId: string | null;
  audit?: LegacyOwnershipAudit;
}): boolean {
  if (!input.legacyRaw) return false;
  if (input.meta.promotedToGuest) return false;
  if (input.guestRaw) return false;
  if (input.audit && input.audit.decision !== 'safe_guest_promote') return false;
  if (!canPromoteLegacyToGuest(input.profileId)) return false;
  if (!input.audit) {
    // Without an audit, fail closed — never promote.
    return false;
  }
  return true;
}

/**
 * R2.1: never auto-import legacy into an authenticated namespace.
 * Existing V2 user data is never overwritten; quarantined V1 stays local-only.
 */
export function shouldMigrateLegacyToUser(input: {
  meta: LegacyMigrationMeta;
  legacyRaw: string | null;
  userRaw: string | null;
  profileId: string | null;
  owner: AccountOwner;
  audit?: LegacyOwnershipAudit;
}): boolean {
  void input;
  return false;
}

export function markQuarantined(meta: LegacyMigrationMeta): LegacyMigrationMeta {
  return { ...meta, quarantined: true };
}

export function markPromotedToGuest(meta: LegacyMigrationMeta): LegacyMigrationMeta {
  return { ...meta, promotedToGuest: true, quarantined: true };
}

export function markMigratedToUser(
  meta: LegacyMigrationMeta,
  userId: string,
): LegacyMigrationMeta {
  // Retained for meta compatibility / rollback docs. R2.1 never migrates to user.
  if (meta.migratedToUserIds.includes(userId)) {
    return { ...meta, quarantined: true };
  }
  return {
    ...meta,
    quarantined: true,
    migratedToUserIds: [...meta.migratedToUserIds, userId],
  };
}

export function planLegacyHandling(input: {
  meta: LegacyMigrationMeta;
  legacyRaw: string | null;
  guestRaw: string | null;
  userRaw: string | null;
  owner: AccountOwner;
}): {
  quarantine: boolean;
  promoteToGuest: boolean;
  migrateToUser: boolean;
  audit: LegacyOwnershipAudit | null;
} {
  if (!input.legacyRaw) {
    return {
      quarantine: false,
      promoteToGuest: false,
      migrateToUser: false,
      audit: null,
    };
  }

  const parsed = parseLegacyAppState(input.legacyRaw);
  const audit = auditLegacyPayloadForOwner(parsed, input.owner);
  const profileId = readLegacyProfileId(parsed);

  return {
    quarantine: shouldQuarantineLegacy(input.meta, input.legacyRaw),
    promoteToGuest: shouldPromoteLegacyToGuest({
      meta: input.meta,
      legacyRaw: input.legacyRaw,
      guestRaw: input.guestRaw,
      profileId,
      audit,
    }),
    migrateToUser: false,
    audit,
  };
}
