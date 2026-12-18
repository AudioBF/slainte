/**
 * Visual capture for R1.4 Profile & Evolution (flags ON export in dist/).
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, process.env.R14_DIST || 'dist-qa-r1-4');
const outDir = path.join(root, 'docs', 'private', 'r1-4-screenshots');
const STORAGE_KEY = '@slainte/app-state/v2/guest';
const now = new Date().toISOString();
const today = now.slice(0, 10);

function offsetISO(iso, days) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const seed = {
  state: {
    profile: {
      id: 'r1-4-visual',
      displayName: 'Alex Synthetic',
      avatarUri: null,
      onboardingComplete: true,
      goal: 'maintain',
      restrictions: 'Sem lactose',
      dailyGoals: { calories: 2100, protein: 140, carbs: 239, fat: 65 },
      createdAt: now,
      updatedAt: now,
    },
    loggedMeals: [
      {
        id: 'm1',
        date: offsetISO(today, -2),
        slot: 'lunch',
        name: 'Frango e arroz',
        components: [
          {
            id: 'c1',
            name: 'Frango',
            weightGrams: 150,
            calories: 520,
            protein: 45,
            carbs: 40,
            fat: 12,
          },
        ],
      },
      {
        id: 'm2',
        date: today,
        slot: 'snack',
        name: 'Água com limão',
        components: [
          {
            id: 'c2',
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
    plannedMeals: [],
    recipes: [],
    shopping: [],
    mealPlanSummary: null,
    mealPlanGenerationMeta: null,
    selectedHistoryDate: today,
    accountOwnerKind: 'guest',
    accountOwnerUserId: null,
    bodyProgressOwnerUserId: null,
    bodyProgressEntries: [],
    bodyProfile: { heightCm: null, targetWeightKg: null, targetDirection: 'maintain' },
    bodyProgressSyncStatus: 'idle',
    bodyProgressLastSyncedAt: null,
  },
  version: 2,
};

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let url = decodeURIComponent((req.url || '/').split('?')[0]);
      if (url === '/') url = '/index.html';
      const file = path.normalize(path.join(dist, url));
      if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(fs.readFileSync(path.join(dist, 'index.html')));
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ port: server.address().port, server }));
    server.on('error', reject);
  });
}

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: true });
  console.log('saved', name);
}

async function main() {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error(`${path.basename(dist)} missing — run test:e2e:r1-4 export first`);
  }
  fs.mkdirSync(outDir, { recursive: true });
  const { port, server } = await startStaticServer();
  const browser = await chromium.launch();
  try {
    for (const vp of [
      { name: '390', width: 390, height: 844 },
      { name: 'desktop', width: 1280, height: 800 },
    ]) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.addInitScript(
        ({ key, value }) => {
          localStorage.setItem(key, JSON.stringify(value));
        },
        { key: STORAGE_KEY, value: seed },
      );
      await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('tab', { name: 'Hoje' }).waitFor({ timeout: 30_000 });
      await page.waitForTimeout(500);

      await page.getByRole('tab', { name: 'Evolução' }).click();
      await page.getByRole('radio', { name: 'Nutrição' }).waitFor({ timeout: 15_000 });
      await shot(page, `evolution-nutrition-${vp.name}`);

      await page.getByRole('radio', { name: 'Corpo' }).click();
      await page.getByText(/Ainda não disponível|Body Progress/i).first().waitFor({ timeout: 10_000 });
      await shot(page, `evolution-body-off-${vp.name}`);

      await page.getByRole('tab', { name: 'Perfil' }).click();
      await page.getByText('Metas nutricionais').first().waitFor({ timeout: 15_000 });
      await shot(page, `profile-${vp.name}`);

      await page.close();
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
