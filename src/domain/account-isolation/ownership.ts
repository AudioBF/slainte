import { isBodyProfileEmpty } from '../body-progress';
import type { AccountOwner, AccountOwnershipStamp } from './types';
import { LOCAL_ONLY_PROFILE_IDS } from './types';

export type OwnedSliceView = AccountOwnershipStamp & {
  profile?: { id?: string | null } | null;
  bodyProgressOwnerUserId?: string | null;
  bodyProgressEntries?: Array<{ userId?: string | null }>;
  bodyProfile?: Parameters<typeof isBodyProfileEmpty>[0] | null;
  dayTypeTemplates?: unknown[];
  weeklySchedule?: { entries?: unknown[] } | null;
  dailyTargetOverrides?: unknown[];
  loggedMeals?: unknown[];
  plannedMeals?: unknown[];
  recipes?: unknown[];
  shopping?: unknown[];
};

export function stampForOwner(owner: AccountOwner): AccountOwnershipStamp {
  if (owner.kind === 'guest') {
    return { accountOwnerKind: 'guest', accountOwnerUserId: null };
  }
  return { accountOwnerKind: 'user', accountOwnerUserId: owner.userId };
}

export function isLocalOnlyProfileId(profileId: string | null | undefined): boolean {
  if (!profileId || typeof profileId !== 'string') return true;
  return LOCAL_ONLY_PROFILE_IDS.has(profileId);
}

export function hasPrivatePayload(slice: OwnedSliceView): boolean {
  const meals = slice.loggedMeals?.length ?? 0;
  const planned = slice.plannedMeals?.length ?? 0;
  const recipes = slice.recipes?.length ?? 0;
  const shopping = slice.shopping?.length ?? 0;
  const templates = slice.dayTypeTemplates?.length ?? 0;
  const schedule = slice.weeklySchedule?.entries?.length ?? 0;
  const overrides = slice.dailyTargetOverrides?.length ?? 0;
  const bodyEntries = slice.bodyProgressEntries?.length ?? 0;
  const bodyProfile = slice.bodyProfile ? !isBodyProfileEmpty(slice.bodyProfile) : false;
  return (
    meals > 0 ||
    planned > 0 ||
    recipes > 0 ||
    shopping > 0 ||
    templates > 0 ||
    schedule > 0 ||
    overrides > 0 ||
    bodyEntries > 0 ||
    bodyProfile
  );
}

/**
 * Fail closed: hydrated state must match the active owner stamp.
 * Empty state is always acceptable (fresh namespace).
 */
export function sliceMatchesOwner(slice: OwnedSliceView, owner: AccountOwner): boolean {
  if (!hasPrivatePayload(slice) && !slice.accountOwnerKind && !slice.accountOwnerUserId) {
    return true;
  }

  if (owner.kind === 'guest') {
    if (slice.accountOwnerKind === 'user') return false;
    if (slice.accountOwnerUserId) return false;
    if (slice.bodyProgressOwnerUserId) return false;
    if (
      slice.bodyProgressEntries?.some(
        (entry) => typeof entry.userId === 'string' && entry.userId.length > 0 && !isLocalOnlyProfileId(entry.userId),
      )
    ) {
      return false;
    }
    return true;
  }

  if (slice.accountOwnerKind === 'guest') return false;
  if (slice.accountOwnerUserId && slice.accountOwnerUserId !== owner.userId) return false;
  if (slice.bodyProgressOwnerUserId && slice.bodyProgressOwnerUserId !== owner.userId) {
    return false;
  }
  if (
    slice.bodyProgressEntries?.some(
      (entry) => entry.userId && entry.userId !== owner.userId,
    )
  ) {
    return false;
  }
  // profile.id may still be local-user before the first successful sync for this account.
  if (
    slice.profile?.id &&
    !isLocalOnlyProfileId(slice.profile.id) &&
    slice.profile.id !== owner.userId
  ) {
    return false;
  }
  return true;
}

/**
 * Cloud payloads must belong to the authenticated user. Guest / quarantine
 * stamps and foreign body rows are rejected.
 */
export function sliceBelongsToAuthenticatedUser(
  slice: OwnedSliceView,
  userId: string,
): boolean {
  if (!userId.trim()) return false;
  if (slice.accountOwnerKind === 'guest') return false;
  if (slice.accountOwnerUserId && slice.accountOwnerUserId !== userId) return false;
  if (slice.bodyProgressOwnerUserId && slice.bodyProgressOwnerUserId !== userId) return false;
  if (slice.bodyProgressEntries?.some((entry) => entry.userId && entry.userId !== userId)) {
    return false;
  }
  if (
    slice.profile?.id &&
    !isLocalOnlyProfileId(slice.profile.id) &&
    slice.profile.id !== userId
  ) {
    return false;
  }
  return true;
}
