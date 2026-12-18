import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  gotoHydrated,
  installNetworkGuards,
  openTab,
  seedAppState,
} from './helpers';

test.describe('R1.3 — Home & Diet (fitness nav ON)', () => {
  test('Hoje shows energy, remaining and quick actions without invented training', async ({
    page,
  }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    await seedAppState(page, { displayName: 'R13 Home' });
    await gotoHydrated(page);

    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible();
    await expect(page.getByText('Energia').first()).toBeVisible();
    await expect(page.getByText(/Restam|Acima da meta|Sem meta/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fotografar', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '+ Manual' })).toBeVisible();
    await expect(page.getByText(/treino|carga|série|IMC/i)).toHaveCount(0);

    await openTab(page, 'Dieta');
    await expect(page.getByRole('tab', { name: 'Dieta' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('radio', { name: 'Diário' })).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Plano semanal' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fotografar refeição' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lista de compras' })).toBeVisible();

    await page.getByRole('radio', { name: 'Plano semanal' }).click();
    await expect(page.getByRole('button', { name: /Gerar cardápio/i })).toBeVisible();

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});

test.describe('R1.3 — Manual meal entry', () => {
  test('manual form starts empty, saves zeros deliberately, no AI request', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    await seedAppState(page, { displayName: 'R13 Manual' });
    await gotoHydrated(page);

    await page.goto('/meal-manual', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Registo manual/i })).toBeVisible({
      timeout: 15_000,
    });

    const name = page.getByLabel('Nome da refeição');
    const calories = page.getByLabel('Calorias');
    await expect(name).toHaveValue('');
    await expect(calories).toHaveValue('');

    await name.fill('Água com limão');
    await calories.fill('0');
    await page.getByLabel('Proteína em gramas').fill('0');
    await page.getByLabel('Carboidratos em gramas').fill('0');
    await page.getByLabel('Gordura em gramas').fill('0');
    await page.getByRole('button', { name: 'Guardar refeição' }).click();

    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Água com limão')).toBeVisible();

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
