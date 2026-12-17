import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  attachConsoleGuards,
  installNetworkGuards,
  readStorageJson,
  signInViaAccountUi,
  signOutViaAccountUi,
  userStorageKey,
} from './helpers';

type AccountsFile = {
  apiUrl: string;
  anonKey: string;
  A: { email: string; password: string; userId: string; markers: { mealName: string } };
  B: { email: string; password: string; userId: string; markers: { mealName: string } };
};

function loadAccounts(): AccountsFile {
  const p = path.join('.local', 'supabase-r22', 'r22-accounts.json');
  if (!fs.existsSync(p)) {
    throw new Error(`Missing ${p} — run bootstrap + seed first`);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8')) as AccountsFile;
}

test.describe('R2.2 real auth A/B (local Supabase)', () => {
  test.describe.configure({ mode: 'serial' });
  const accounts = loadAccounts();

  test('sign-in A → logout → sign-in B isolates UI + storage namespaces', async ({
    page,
  }) => {
    const consoleGuard = attachConsoleGuards(page);
    const network = await installNetworkGuards(page, { allowLocalSupabase: true });

    // Fresh install: clear once before first navigation (not via addInitScript —
    // that would wipe auth on every subsequent goto).
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => window.localStorage.clear());
    await page.reload({ waitUntil: 'domcontentloaded' });

    await signInViaAccountUi(page, accounts.A.email, accounts.A.password);

    const keyA = userStorageKey(accounts.A.userId);
    await expect
      .poll(async () => {
        const raw = await readStorageJson(page, keyA);
        return raw?.state?.accountOwnerUserId ?? null;
      }, { timeout: 30_000 })
      .toBe(accounts.A.userId);

    // Already on /account after sign-in — pull cloud into empty V2 shell.
    await expect(page.getByText(accounts.A.email)).toBeVisible({ timeout: 10_000 });
    const syncBtn = page.getByRole('button', { name: /Sincronizar agora/i });
    await expect(syncBtn).toBeVisible({ timeout: 10_000 });
    await syncBtn.click();
    await expect(page.getByText(/Sincronizado|Última sync|ainda não sincronizado/i)).toBeVisible({
      timeout: 30_000,
    });

    await expect
      .poll(async () => {
        const raw = await readStorageJson(page, keyA);
        return {
          onboarded: Boolean(raw?.state?.profile?.onboardingComplete),
          meal: JSON.stringify(raw?.state?.loggedMeals ?? []).includes('SYNTH-A-MEAL-MARKER'),
          name: raw?.state?.profile?.displayName ?? '',
        };
      }, { timeout: 45_000 })
      .toEqual(
        expect.objectContaining({
          onboarded: true,
          meal: true,
          name: expect.stringContaining('Account A'),
        }),
      );

    const storedA = await readStorageJson(page, keyA);
    expect(storedA?.state?.accountOwnerUserId).toBe(accounts.A.userId);
    expect(JSON.stringify(storedA ?? {})).not.toContain('SYNTH-B-MEAL-MARKER');
    expect(JSON.stringify(storedA ?? {})).toContain('SYNTH-A-MEAL-MARKER');

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 20_000 });

    await signOutViaAccountUi(page);

    // After logout, user key must not be rewritten as guest content from B
    await signInViaAccountUi(page, accounts.B.email, accounts.B.password);
    const keyB = userStorageKey(accounts.B.userId);
    await expect
      .poll(async () => {
        const raw = await readStorageJson(page, keyB);
        return raw?.state?.accountOwnerUserId ?? null;
      }, { timeout: 30_000 })
      .toBe(accounts.B.userId);

    const storedB = await readStorageJson(page, keyB);
    expect(storedB?.state?.accountOwnerUserId).toBe(accounts.B.userId);
    expect(JSON.stringify(storedB ?? {})).not.toContain('SYNTH-A-MEAL-MARKER');

    // A's namespace must remain A's (or absent) — never stamped as B
    const storedAAfter = await readStorageJson(page, keyA);
    if (storedAAfter?.state) {
      expect(storedAAfter.state.accountOwnerUserId).toBe(accounts.A.userId);
      expect(storedAAfter.state.accountOwnerUserId).not.toBe(accounts.B.userId);
    }

    network.assertNoProductionCalls();
    consoleGuard.assertClean();
  });

  test('matching legacy profile id does not migrate into authenticated namespace', async ({
    page,
  }) => {
    const consoleGuard = attachConsoleGuards(page);
    const network = await installNetworkGuards(page, { allowLocalSupabase: true });

    const contaminated = {
      state: {
        profile: {
          id: accounts.B.userId,
          displayName: 'Legacy looks like B',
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
            id: 'meal-from-a-legacy',
            date: '2026-01-01',
            slot: 'lunch',
            name: 'LEGACY-CONTAMINATED-A-MEAL',
            components: [],
          },
        ],
        plannedMeals: [],
        recipes: [],
        shopping: [],
        mealPlanSummary: null,
        bodyProgressEntries: [],
      },
      version: 2,
    };

    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await page.evaluate(
      ({ legacyKey, guestKey, userKey, payload }) => {
        window.localStorage.clear();
        window.localStorage.setItem(legacyKey, JSON.stringify(payload));
        window.localStorage.removeItem(guestKey);
        window.localStorage.removeItem(userKey);
        window.localStorage.removeItem('@slainte/app-state/v2/legacy-quarantine');
        window.localStorage.removeItem('@slainte/app-state/v2/legacy-migration-meta');
      },
      {
        legacyKey: LEGACY_STORAGE_KEY,
        guestKey: STORAGE_KEY,
        userKey: userStorageKey(accounts.B.userId),
        payload: contaminated,
      },
    );
    await page.reload({ waitUntil: 'domcontentloaded' });

    await signInViaAccountUi(page, accounts.B.email, accounts.B.password);

    const userState = await readStorageJson(page, userStorageKey(accounts.B.userId));
    const meals = JSON.stringify(userState?.state?.loggedMeals ?? []);
    expect(meals).not.toContain('LEGACY-CONTAMINATED-A-MEAL');

    const quarantine = await readStorageJson(
      page,
      '@slainte/app-state/v2/legacy-quarantine',
    );
    expect(quarantine).toBeTruthy();
    expect(JSON.stringify(quarantine)).toContain('LEGACY-CONTAMINATED-A-MEAL');

    const legacyStill = await page.evaluate(
      (k) => window.localStorage.getItem(k),
      LEGACY_STORAGE_KEY,
    );
    expect(legacyStill).toBeTruthy();

    network.assertNoProductionCalls();
    consoleGuard.assertClean();
  });

  test('guest namespace is not auto-assigned to the next signed-in account', async ({
    page,
  }) => {
    const consoleGuard = attachConsoleGuards(page);
    const network = await installNetworkGuards(page, { allowLocalSupabase: true });

    const guestPayload = {
      state: {
        profile: {
          id: 'qa-local-user',
          displayName: 'Guest Private',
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
            id: 'guest-meal',
            date: '2026-01-01',
            slot: 'lunch',
            name: 'GUEST-ONLY-MEAL-MARKER',
            components: [],
          },
        ],
        plannedMeals: [],
        recipes: [],
        shopping: [],
        mealPlanSummary: null,
        accountOwnerKind: 'guest',
        accountOwnerUserId: null,
        bodyProgressEntries: [],
      },
      version: 2,
    };

    await page.goto('/account', { waitUntil: 'domcontentloaded' });
    await page.evaluate(
      ({ guestKey, payload }) => {
        window.localStorage.clear();
        window.localStorage.setItem(guestKey, JSON.stringify(payload));
      },
      { guestKey: STORAGE_KEY, payload: guestPayload },
    );
    await page.reload({ waitUntil: 'domcontentloaded' });

    await signInViaAccountUi(page, accounts.A.email, accounts.A.password);
    const userState = await readStorageJson(page, userStorageKey(accounts.A.userId));
    expect(JSON.stringify(userState ?? {})).not.toContain('GUEST-ONLY-MEAL-MARKER');

    const guestAfter = await readStorageJson(page, STORAGE_KEY);
    expect(JSON.stringify(guestAfter ?? {})).toContain('GUEST-ONLY-MEAL-MARKER');

    network.assertNoProductionCalls();
    consoleGuard.assertClean();
  });
});
