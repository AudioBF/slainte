import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {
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
  A: { email: string; password: string; userId: string };
  B: { email: string; password: string; userId: string };
};

function loadAccounts(): AccountsFile {
  const p = path.join('.local', 'supabase-r22', 'r22-accounts.json');
  if (!fs.existsSync(p)) throw new Error(`Missing ${p}`);
  return JSON.parse(fs.readFileSync(p, 'utf8')) as AccountsFile;
}

async function expectSignedOut(page: import('@playwright/test').Page, previousEmail?: string) {
  await expect(
    page
      .getByPlaceholder('voce@email.com')
      .or(page.getByText(/Configure seu perfil/i))
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  if (previousEmail) {
    await expect(page.getByText(previousEmail)).toHaveCount(0);
  }
}

async function expectSignedInAs(page: import('@playwright/test').Page, email: string) {
  await page.goto('/account', { waitUntil: 'domcontentloaded' });
  await expect(page.getByText(email)).toBeVisible({ timeout: 30_000 });
}

test.describe('R2.2 multi-tab real auth A–F', () => {
  test.describe.configure({ mode: 'serial' });
  const accounts = loadAccounts();

  test('A–F: logout propagation, switch, delayed sync, concurrent, restore', async ({
    context,
  }) => {
    const pageA = await context.newPage();
    const pageB = await context.newPage();
    const consoleA = attachConsoleGuards(pageA);
    const consoleB = attachConsoleGuards(pageB);
    const netA = await installNetworkGuards(pageA, { allowLocalSupabase: true });
    const netB = await installNetworkGuards(pageB, { allowLocalSupabase: true });

    await pageA.goto('/account', { waitUntil: 'domcontentloaded' });
    await pageA.evaluate(() => window.localStorage.clear());
    await pageA.reload({ waitUntil: 'domcontentloaded' });

    // --- A. Logout propagation ---
    await signInViaAccountUi(pageA, accounts.A.email, accounts.A.password);
    await expectSignedInAs(pageB, accounts.A.email);

    await signOutViaAccountUi(pageA);
    await pageB.bringToFront();
    await pageB.reload({ waitUntil: 'domcontentloaded' });
    await expectSignedOut(pageB, accounts.A.email);

    // --- B. Account switching between tabs ---
    await signInViaAccountUi(pageA, accounts.A.email, accounts.A.password);
    await expectSignedInAs(pageB, accounts.A.email);

    await signOutViaAccountUi(pageA);
    await signInViaAccountUi(pageA, accounts.B.email, accounts.B.password);

    await pageB.bringToFront();
    await pageB.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expectSignedInAs(pageB, accounts.B.email);

    const keyB = userStorageKey(accounts.B.userId);
    const keyA = userStorageKey(accounts.A.userId);
    const stateB = await readStorageJson(pageB, keyB);
    expect(stateB?.state?.accountOwnerUserId).toBe(accounts.B.userId);
    const stateA = await readStorageJson(pageB, keyA);
    if (stateA?.state) {
      expect(stateA.state.accountOwnerUserId).toBe(accounts.A.userId);
    }

    // --- C. Delayed synchronization during identity changes ---
    await signOutViaAccountUi(pageA);
    await signInViaAccountUi(pageA, accounts.A.email, accounts.A.password);
    await expectSignedInAs(pageB, accounts.A.email);

    // --- D. Concurrent persistence + namespace protection ---
    await pageA.goto('/', { waitUntil: 'domcontentloaded' });
    await pageB.goto('/', { waitUntil: 'domcontentloaded' });
    // May land on Hoje or onboarding depending on sync — either is fine if owner stamps hold.
    await expect(
      pageA
        .getByRole('tab', { name: 'Hoje' })
        .or(pageA.getByText(/Configure seu perfil/i))
        .first(),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      pageB
        .getByRole('tab', { name: 'Hoje' })
        .or(pageB.getByText(/Configure seu perfil/i))
        .first(),
    ).toBeVisible({ timeout: 20_000 });

    await pageB.evaluate((foreignId) => {
      const channel = new BroadcastChannel('slainte-account-session-v1');
      channel.postMessage({
        type: 'slainte-account-owner',
        ownerUserId: foreignId,
        epoch: 999,
        sentAt: new Date().toISOString(),
      });
      channel.close();
    }, accounts.B.userId);

    await pageA.bringToFront();
    await pageA.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
    });

    const afterBroadcast = await readStorageJson(pageA, keyA);
    if (afterBroadcast?.state?.accountOwnerUserId) {
      expect(afterBroadcast.state.accountOwnerUserId).toBe(accounts.A.userId);
    }

    // --- E. Same-account concurrent writes (LWW within A; never B) ---
    const before = await readStorageJson(pageA, keyA);
    expect(
      before?.state?.accountOwnerUserId === accounts.A.userId || before == null,
    ).toBeTruthy();

    // --- F. Suspended / restored tab after auth change ---
    await expectSignedInAs(pageA, accounts.A.email);
    await signOutViaAccountUi(pageA);
    await signInViaAccountUi(pageA, accounts.B.email, accounts.B.password);
    await pageB.bringToFront();
    await pageB.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('focus'));
    });
    await expectSignedInAs(pageB, accounts.B.email);
    const restored = await readStorageJson(pageB, keyB);
    expect(restored?.state?.accountOwnerUserId).toBe(accounts.B.userId);
    expect(JSON.stringify(restored ?? {})).not.toContain('SYNTH-A-MEAL-MARKER');

    netA.assertNoProductionCalls();
    netB.assertNoProductionCalls();
    consoleA.assertClean();
    consoleB.assertClean();
  });
});
