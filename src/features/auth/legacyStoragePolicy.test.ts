import { beforeEach, describe, expect, it, vi } from 'vitest';

const memory = new Map<string, string>();
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => memory.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      memory.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      memory.delete(key);
    }),
  },
}));

import {
  GUEST_APP_STATE_KEY,
  LEGACY_APP_STATE_KEY,
  LEGACY_MIGRATION_META_KEY,
  LEGACY_QUARANTINE_KEY,
  userAppStateKey,
} from '../../domain/account-isolation';
import { __resetAccountSessionForTests, applyLegacyStoragePolicy } from './accountSession';

const contaminated = JSON.stringify({
  state: {
    profile: { id: 'auth-b', displayName: 'B', onboardingComplete: true },
    loggedMeals: [
      { id: 'meal-a', date: '2026-01-01', slot: 'lunch', name: 'From A', components: [] },
    ],
    plannedMeals: [],
    recipes: [],
    shopping: [],
    bodyProgressEntries: [
      { id: 'e1', userId: 'auth-a', dateISO: '2026-01-01', weightKg: 80 },
    ],
  },
  version: 2,
});

const cleanLocal = JSON.stringify({
  state: {
    profile: { id: 'local-user', displayName: 'Local', onboardingComplete: true },
    loggedMeals: [
      { id: 'm1', date: '2026-01-01', slot: 'lunch', name: 'Local meal', components: [] },
    ],
    plannedMeals: [],
    recipes: [],
    shopping: [],
    bodyProgressEntries: [],
  },
  version: 2,
});

describe('applyLegacyStoragePolicy integration', () => {
  beforeEach(() => {
    memory.clear();
    __resetAccountSessionForTests();
  });

  it('quarantines contaminated matching-profile payload and never writes user V2', async () => {
    memory.set(LEGACY_APP_STATE_KEY, contaminated);
    await applyLegacyStoragePolicy({ kind: 'user', userId: 'auth-b' });

    expect(memory.get(LEGACY_APP_STATE_KEY)).toBe(contaminated);
    expect(memory.get(LEGACY_QUARANTINE_KEY)).toBe(contaminated);
    expect(memory.get(userAppStateKey('auth-b'))).toBeUndefined();
    expect(memory.has(LEGACY_MIGRATION_META_KEY)).toBe(true);

    // Repeated / interrupted-safe: second pass does not create user import.
    await applyLegacyStoragePolicy({ kind: 'user', userId: 'auth-b' });
    expect(memory.get(userAppStateKey('auth-b'))).toBeUndefined();
  });

  it('preserves existing V2 user data beside quarantined V1', async () => {
    memory.set(LEGACY_APP_STATE_KEY, contaminated);
    memory.set(userAppStateKey('auth-b'), '{"state":{"accountOwnerKind":"user","loggedMeals":[]}}');
    await applyLegacyStoragePolicy({ kind: 'user', userId: 'auth-b' });
    expect(memory.get(userAppStateKey('auth-b'))).toContain('accountOwnerKind');
    expect(memory.get(LEGACY_QUARANTINE_KEY)).toBe(contaminated);
  });

  it('promotes clean local-only legacy into empty guest once', async () => {
    memory.set(LEGACY_APP_STATE_KEY, cleanLocal);
    await applyLegacyStoragePolicy({ kind: 'guest' });
    expect(memory.get(GUEST_APP_STATE_KEY)).toBe(cleanLocal);
    expect(memory.get(LEGACY_QUARANTINE_KEY)).toBe(cleanLocal);

    // Idempotent — does not re-promote over existing guest after meta flip.
    memory.set(GUEST_APP_STATE_KEY, '{"state":{"accountOwnerKind":"guest"}}');
    await applyLegacyStoragePolicy({ kind: 'guest' });
    expect(memory.get(GUEST_APP_STATE_KEY)).toBe('{"state":{"accountOwnerKind":"guest"}}');
  });

  it('does not promote contaminated auth-profile legacy into guest', async () => {
    memory.set(LEGACY_APP_STATE_KEY, contaminated);
    await applyLegacyStoragePolicy({ kind: 'guest' });
    expect(memory.get(GUEST_APP_STATE_KEY)).toBeUndefined();
    expect(memory.get(LEGACY_QUARANTINE_KEY)).toBe(contaminated);
  });
});
