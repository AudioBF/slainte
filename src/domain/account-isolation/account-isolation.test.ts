import { describe, expect, it } from 'vitest';
import {
  bumpEpoch,
  auditLegacyPayloadForOwner,
  canMigrateLegacyToUser,
  canPromoteLegacyToGuest,
  captureSyncOperationContext,
  createInitialSessionContext,
  EMPTY_LEGACY_MIGRATION_META,
  GUEST_APP_STATE_KEY,
  isAccountReady,
  isSyncContextValid,
  markPromotedToGuest,
  markQuarantined,
  normalizeLegacyMigrationMeta,
  ownerFromAuthUserId,
  ownersEqual,
  parseLegacyAppState,
  planLegacyHandling,
  readLegacyProfileId,
  shouldMigrateLegacyToUser,
  shouldPromoteLegacyToGuest,
  shouldQuarantineLegacy,
  sliceBelongsToAuthenticatedUser,
  sliceMatchesOwner,
  stampForOwner,
  storageKeyForOwner,
  userAppStateKey,
  withOwner,
  withPhase,
} from './index';
import { shouldResetDayTargetsOnAuthChange } from '../day-targets';

describe('storage keys', () => {
  it('builds distinct guest and user namespaces', () => {
    expect(storageKeyForOwner({ kind: 'guest' })).toBe(GUEST_APP_STATE_KEY);
    expect(storageKeyForOwner({ kind: 'user', userId: 'aaa-bbb' })).toBe(
      userAppStateKey('aaa-bbb'),
    );
    expect(userAppStateKey('a')).not.toBe(userAppStateKey('b'));
  });
});

describe('session context / epoch', () => {
  it('token refresh same owner keeps readiness after re-bind shape', () => {
    let ctx = createInitialSessionContext();
    ctx = withPhase(ctx, 'auth_resolving');
    ctx = withOwner(ctx, { kind: 'user', userId: 'u1' }, 'account_hydrating');
    ctx = withPhase(ctx, 'account_ready');
    expect(isAccountReady(ctx)).toBe(true);

    const op = captureSyncOperationContext(ctx, 'u1');
    expect(op).toEqual({ epoch: 0, ownerUserId: 'u1' });
    expect(isSyncContextValid(ctx, op!)).toBe(true);

    // Same account, new bind bumps epoch → old ops invalid.
    ctx = bumpEpoch(ctx, 'session_transition');
    expect(isSyncContextValid(ctx, op!)).toBe(false);
  });

  it('rejects sync for guest and mismatched user', () => {
    const guest = withPhase(
      withOwner(createInitialSessionContext(), { kind: 'guest' }, 'account_ready'),
      'account_ready',
    );
    expect(captureSyncOperationContext(guest, 'u1')).toBeNull();

    const user = withPhase(
      withOwner(createInitialSessionContext(), { kind: 'user', userId: 'u1' }, 'account_ready'),
      'account_ready',
    );
    expect(captureSyncOperationContext(user, 'u2')).toBeNull();
    expect(
      isSyncContextValid(user, { epoch: user.epoch, ownerUserId: 'u2' }),
    ).toBe(false);
  });

  it('ownerFromAuthUserId and ownersEqual', () => {
    expect(ownerFromAuthUserId(null)).toEqual({ kind: 'guest' });
    expect(ownerFromAuthUserId('')).toEqual({ kind: 'guest' });
    expect(ownerFromAuthUserId('abc')).toEqual({ kind: 'user', userId: 'abc' });
    expect(ownersEqual({ kind: 'guest' }, { kind: 'guest' })).toBe(true);
    expect(
      ownersEqual({ kind: 'user', userId: 'a' }, { kind: 'user', userId: 'a' }),
    ).toBe(true);
    expect(
      ownersEqual({ kind: 'user', userId: 'a' }, { kind: 'user', userId: 'b' }),
    ).toBe(false);
  });
});

describe('ownership stamps', () => {
  it('guest stamp rejects authenticated-looking body rows', () => {
    expect(
      sliceMatchesOwner(
        {
          accountOwnerKind: 'guest',
          accountOwnerUserId: null,
          bodyProgressEntries: [{ userId: 'auth-uuid' }],
          loggedMeals: [{ id: '1' }],
        },
        { kind: 'guest' },
      ),
    ).toBe(false);
  });

  it('user stamp rejects foreign profile id and body owner', () => {
    expect(
      sliceMatchesOwner(
        {
          accountOwnerKind: 'user',
          accountOwnerUserId: 'a',
          profile: { id: 'b' },
          loggedMeals: [{ id: '1' }],
        },
        { kind: 'user', userId: 'a' },
      ),
    ).toBe(false);

    expect(
      sliceBelongsToAuthenticatedUser(
        {
          accountOwnerKind: 'user',
          accountOwnerUserId: 'a',
          bodyProgressOwnerUserId: 'b',
          loggedMeals: [],
        },
        'a',
      ),
    ).toBe(false);
  });

  it('guest / quarantine slices never belong to an authenticated cloud user', () => {
    expect(
      sliceBelongsToAuthenticatedUser(
        { accountOwnerKind: 'guest', accountOwnerUserId: null, loggedMeals: [{ id: '1' }] },
        'a',
      ),
    ).toBe(false);
  });

  it('empty slice matches any owner', () => {
    expect(sliceMatchesOwner(stampForOwner({ kind: 'guest' }), { kind: 'guest' })).toBe(true);
    expect(
      sliceMatchesOwner(
        { accountOwnerKind: null, accountOwnerUserId: null },
        { kind: 'user', userId: 'a' },
      ),
    ).toBe(true);
  });
});

describe('legacy migration policy (R2.1 fail-closed)', () => {
  const contaminated = JSON.stringify({
    state: {
      profile: { id: 'auth-b', displayName: 'B', onboardingComplete: true },
      loggedMeals: [{ id: 'meal-from-a', date: '2026-01-01', slot: 'lunch', name: 'A meal', components: [] }],
      plannedMeals: [],
      recipes: [],
      shopping: [],
      bodyProgressEntries: [{ id: 'e1', userId: 'auth-a', dateISO: '2026-01-01', weightKg: 80 }],
      bodyProgressOwnerUserId: null,
    },
    version: 2,
  });

  const cleanLocal = JSON.stringify({
    state: {
      profile: { id: 'local-user', displayName: 'Guest', onboardingComplete: true },
      loggedMeals: [{ id: 'm1', date: '2026-01-01', slot: 'lunch', name: 'Local', components: [] }],
      plannedMeals: [],
      recipes: [],
      shopping: [],
      bodyProgressEntries: [],
    },
    version: 2,
  });

  it('quarantines once and is idempotent', () => {
    const meta = EMPTY_LEGACY_MIGRATION_META;
    expect(shouldQuarantineLegacy(meta, '{"state":{}}')).toBe(true);
    const after = markQuarantined(meta);
    expect(shouldQuarantineLegacy(after, '{"state":{}}')).toBe(false);
  });

  it('never auto-migrates to authenticated user even with matching profile.id', () => {
    const owner = { kind: 'user' as const, userId: 'auth-b' };
    expect(canMigrateLegacyToUser('auth-b', owner)).toBe(false);
    expect(
      shouldMigrateLegacyToUser({
        meta: EMPTY_LEGACY_MIGRATION_META,
        legacyRaw: contaminated,
        userRaw: null,
        profileId: 'auth-b',
        owner,
      }),
    ).toBe(false);

    const audit = auditLegacyPayloadForOwner(parseLegacyAppState(contaminated), owner);
    expect(audit.decision).toBe('quarantine_only');
    expect(audit.reasons).toContain('profile_id_match_insufficient_after_bl002');
    expect(audit.reasons).toContain('auth_profile_with_private_payload_unverifiable');

    const plan = planLegacyHandling({
      meta: EMPTY_LEGACY_MIGRATION_META,
      legacyRaw: contaminated,
      guestRaw: null,
      userRaw: null,
      owner,
    });
    expect(plan.migrateToUser).toBe(false);
    expect(plan.quarantine).toBe(true);
  });

  it('rejects mixed-owner and unknown-owner markers for guest promote', () => {
    const audit = auditLegacyPayloadForOwner(parseLegacyAppState(contaminated), {
      kind: 'guest',
    });
    expect(audit.decision).toBe('quarantine_only');
    expect(
      shouldPromoteLegacyToGuest({
        meta: EMPTY_LEGACY_MIGRATION_META,
        legacyRaw: contaminated,
        guestRaw: null,
        profileId: 'auth-b',
        audit,
      }),
    ).toBe(false);
  });

  it('allows guest promote only for clean local-only payloads with audit', () => {
    expect(canPromoteLegacyToGuest('local-user')).toBe(true);
    const audit = auditLegacyPayloadForOwner(parseLegacyAppState(cleanLocal), {
      kind: 'guest',
    });
    expect(audit.decision).toBe('safe_guest_promote');
    expect(
      shouldPromoteLegacyToGuest({
        meta: EMPTY_LEGACY_MIGRATION_META,
        legacyRaw: cleanLocal,
        guestRaw: null,
        profileId: 'local-user',
        audit,
      }),
    ).toBe(true);
    expect(
      shouldPromoteLegacyToGuest({
        meta: EMPTY_LEGACY_MIGRATION_META,
        legacyRaw: cleanLocal,
        guestRaw: null,
        profileId: 'local-user',
      }),
    ).toBe(false);
    expect(
      shouldPromoteLegacyToGuest({
        meta: markPromotedToGuest(EMPTY_LEGACY_MIGRATION_META),
        legacyRaw: cleanLocal,
        guestRaw: null,
        profileId: 'local-user',
        audit,
      }),
    ).toBe(false);
  });

  it('does not overwrite existing V2 user or guest data', () => {
    const owner = { kind: 'user' as const, userId: 'auth-b' };
    const plan = planLegacyHandling({
      meta: EMPTY_LEGACY_MIGRATION_META,
      legacyRaw: contaminated,
      guestRaw: null,
      userRaw: '{"state":{"accountOwnerKind":"user"}}',
      owner,
    });
    expect(plan.migrateToUser).toBe(false);
    expect(plan.promoteToGuest).toBe(false);

    const guestPlan = planLegacyHandling({
      meta: EMPTY_LEGACY_MIGRATION_META,
      legacyRaw: cleanLocal,
      guestRaw: '{"state":{"accountOwnerKind":"guest"}}',
      userRaw: null,
      owner: { kind: 'guest' },
    });
    expect(guestPlan.promoteToGuest).toBe(false);
  });

  it('handles corrupt / missing ownership metadata fail-closed', () => {
    expect(parseLegacyAppState('not-json')).toBeNull();
    expect(
      auditLegacyPayloadForOwner(null, { kind: 'user', userId: 'a' }).decision,
    ).toBe('reject_corrupt');
    expect(
      auditLegacyPayloadForOwner(parseLegacyAppState('{"version":2}'), {
        kind: 'guest',
      }).decision,
    ).toBe('quarantine_only');
    expect(readLegacyProfileId(parseLegacyAppState('{"state":{"profile":{"id":"x"}}}' ))).toBe(
      'x',
    );
    expect(normalizeLegacyMigrationMeta({ quarantined: 1, migratedToUserIds: ['a', 2] })).toEqual({
      version: 1,
      quarantined: true,
      promotedToGuest: false,
      migratedToUserIds: ['a'],
    });
  });
});

describe('day-target auth boundary (cold start)', () => {
  it('resets when cold-starting into a user with unowned day-target data', () => {
    expect(
      shouldResetDayTargetsOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'b',
        persistedOwnerUserId: null,
        hasDayTargetData: true,
      }),
    ).toBe(true);
  });

  it('preserves same-account restart with matching owner stamp', () => {
    expect(
      shouldResetDayTargetsOnAuthChange({
        previousAuthUserId: null,
        nextAuthUserId: 'a',
        persistedOwnerUserId: 'a',
        hasDayTargetData: true,
      }),
    ).toBe(false);
  });

  it('resets on logout and A→B', () => {
    expect(
      shouldResetDayTargetsOnAuthChange({
        previousAuthUserId: 'a',
        nextAuthUserId: null,
        persistedOwnerUserId: 'a',
        hasDayTargetData: true,
      }),
    ).toBe(true);
    expect(
      shouldResetDayTargetsOnAuthChange({
        previousAuthUserId: 'a',
        nextAuthUserId: 'b',
        persistedOwnerUserId: 'a',
        hasDayTargetData: false,
      }),
    ).toBe(true);
  });
});
