import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  gotoHydrated,
  installNetworkGuards,
  openTab,
  seedAppState,
} from './helpers';

test.describe('R1.4 — Profile & Evolution (fitness nav ON)', () => {
  test('Perfil categories and /profile redirect; Evolução empty + zero-calorie day', async ({
    page,
  }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    const today = new Date().toISOString().slice(0, 10);

    await seedAppState(page, {
      displayName: 'R14 Profile',
      loggedMeals: [
        {
          id: 'zero-day',
          date: today,
          slot: 'snack',
          name: 'Água',
          components: [
            {
              id: 'c0',
              name: 'Água',
              weightGrams: 250,
              calories: 0,
              protein: 0,
              carbs: 0,
              fat: 0,
            },
          ],
        },
      ],
    });
    await gotoHydrated(page);

    await openTab(page, 'Perfil');
    await expect(page.getByText('Conta').first()).toBeVisible();
    await expect(page.getByText('Metas nutricionais').first()).toBeVisible();
    await expect(page.getByText('Rotina semanal').first()).toBeVisible();
    await expect(page.getByText('Preferências').first()).toBeVisible();
    await expect(page.getByText('Privacidade e aplicação').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Voltar para Hoje' })).toHaveCount(0);

    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();

    await openTab(page, 'Evolução');
    await expect(page.getByRole('radio', { name: 'Nutrição' })).toBeVisible();
    await expect(page.getByText(/dias com refeições|Médias nos dias registados/i).first()).toBeVisible();
    await expect(page.getByText(/não é meta histórica/i).first()).toBeVisible();

    await page.getByRole('radio', { name: 'Corpo' }).click();
    await expect(page.getByText(/Body Progress permanece desligado|Ainda não disponível/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Abrir evolução corporal' })).toHaveCount(0);

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });

  test('Evolução empty week and Treino not shown as a primary section', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    await seedAppState(page, { displayName: 'R14 Empty' });
    await gotoHydrated(page);

    await openTab(page, 'Evolução');
    await expect(page.getByText(/Sem registos nesta semana/i)).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Treino' })).toHaveCount(0);
    await expect(page.getByText('Performance')).toHaveCount(0);

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
