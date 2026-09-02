import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  gotoHydrated,
  installNetworkGuards,
  openProfile,
  seedSprint3State,
} from './sprint3-helpers';

test.describe('Sprint 3 — flag OFF', () => {
  test('Perfil legado; /progress não aparece; Sprint 2 intacto', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);

    await seedSprint3State(page);
    await gotoHydrated(page);
    await openProfile(page);

    await expect(page.getByLabel('Seção evolução corporal')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Ver progresso' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agenda e tipos de dia' })).toBeVisible();

    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Progresso' })).toHaveCount(0);

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
