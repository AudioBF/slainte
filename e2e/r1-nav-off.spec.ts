import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  gotoHydrated,
  installNetworkGuards,
  openProfile,
  openTab,
  seedAppState,
} from './helpers';

test.describe('R1.2 — fitness nav OFF (legacy)', () => {
  test('preserves five primary tabs and Profile modal', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    await seedAppState(page, { displayName: 'Nav Off QA' });
    await gotoHydrated(page);

    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Refeição' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Dieta' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Compras' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Mercados' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Evolução' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Perfil' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Treino' })).toHaveCount(0);

    await openTab(page, 'Dieta');
    await openTab(page, 'Compras');
    await openTab(page, 'Mercados');
    await openTab(page, 'Hoje');

    await openProfile(page);
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();

    await page.goto('/me', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible({ timeout: 15_000 });

    await page.goto('/evolution', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 15_000 });

    await page.goto('/training', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 15_000 });

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
