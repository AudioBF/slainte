import { expect, type Page } from '@playwright/test';
import {
  STORAGE_KEY,
  attachConsoleGuards,
  createSeedState,
  gotoHydrated,
  installNetworkGuards,
  openProfile,
} from './helpers';

export const ARTIFACTS_3 = 'artifacts/qa-sprint-3';

export { attachConsoleGuards, installNetworkGuards, openProfile, gotoHydrated };

export async function seedSprint3State(page: Page) {
  const payload = createSeedState({ displayName: 'QA Body' });
  await page.addInitScript(
    ({ key, value }) => {
      // Não sobrescrever no reload — preserva registros corporais do teste.
      if (!window.localStorage.getItem(key)) {
        window.localStorage.setItem(key, value);
      }
    },
    { key: STORAGE_KEY, value: JSON.stringify(payload) },
  );
}

export async function openProgressFromProfile(page: Page) {
  await openProfile(page);
  await page.getByRole('button', { name: 'Ver progresso' }).click();
  await expect(page.getByRole('heading', { name: 'Progresso' })).toBeVisible();
}

export async function closeEntryFormIfOpen(page: Page) {
  const dateField = page.getByLabel('Data do registro');
  if ((await dateField.count()) === 0) return;
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dateField).toHaveCount(0);
}

export async function fillRnField(page: Page, label: string, value: string) {
  const el = page.getByLabel(label);
  await el.click();
  await el.press('Control+A');
  await el.press('Backspace');
  await el.fill(value);
}

export async function fillEntryForm(
  page: Page,
  input: { dateISO?: string; weight: string; waist?: string },
) {
  if (input.dateISO) {
    await fillRnField(page, 'Data do registro', input.dateISO);
  }
  await fillRnField(page, 'Peso em quilogramas', input.weight);
  if (input.waist) {
    await fillRnField(page, 'Cintura em centímetros', input.waist);
  }
}

export async function readBodyEntries(page: Page) {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return parsed.state?.bodyProgressEntries ?? [];
  }, STORAGE_KEY);
}
