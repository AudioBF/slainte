import { expect, test } from '@playwright/test';
import {
  STORAGE_KEY,
  attachConsoleGuards,
  createSeedState,
  installNetworkGuards,
} from './helpers';

test.describe('R2.1 multi-tab smoke (unsigned / guest)', () => {
  test('two tabs share guest namespace without crashing on focus/broadcast', async ({
    context,
  }) => {
    const pageA = await context.newPage();
    const pageB = await context.newPage();
    const consoleA = attachConsoleGuards(pageA);
    const consoleB = attachConsoleGuards(pageB);
    const netA = await installNetworkGuards(pageA);
    const netB = await installNetworkGuards(pageB);

    const seed = createSeedState({ displayName: 'QA MultiTab' });
    for (const page of [pageA, pageB]) {
      await page.addInitScript(
        ({ key, value }) => {
          window.localStorage.setItem(key, value);
        },
        { key: STORAGE_KEY, value: JSON.stringify(seed) },
      );
    }

    await pageA.goto('/', { waitUntil: 'domcontentloaded' });
    await pageB.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(pageA.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 20_000 });
    await expect(pageB.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 20_000 });

    // Peer broadcast (same channel the app uses) must not throw in either tab.
    await pageB.evaluate(() => {
      const channel = new BroadcastChannel('slainte-account-session-v1');
      channel.postMessage({
        type: 'slainte-account-owner',
        ownerUserId: null,
        epoch: 1,
        sentAt: new Date().toISOString(),
      });
      channel.close();
    });

    await pageA.bringToFront();
    await expect(pageA.getByRole('tab', { name: 'Hoje' })).toBeVisible();
    await expect(pageB.getByRole('tab', { name: 'Hoje' })).toBeVisible();

    netA.assertNoProductionCalls();
    netB.assertNoProductionCalls();
    consoleA.assertClean();
    consoleB.assertClean();
  });
});
