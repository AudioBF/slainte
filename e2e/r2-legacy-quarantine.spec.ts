import { expect, test } from '@playwright/test';
import {
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  attachConsoleGuards,
  installNetworkGuards,
} from './helpers';

const CONTAMINATED = {
  state: {
    profile: {
      id: 'auth-b',
      displayName: 'Account B',
      avatarUri: null,
      onboardingComplete: true,
      goal: 'maintain',
      restrictions: '',
      dailyGoals: { calories: 2100, protein: 140, carbs: 239, fat: 65 },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    },
    loggedMeals: [
      {
        id: 'meal-from-a',
        date: '2026-01-01',
        slot: 'lunch',
        name: 'Contaminated meal from A',
        components: [],
      },
    ],
    plannedMeals: [],
    recipes: [],
    shopping: [],
    mealPlanSummary: null,
    bodyProgressEntries: [
      {
        id: 'e-a',
        userId: 'auth-a',
        dateISO: '2026-01-01',
        weightKg: 80,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  },
  version: 2,
};

test.describe('R2.1 legacy ownership fail-closed', () => {
  test('contaminated V1 is quarantined and not promoted into guest', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const network = await installNetworkGuards(page);

    await page.addInitScript(
      ({ legacyKey, guestKey, payload }) => {
        window.localStorage.setItem(legacyKey, JSON.stringify(payload));
        window.localStorage.removeItem(guestKey);
        window.localStorage.removeItem('@slainte/app-state/v2/legacy-quarantine');
        window.localStorage.removeItem('@slainte/app-state/v2/legacy-migration-meta');
      },
      {
        legacyKey: LEGACY_STORAGE_KEY,
        guestKey: STORAGE_KEY,
        payload: CONTAMINATED,
      },
    );

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Guest with empty private state → onboarding (not contaminated Hoje).
    await expect(page.getByText(/bem-vind|onboarding|começar|objetivo/i).first()).toBeVisible({
      timeout: 20_000,
    });

    const storage = await page.evaluate(
      ({ legacyKey, guestKey }) => {
        return {
          legacy: window.localStorage.getItem(legacyKey),
          guest: window.localStorage.getItem(guestKey),
          quarantine: window.localStorage.getItem('@slainte/app-state/v2/legacy-quarantine'),
          meta: window.localStorage.getItem('@slainte/app-state/v2/legacy-migration-meta'),
        };
      },
      { legacyKey: LEGACY_STORAGE_KEY, guestKey: STORAGE_KEY },
    );

    expect(storage.legacy).toContain('meal-from-a');
    expect(storage.quarantine).toContain('meal-from-a');
    expect(storage.meta).toContain('quarantined');
    // Guest must not receive the contaminated auth-profile blob.
    if (storage.guest) {
      expect(storage.guest).not.toContain('meal-from-a');
      expect(storage.guest).not.toContain('auth-a');
    }

    network.assertNoProductionCalls();
    consoleGuard.assertClean();
  });
});
