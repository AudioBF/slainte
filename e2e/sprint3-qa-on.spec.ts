import { expect, test } from '@playwright/test';
import {
  attachConsoleGuards,
  closeEntryFormIfOpen,
  fillEntryForm,
  gotoHydrated,
  installNetworkGuards,
  openProfile,
  readBodyEntries,
  seedSprint3State,
} from './sprint3-helpers';

const flagOn = process.env.QA_BODY_PROGRESS_ON === '1';

test.describe('Sprint 3 — flag ON', () => {
  test.skip(!flagOn, 'Requer build com EXPO_PUBLIC_USE_BODY_PROGRESS=true');

  test('CRUD peso, unique por dia, gráfico e empty/tendência', async ({ page }) => {
    const consoleGuard = attachConsoleGuards(page);
    const net = await installNetworkGuards(page);

    await seedSprint3State(page);
    await gotoHydrated(page);
    await openProfile(page);

    const bodySection = page.getByLabel('Seção evolução corporal');
    await bodySection.scrollIntoViewIfNeeded();
    await expect(bodySection).toBeVisible();
    await page.getByLabel('Altura em centímetros').fill('177');
    await page.getByLabel('Peso alvo em quilogramas').fill('75');
    await page.getByRole('button', { name: 'Salvar evolução corporal' }).click();

    await page.getByRole('button', { name: 'Ver progresso' }).click();
    await expect(page.getByRole('heading', { name: 'Progresso' })).toBeVisible();
    await expect(page.getByLabel('Nenhum registro ainda')).toBeVisible();

    await page.getByRole('button', { name: 'Registrar evolução' }).click();
    await fillEntryForm(page, { dateISO: '2026-08-01', weight: '80', waist: '92' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByLabel('Resumo de peso')).toContainText('80');
    await closeEntryFormIfOpen(page);
    await expect(page.getByText(/cintura 92/)).toBeVisible();
    await expect.poll(async () => (await readBodyEntries(page)).length).toBeGreaterThan(0);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Progresso/ })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByLabel('Resumo de peso')).toContainText('80');

    await page.getByRole('button', { name: 'Registrar evolução' }).click();
    await fillEntryForm(page, { dateISO: '2026-08-15', weight: '78' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByLabel('Peso atual')).toContainText('78');
    await expect(page.getByRole('button', { name: 'Remover registro de 2026-08-15' })).toBeVisible();
    await closeEntryFormIfOpen(page);

    await page.getByRole('button', { name: 'Registrar evolução' }).click();
    await fillEntryForm(page, { dateISO: '2026-08-01', weight: '79' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Já existe um registro nesta data')).toBeVisible();
    await page.getByRole('button', { name: 'Editar existente' }).click();
    await fillEntryForm(page, { weight: '79.5' });
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByLabel('Resumo de peso')).toContainText('79');
    await closeEntryFormIfOpen(page);

    await expect(page.getByText('Peso ao longo do tempo')).toBeVisible();
    await expect(
      page.getByText(/Mais registros são necessários para calcular tendência/),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Remover registro de 2026-08-15' }).click();
    await page.getByRole('button', { name: 'Apagar' }).click();
    await expect(page.getByRole('button', { name: 'Remover registro de 2026-08-15' })).toHaveCount(0);

    const stored = await readBodyEntries(page);
    expect(stored.length).toBeGreaterThanOrEqual(1);

    consoleGuard.assertClean();
    net.assertNoProductionCalls();
  });
});
