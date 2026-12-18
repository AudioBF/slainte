/**
 * Visual capture for R1.2 fitness navigation (flag ON export in dist/).
 * Serves ./dist — export with EXPO_PUBLIC_USE_FITNESS_NAV=true first.
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const outDir = path.join(root, 'docs', 'private', 'r1-2-screenshots');
const STORAGE_KEY = '@slainte/app-state/v2/guest';
const now = new Date().toISOString();
const today = now.slice(0, 10);

const seed = {
  state: {
    profile: {
      id: 'r1-2-visual',
      displayName: 'Alex Synthetic',
      avatarUri: null,
      onboardingComplete: true,
      goal: 'maintain',
      restrictions: '',
      dailyGoals: { calories: 2100, protein: 140, carbs: 239, fat: 65 },
      createdAt: now,
      updatedAt: now,
    },
    loggedMeals: [
      {
        id: 'meal-synth-1',
        date: today,
        slot: 'breakfast',
        name: 'Ovos mexidos',
        components: [
          { id: 'c1', name: 'Ovos', grams: 120, calories: 180, protein: 16, carbs: 1, fat: 12 },
        ],
      },
    ],
    plannedMeals: [],
    recipes: [],
    shopping: [
      { id: 'shop-1', name: 'Ovos', quantity: '12', checked: false, fromPlan: false },
    ],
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

async function main() {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error('dist/ missing — export with USE_FITNESS_NAV=true first');
  }
  fs.mkdirSync(outDir, { recursive: true });
  const { port, server } = await startStaticServer();
  const browser = await chromium.launch();
  try {
    for (const vp of [
      { name: '390', width: 390, height: 844 },
      { name: 'desktop', width: 1280, height: 800 },
    ]) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.addInitScript(
        ({ key, value }) => window.localStorage.setItem(key, value),
        { key: STORAGE_KEY, value: JSON.stringify(seed) },
      );
      await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
      await page.getByRole('tab', { name: 'Hoje' }).waitFor({ timeout: 20_000 });

      const shots = [
        ['home', async () => {}],
        ['diet', async () => {
          await page.getByRole('tab', { name: 'Dieta' }).click();
          await page.waitForTimeout(400);
        }],
        ['shopping-from-diet', async () => {
          await page.getByRole('button', { name: 'Lista de compras' }).click();
          await page.waitForTimeout(400);
        }],
        ['evolution', async () => {
          await page.getByRole('tab', { name: 'Evolução' }).click();
          await page.waitForTimeout(400);
        }],
        ['me', async () => {
          await page.getByRole('tab', { name: 'Perfil' }).click();
          await page.waitForTimeout(400);
        }],
      ];
      for (const [name, prep] of shots) {
        await prep();
        const file = path.join(outDir, `${name}-${vp.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        console.log('OK', path.relative(root, file));
      }
      await context.close();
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
