/**
 * Day targets are device-local (not in user_sync). Ownership is enforced by
 * account-scoped persistence (R2) plus this fail-closed boundary.
 *
 * `previousUserId === null` no longer skips validation: cold starts must still
 * reject a persisted owner that does not match the next authenticated user.
 */

export function shouldResetDayTargetsOnUserChange(
  previousUserId: string | null,
  nextUserId: string,
): boolean {
  return previousUserId !== null && previousUserId !== nextUserId;
}

/**
 * Stronger cold-start-aware rule used by the account session binder.
 * Resets when the next owner cannot safely claim the persisted day-target slice.
 */
export function shouldResetDayTargetsOnAuthChange(input: {
  previousAuthUserId: string | null;
  nextAuthUserId: string | null;
  persistedOwnerUserId: string | null;
  hasDayTargetData: boolean;
}): boolean {
  const { previousAuthUserId, nextAuthUserId, persistedOwnerUserId, hasDayTargetData } = input;

  // Authenticated → different authenticated account.
  if (
    previousAuthUserId &&
    nextAuthUserId &&
    previousAuthUserId !== nextAuthUserId
  ) {
    return true;
  }

  // Logout: clear private schedule from active memory (guest namespace hydrates separately).
  if (previousAuthUserId && !nextAuthUserId) {
    return true;
  }

  // Persisted stamp belongs to someone else.
  if (
    persistedOwnerUserId &&
    nextAuthUserId &&
    persistedOwnerUserId !== nextAuthUserId
  ) {
    return true;
  }

  // Guest session must not keep an authenticated owner stamp.
  if (!nextAuthUserId && persistedOwnerUserId) {
    return true;
  }

  // Cold start into an authenticated account with day-target data but no owner stamp:
  // fail closed — do not claim the previous device-local schedule.
  if (
    !previousAuthUserId &&
    nextAuthUserId &&
    !persistedOwnerUserId &&
    hasDayTargetData
  ) {
    return true;
  }

  return false;
}
