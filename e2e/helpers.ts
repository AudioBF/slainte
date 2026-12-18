import { expect, type Page, type Request } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/** R2 account-scoped guest namespace (unsigned E2E runs as guest). */
export const STORAGE_KEY = '@slainte/app-state/v2/guest';
/** Legacy BL-002 key — kept for migration/quarantine tests only. */
export const LEGACY_STORAGE_KEY = '@slainte/app-state/v1';
export const ARTIFACTS = path.join('artifacts', 'qa-sprint-1');

export const LEGACY_GOALS = {
  calories: 3260,
  protein: 160,
  carbs: 450,
  fat: 80,
} as const;

export const DEFAULTS = {
  lose: { calories: 1800, protein: 130, carbs: 196, fat: 55 },
  maintain: { calories: 2100, protein: 140, carbs: 239, fat: 65 },
  gain: { calories: 2600, protein: 160, carbs: 321, fat: 75 },
} as const;

const BLOCKED_HOST_PARTS = [
  'supabase.co',
  'functions.supabase',
  'generativelanguage.googleapis.com',
  'googleapis.com',
];

export type SeedProfile = {
  displayName?: string;
  goal?: 'lose' | 'maintain' | 'gain';
  restrictions?: string;
  dailyGoals?: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  /** Optional synthetic logged meals for history / Evolution tests. */
  loggedMeals?: unknown[];
};

export function ensureArtifactsDir() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
}

export async function screenshot(page: Page, name: string) {
  ensureArtifactsDir();
  const file = path.join(ARTIFACTS, `${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

export function createSeedState(profile: SeedProfile = {}) {
  const now = new Date().toISOString();
  return {
    state: {
      profile: {
        id: 'qa-local-user',
        displayName: profile.displayName ?? 'QA Local',
        avatarUri: null,
        onboardingComplete: true,
        goal: profile.goal ?? 'maintain',
        restrictions: profile.restrictions ?? '',
        dailyGoals: profile.dailyGoals ?? { ...DEFAULTS.maintain },
        createdAt: now,
        updatedAt: now,
      },
      loggedMeals: profile.loggedMeals ?? [],
      plannedMeals: [],
      recipes: [],
      shopping: [],
      mealPlanSummary: null,
      mealPlanGenerationMeta: null,
      selectedHistoryDate: now.slice(0, 10),
      accountOwnerKind: 'guest',
      accountOwnerUserId: null,
      bodyProgressOwnerUserId: null,
      bodyProgressEntries: [],
      bodyProfile: {
        heightCm: null,
        targetWeightKg: null,
        targetDirection: 'maintain',
      },
      bodyProgressSyncStatus: 'idle',
      bodyProgressLastSyncedAt: null,
    },
    version: 2,
  };
}

export async function seedAppState(page: Page, profile: SeedProfile = {}) {
  const payload = createSeedState(profile);
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: STORAGE_KEY, value: JSON.stringify(payload) },
  );
}

export async function installNetworkGuards(page: Page, options?: { allowLocalSupabase?: boolean }) {
  const blockedAttempts: string[] = [];
  const otherRemote: string[] = [];
  const allowLocalSupabase = options?.allowLocalSupabase === true;

  await page.route('**/*', async (route) => {
    const url = route.request().url();
    let host = '';
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch {
      host = '';
    }
    const isLocalHost =
      host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
    const isLocal =
      isLocalHost ||
      url.startsWith('data:') ||
      url.startsWith('blob:');

    // Always refuse hosted Supabase / Gemini — even if somehow mixed into local runs.
    if (BLOCKED_HOST_PARTS.some((part) => url.includes(part))) {
      blockedAttempts.push(url);
      await route.abort();
      return;
    }

    if (!isLocal && /^https?:\/\//i.test(url)) {
      otherRemote.push(url);
      if (allowLocalSupabase) {
        // Real-auth suite may only talk to allowlisted local hosts; abort other remotes.
        blockedAttempts.push(url);
        await route.abort();
        return;
      }
    }

    await route.continue();
  });

  return {
    getBlockedAttempts: () => [...blockedAttempts],
    getOtherRemote: () => [...otherRemote],
    assertNoProductionCalls: () => {
      expect(blockedAttempts, blockedAttempts.join('\n')).toEqual([]);
    },
  };
}

export function userStorageKey(userId: string) {
  return `@slainte/app-state/v2/user/${userId}`;
}

export async function readStorageJson(page: Page, key: string) {
  return page.evaluate((k) => {
    const raw = window.localStorage.getItem(k);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }, key);
}

export async function signInViaAccountUi(
  page: Page,
  email: string,
  password: string,
) {
  await page.goto('/account', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: /Conta/i })).toBeVisible({
    timeout: 20_000,
  });
  // Prefer sign-in mode
  const enterBtn = page.getByRole('button', { name: /^Entrar$/i }).first();
  if (await enterBtn.isVisible().catch(() => false)) {
    await enterBtn.click();
  }
  await page.getByPlaceholder('voce@email.com').fill(email);
  await page.getByPlaceholder('Mínimo 6 caracteres').fill(password);
  await page.getByRole('button', { name: /^Entrar$/i }).last().click();
  await expect(page.getByText(email)).toBeVisible({ timeout: 30_000 });
}

export async function signOutViaAccountUi(page: Page) {
  // Prefer in-app navigation to avoid full reload races with auth hydration.
  const sair = page.getByRole('button', { name: /^Sair$/i });
  if (!(await sair.isVisible().catch(() => false))) {
    await page.goto('/account', { waitUntil: 'domcontentloaded' });
  }
  await expect(page.getByRole('button', { name: /^Sair$/i })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole('button', { name: /^Sair$/i }).click();
  // After logout the guest namespace may open onboarding (empty) or the Conta form.
  await expect(
    page
      .getByPlaceholder('voce@email.com')
      .or(page.getByText(/Configure seu perfil/i))
      .first(),
  ).toBeVisible({ timeout: 20_000 });
}

/** Soft navigate via SPA when possible; falls back to goto. */
export async function softGoto(page: Page, path: string) {
  const handled = await page.evaluate((target) => {
    try {
      // Expo Router / RN web often keeps history API.
      window.history.pushState({}, '', target);
      window.dispatchEvent(new PopStateEvent('popstate'));
      return true;
    } catch {
      return false;
    }
  }, path);
  if (!handled) {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
  }
}

export function attachConsoleGuards(page: Page) {
  const errors: string[] = [];
  const warnings: string[] = [];

  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      // RN Web / Expo noise known non-critical
      if (/Download the React DevTools/i.test(text)) return;
      if (/props\.pointerEvents is deprecated/i.test(text)) return;
      errors.push(`console.error: ${text}`);
    } else if (msg.type() === 'warning') {
      warnings.push(text);
    }
  });
  page.on('requestfailed', (req: Request) => {
    const url = req.url();
    const reason = req.failure()?.errorText ?? 'unknown';
    // Navigations commonly abort in-flight font/auth requests — not app errors.
    if (/ERR_ABORTED/i.test(reason)) return;
    if (/\.(ttf|woff2?|otf)(\?|$)/i.test(url)) return;
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      errors.push(`requestfailed local: ${url} — ${reason}`);
    }
  });

  return {
    getErrors: () => [...errors],
    getWarnings: () => [...warnings],
    assertClean: () => {
      expect(errors, errors.join('\n')).toEqual([]);
    },
  };
}

export async function readPersistedProfile(page: Page) {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed.state?.profile ?? null;
  }, STORAGE_KEY);
}

export async function gotoHydrated(page: Page, path = '/') {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 20_000 });
}

export async function openProfile(page: Page) {
  await page.getByRole('button', { name: 'Abrir perfil' }).click();
  await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();
}

export async function openTab(page: Page, name: string) {
  await page.getByRole('tab', { name }).click();
  await expect(page.getByRole('tab', { name })).toBeVisible();
}

export function macroField(page: Page, kind: 'Calorias' | 'Proteína' | 'Carboidrato' | 'Gordura') {
  return page.getByRole('textbox', { name: new RegExp(`^${kind},`, 'i') });
}

export async function fillMacro(
  page: Page,
  kind: 'Calorias' | 'Proteína' | 'Carboidrato' | 'Gordura',
  value: string,
) {
  const field = macroField(page, kind);
  await field.click();
  await field.fill(value);
}

export async function expectMacroValues(
  page: Page,
  goals: { calories: number; protein: number; carbs: number; fat: number },
) {
  await expect(macroField(page, 'Calorias')).toHaveValue(String(goals.calories));
  await expect(macroField(page, 'Proteína')).toHaveValue(String(goals.protein));
  await expect(macroField(page, 'Carboidrato')).toHaveValue(String(goals.carbs));
  await expect(macroField(page, 'Gordura')).toHaveValue(String(goals.fat));
}
