import type { AccountOwner } from './types';
import { isLocalOnlyProfileId } from './ownership';
import type { ParsedLegacyAppState } from './legacyMigration';
import { readLegacyProfileId } from './legacyMigration';

/**
 * R2.1 — Matching profile.id is NOT sufficient proof of ownership.
 * Pre-R2 BL-002 could leave Account A's meals under Account B's profile.id.
 */

export type LegacyOwnershipDecision =
  | 'quarantine_only'
  | 'safe_guest_promote'
  | 'reject_corrupt';

export type LegacyOwnershipAudit = {
  decision: LegacyOwnershipDecision;
  profileId: string | null;
  reasons: string[];
  hasPrivateData: boolean;
  hasMixedOrUnknownOwnerMarkers: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  return value as Record<string, unknown>;
}

function readState(parsed: ParsedLegacyAppState | null): Record<string, unknown> | null {
  return asRecord(parsed?.state ?? null);
}

function arrayLen(state: Record<string, unknown> | null, key: string): number {
  const value = state?.[key];
  return Array.isArray(value) ? value.length : 0;
}

export function legacyPayloadHasPrivateData(parsed: ParsedLegacyAppState | null): boolean {
  const state = readState(parsed);
  if (!state) return false;
  const schedule = asRecord(state.weeklySchedule);
  const scheduleEntries = Array.isArray(schedule?.entries) ? schedule!.entries.length : 0;
  const bodyProfile = asRecord(state.bodyProfile);
  const bodyFilled =
    bodyProfile != null &&
    (bodyProfile.heightCm != null ||
      bodyProfile.targetWeightKg != null ||
      (typeof bodyProfile.targetDirection === 'string' &&
        bodyProfile.targetDirection !== 'maintain'));

  return (
    arrayLen(state, 'loggedMeals') > 0 ||
    arrayLen(state, 'plannedMeals') > 0 ||
    arrayLen(state, 'recipes') > 0 ||
    arrayLen(state, 'shopping') > 0 ||
    arrayLen(state, 'dayTypeTemplates') > 0 ||
    arrayLen(state, 'dailyTargetOverrides') > 0 ||
    scheduleEntries > 0 ||
    arrayLen(state, 'bodyProgressEntries') > 0 ||
    bodyFilled
  );
}

/**
 * Detect markers that prove the blob is not a clean single-owner local payload.
 * Meals/recipes historically had NO per-row owner — any private nutrition data
 * under an authenticated profile.id is treated as unverifiable after BL-002.
 */
export function legacyPayloadHasUnverifiableOwnership(
  parsed: ParsedLegacyAppState | null,
): { unverifiable: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const state = readState(parsed);
  if (!state) {
    return { unverifiable: true, reasons: ['missing_or_malformed_state'] };
  }

  const profileId = readLegacyProfileId(parsed);
  const stampKind = state.accountOwnerKind;
  const stampUser =
    typeof state.accountOwnerUserId === 'string' ? state.accountOwnerUserId : null;
  const bodyOwner =
    typeof state.bodyProgressOwnerUserId === 'string'
      ? state.bodyProgressOwnerUserId
      : null;

  if (stampKind === 'user' || (stampUser && !isLocalOnlyProfileId(stampUser))) {
    reasons.push('authenticated_ownership_stamp_present');
  }
  if (bodyOwner && !isLocalOnlyProfileId(bodyOwner)) {
    reasons.push('body_progress_owner_is_auth_user');
  }
  if (bodyOwner && profileId && bodyOwner !== profileId && !isLocalOnlyProfileId(bodyOwner)) {
    reasons.push('body_owner_profile_mismatch');
  }

  const entries = Array.isArray(state.bodyProgressEntries) ? state.bodyProgressEntries : [];
  const entryUserIds = entries
    .map((entry) => {
      const row = asRecord(entry);
      return typeof row?.userId === 'string' ? row.userId : null;
    })
    .filter((id): id is string => Boolean(id));

  if (entryUserIds.some((id) => !id.trim())) {
    reasons.push('body_entry_missing_user_id');
  }
  const distinctAuthEntryIds = [
    ...new Set(entryUserIds.filter((id) => !isLocalOnlyProfileId(id))),
  ];
  if (distinctAuthEntryIds.length > 1) {
    reasons.push('mixed_body_entry_owners');
  }
  if (
    distinctAuthEntryIds.length === 1 &&
    profileId &&
    !isLocalOnlyProfileId(profileId) &&
    distinctAuthEntryIds[0] !== profileId
  ) {
    reasons.push('body_entries_disagree_with_profile');
  }
  if (entryUserIds.some((id) => !id)) {
    reasons.push('blank_body_entry_user_id');
  }

  // Critical BL-002 case: authenticated profile.id with any private nutrition /
  // schedule payload cannot be proven exclusive to that user.
  if (profileId && !isLocalOnlyProfileId(profileId) && legacyPayloadHasPrivateData(parsed)) {
    reasons.push('auth_profile_with_private_payload_unverifiable');
  }

  return { unverifiable: reasons.length > 0, reasons };
}

/**
 * Decide what the upgraded client may do with a legacy v1 blob.
 * Authenticated auto-import is never allowed after R2.1.
 */
export function auditLegacyPayloadForOwner(
  parsed: ParsedLegacyAppState | null,
  owner: AccountOwner,
): LegacyOwnershipAudit {
  if (!parsed) {
    return {
      decision: 'reject_corrupt',
      profileId: null,
      reasons: ['unparseable_legacy_payload'],
      hasPrivateData: false,
      hasMixedOrUnknownOwnerMarkers: true,
    };
  }

  const profileId = readLegacyProfileId(parsed);
  const privateData = legacyPayloadHasPrivateData(parsed);
  const { unverifiable, reasons } = legacyPayloadHasUnverifiableOwnership(parsed);

  if (owner.kind === 'user') {
    // Even an exact profile.id match is insufficient after BL-002 contamination.
    return {
      decision: 'quarantine_only',
      profileId,
      reasons: [
        'authenticated_auto_import_disabled',
        ...(profileId === owner.userId
          ? ['profile_id_match_insufficient_after_bl002']
          : ['profile_id_mismatch']),
        ...reasons,
      ],
      hasPrivateData: privateData,
      hasMixedOrUnknownOwnerMarkers: true,
    };
  }

  // Guest promote only for clearly local-only, ownership-clean payloads.
  if (unverifiable) {
    return {
      decision: 'quarantine_only',
      profileId,
      reasons: ['guest_promote_blocked', ...reasons],
      hasPrivateData: privateData,
      hasMixedOrUnknownOwnerMarkers: true,
    };
  }

  if (profileId && !isLocalOnlyProfileId(profileId)) {
    return {
      decision: 'quarantine_only',
      profileId,
      reasons: ['guest_cannot_claim_auth_profile'],
      hasPrivateData: privateData,
      hasMixedOrUnknownOwnerMarkers: true,
    };
  }

  return {
    decision: 'safe_guest_promote',
    profileId,
    reasons: ['local_only_clean_payload'],
    hasPrivateData: privateData,
    hasMixedOrUnknownOwnerMarkers: false,
  };
}
