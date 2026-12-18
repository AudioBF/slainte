import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  gotoHydrated,
  installNetworkGuards,
  openTab,
  seedAppState,
} from './helpers';

test.describe('R1.2 — fitness nav ON', () => {
  test('shows four tabs, hides Treino, keeps secondary deep links', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);
    await seedAppState(page, { displayName: 'Nav On QA' });
    await gotoHydrated(page);

    await expect(page.getByRole('tab', { name: 'Hoje' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Dieta' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Evolução' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible();

    await expect(page.getByRole('tab', { name: 'Refeição' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Compras' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Mercados' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Treino' })).toHaveCount(0);

    await openTab(page, 'Dieta');
    await expect(page.getByRole('button', { name: 'Lista de compras' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Fotografar refeição' })).toBeVisible();

    await page.getByRole('button', { name: 'Lista de compras' }).click();
    await expect(page.getByRole('heading', { name: /Compras/i })).toBeVisible();
    // Dieta remains the highlighted parent tab while shopping is focused.
    await expect(page.getByRole('tab', { name: 'Dieta' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'Hoje' })).not.toHaveAttribute('aria-selected', 'true');

    await page.getByRole('button', { name: 'Voltar para Dieta' }).click();
    await expect(page.getByRole('heading', { name: /Dieta/i })).toBeVisible();

    await page.getByRole('button', { name: 'Fotografar refeição' }).click();
    await expect(page.getByRole('heading', { name: /Refeição/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Dieta' })).toHaveAttribute('aria-selected', 'true');

    await openTab(page, 'Evolução');
    await expect(page.getByRole('radio', { name: 'Nutrição' })).toBeVisible();
    await expect(page.getByText(/Sem registos nesta semana|Últimos 7 dias/i).first()).toBeVisible();
    await page.getByRole('radio', { name: 'Corpo' }).click();
    await expect(page.getByText('Ainda não disponível').first()).toBeVisible();
    await expect(page.getByText(/nenhum dado fabricado/i).first()).toBeVisible();

    await openTab(page, 'Perfil');
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();
    await expect(page.getByText('Conta').first()).toBeVisible();
    await expect(page.getByText('Metas nutricionais').first()).toBeVisible();

    await page.goto('/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('tab', { name: 'Perfil' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /Perfil/i })).toBeVisible();

    await page.goto('/shopping', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Compras/i })).toBeVisible({ timeout: 15_000 });

    await page.goto('/markets', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Mercados/i })).toBeVisible({ timeout: 15_000 });

    await page.goto('/meal', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Refeição/i })).toBeVisible({ timeout: 15_000 });

    await page.goto('/training', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/Treino ainda não disponível/i)).toBeVisible({ timeout: 15_000 });

    await page.goto('/progress', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Evolução/i })).toBeVisible({ timeout: 15_000 });

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
