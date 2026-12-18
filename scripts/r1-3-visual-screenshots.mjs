/**
 * Visual capture for R1.3 Home/Diet/Manual (flags ON export in dist/).
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const outDir = path.join(root, 'docs', 'private', 'r1-3-screenshots');
const STORAGE_KEY = '@slainte/app-state/v2/guest';
const now = new Date().toISOString();
const today = now.slice(0, 10);

const seed = {
  state: {
    profile: {
      id: 'r1-3-visual',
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
          {
            id: 'c1',
            name: 'Ovos',
            weightGrams: 120,
            calories: 180,
            protein: 16,
            carbs: 1,
            fat: 12,
          },
        ],
      },
    ],
    plannedMeals: [
      {
        id: 'plan-lunch',
        dayIndex: ((d) => (d === 0 ? 6 : d - 1))(new Date(`${today}T12:00:00`).getDay()),
        slot: 'lunch',
        time: '13:00',
        name: 'Salmão com batata-doce',
        calories: 520,
        protein: 42,
        carbs: 45,
        fat: 18,
      },
    ],
    recipes: [],
    shopping: [
      { id: 'shop-1', name: 'Ovos', quantity: '12', checked: false, fromPlan: false },
    ],
    mealPlanSummary: 'Plano sintético R1.3',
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
  await page.screenshot({
    path: path.join(outDir, `${name}.png`),
    fullPage: true,
  });
  console.log('saved', name);
}

async function main() {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error('dist/ missing — export with R1.3 flags first');
  }
  fs.mkdirSync(outDir, { recursive: true });
  const { port, server } = await startStaticServer();
  const browser = await chromium.launch();
  try {
    for (const vp of [
      { name: '360', width: 360, height: 740 },
      { name: '390', width: 390, height: 844 },
      { name: '430', width: 430, height: 932 },
      { name: 'desktop', width: 1280, height: 800 },
    ]) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      await page.addInitScript(
        ({ key, value }) => {
          localStorage.setItem(key, JSON.stringify(value));
        },
        { key: STORAGE_KEY, value: seed },
      );
      await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'networkidle' });
      await shot(page, `hoje-${vp.name}`);

      await page.getByRole('tab', { name: 'Dieta' }).click();
      await page.waitForTimeout(300);
      await shot(page, `dieta-diario-${vp.name}`);

      await page.getByRole('radio', { name: 'Plano semanal' }).click();
      await page.waitForTimeout(300);
      await shot(page, `dieta-plano-${vp.name}`);

      await page.goto(`http://127.0.0.1:${port}/meal-manual`, { waitUntil: 'networkidle' });
      await shot(page, `manual-${vp.name}`);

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
