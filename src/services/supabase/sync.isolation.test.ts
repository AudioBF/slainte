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
    clear: vi.fn(async () => {
      memory.clear();
    }),
  },
}));

const upsertMock = vi.fn();
const selectProfiles = vi.fn();
const selectSync = vi.fn();

vi.mock('./client', () => ({
  getSupabase: () => ({
    from: (table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: selectProfiles,
            }),
          }),
          upsert: upsertMock,
        };
      }
      if (table === 'user_sync') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: selectSync,
            }),
          }),
          upsert: upsertMock,
        };
      }
      return {};
    },
  }),
}));

import {
  bumpEpoch,
  createInitialSessionContext,
  withOwner,
  withPhase,
} from '../../domain/account-isolation';
import {
  __resetAccountSessionStateForTests,
  captureAccountSyncContext,
  setAccountSessionContext,
} from '../../features/auth/accountSessionState';
import { createDefaultAccount } from '../../features/profile/types';
import { createEmptyBodyProgressState } from '../../domain/body-progress';
import { createEmptyDayTargetsState } from '../../domain/day-targets';
import { useAppStore } from '../../store/useAppStore';
import { pushToCloud, syncWithCloud } from './sync';

function seedUserState(userId: string, meals: Array<{ id: string }>) {
  useAppStore.setState({
    profile: {
      ...createDefaultAccount(),
      id: userId,
      displayName: `User ${userId}`,
      onboardingComplete: true,
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
    loggedMeals: meals.map((m) => ({
      id: m.id,
      date: '2026-01-01',
      slot: 'lunch' as const,
      name: 'Meal',
      components: [],
    })),
    plannedMeals: [],
    recipes: [],
    shopping: [],
    mealPlanSummary: null,
    mealPlanGenerationMeta: null,
    selectedHistoryDate: '2026-01-01',
    ...createEmptyDayTargetsState(),
    ...createEmptyBodyProgressState(),
    accountOwnerKind: 'user',
    accountOwnerUserId: userId,
    bodyProgressOwnerUserId: userId,
  });
}

describe('sync ownership + epoch guards', () => {
  beforeEach(() => {
    memory.clear();
    upsertMock.mockReset();
    selectProfiles.mockReset();
    selectSync.mockReset();
    __resetAccountSessionStateForTests();
    upsertMock.mockResolvedValue({ error: null });
    selectProfiles.mockResolvedValue({ data: null, error: null });
    selectSync.mockResolvedValue({ data: null, error: null });
  });

  it('refuses guest-stamped state for an authenticated push', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );
    seedUserState('user-a', [{ id: 'm1' }]);
    useAppStore.setState({ accountOwnerKind: 'guest', accountOwnerUserId: null });

    const ctx = captureAccountSyncContext('user-a');
    const result = await pushToCloud('user-a', ctx!);
    expect(result.ok).toBe(false);
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it('refuses push when session epoch is invalidated mid-flight', async () => {
    const ctxSession = withPhase(
      withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
      'account_ready',
    );
    setAccountSessionContext(ctxSession);
    seedUserState('user-a', [{ id: 'meal-a' }]);

    const ctx = captureAccountSyncContext('user-a');
    expect(ctx).not.toBeNull();

    upsertMock.mockImplementation(async () => {
      setAccountSessionContext(bumpEpoch(ctxSession, 'session_transition'));
      return { error: null };
    });

    const result = await pushToCloud('user-a', ctx!);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/expirada|inválida/i);
    }
  });

  it('refuses sync when store still holds another account after switch', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-b' }, 'account_ready'),
        'account_ready',
      ),
    );
    seedUserState('user-a', [{ id: 'meal-a' }]);
    useAppStore.setState({
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-a',
      bodyProgressOwnerUserId: 'user-a',
    });

    const ctx = captureAccountSyncContext('user-b');
    const result = await syncWithCloud('user-b', ctx!);
    expect(result.ok).toBe(false);
    expect(upsertMock).not.toHaveBeenCalled();
  });

  it('pushes immutable A snapshot for a valid A session', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );
    seedUserState('user-a', [{ id: 'meal-a' }]);
    const ctx = captureAccountSyncContext('user-a');
    const result = await pushToCloud('user-a', ctx!);
    expect(result.ok).toBe(true);
    expect(upsertMock).toHaveBeenCalled();
    const syncCall = upsertMock.mock.calls.find((call) => call[0]?.user_id === 'user-a');
    expect(syncCall?.[0]?.logged_meals?.[0]?.id).toBe('meal-a');
  });

  it('pulls cloud into an empty V2 shell even when local updatedAt is newer', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );
    useAppStore.setState({
      profile: {
        ...createDefaultAccount(),
        id: 'user-a',
        displayName: '',
        onboardingComplete: false,
        updatedAt: '2099-01-01T00:00:00.000Z',
      },
      loggedMeals: [],
      plannedMeals: [],
      recipes: [],
      shopping: [],
      mealPlanSummary: null,
      mealPlanGenerationMeta: null,
      selectedHistoryDate: '2026-01-01',
      ...createEmptyDayTargetsState(),
      ...createEmptyBodyProgressState(),
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-a',
      bodyProgressOwnerUserId: 'user-a',
    });

    selectProfiles.mockResolvedValue({
      data: {
        id: 'user-a',
        display_name: 'R22 Account A',
        avatar_uri: null,
        goal: 'maintain',
        restrictions: '',
        daily_goals: { calories: 2111, protein: 140, carbs: 220, fat: 65 },
        onboarding_complete: true,
        height_cm: null,
        target_weight_kg: null,
        target_direction: null,
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    });
    selectSync.mockResolvedValue({
      data: {
        user_id: 'user-a',
        logged_meals: [{ id: 'meal-a', date: '2026-01-01', slot: 'lunch', name: 'SYNTH-A', components: [] }],
        planned_meals: [],
        recipes: [],
        shopping: [],
        meal_plan_summary: 'plan-a',
        selected_history_date: '2026-01-01',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    });

    const ctx = captureAccountSyncContext('user-a');
    const result = await syncWithCloud('user-a', ctx!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.direction).toBe('pull');
    expect(upsertMock).not.toHaveBeenCalled();
    expect(useAppStore.getState().profile.onboardingComplete).toBe(true);
    expect(useAppStore.getState().loggedMeals[0]?.name).toBe('SYNTH-A');
  });

  it('allows intentional empty onboarded state to push (not treated as empty shell)', async () => {
    setAccountSessionContext(
      withPhase(
        withOwner(createInitialSessionContext(), { kind: 'user', userId: 'user-a' }, 'account_ready'),
        'account_ready',
      ),
    );
    // Legitimate user cleared meals after onboarding — must remain pushable.
    useAppStore.setState({
      profile: {
        ...createDefaultAccount(),
        id: 'user-a',
        displayName: 'R22 Account A',
        onboardingComplete: true,
        updatedAt: '2099-06-01T00:00:00.000Z',
      },
      loggedMeals: [],
      plannedMeals: [],
      recipes: [],
      shopping: [],
      mealPlanSummary: null,
      mealPlanGenerationMeta: null,
      selectedHistoryDate: '2026-01-01',
      ...createEmptyDayTargetsState(),
      ...createEmptyBodyProgressState(),
      accountOwnerKind: 'user',
      accountOwnerUserId: 'user-a',
      bodyProgressOwnerUserId: 'user-a',
    });

    selectProfiles.mockResolvedValue({
      data: {
        id: 'user-a',
        display_name: 'R22 Account A',
        avatar_uri: null,
        goal: 'maintain',
        restrictions: '',
        daily_goals: { calories: 2111, protein: 140, carbs: 220, fat: 65 },
        onboarding_complete: true,
        height_cm: null,
        target_weight_kg: null,
        target_direction: null,
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    });
    selectSync.mockResolvedValue({
      data: {
        user_id: 'user-a',
        logged_meals: [{ id: 'old', date: '2026-01-01', slot: 'lunch', name: 'OLD', components: [] }],
        planned_meals: [],
        recipes: [],
        shopping: [],
        meal_plan_summary: 'old-plan',
        selected_history_date: '2026-01-01',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      error: null,
    });

    const ctx = captureAccountSyncContext('user-a');
    const result = await syncWithCloud('user-a', ctx!);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.direction).toBe('push');
    expect(upsertMock).toHaveBeenCalled();
    const syncCall = upsertMock.mock.calls.find((call) => call[0]?.user_id === 'user-a');
    expect(syncCall?.[0]?.logged_meals).toEqual([]);
  });
});
