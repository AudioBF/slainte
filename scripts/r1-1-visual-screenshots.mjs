/**
 * Local visual capture for R1.1 design-system validation.
 * Serves ./dist, seeds synthetic guest state, captures key screens.
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const outDir = path.join(root, 'docs', 'private', 'r1-1-screenshots');

const STORAGE_KEY = '@slainte/app-state/v2/guest';
const now = new Date().toISOString();
const today = now.slice(0, 10);

const seed = {
  state: {
    profile: {
      id: 'r1-1-visual',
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
            id: 'comp-1',
            name: 'Ovos',
            grams: 120,
            calories: 180,
            protein: 16,
            carbs: 1,
            fat: 12,
          },
          {
            id: 'comp-2',
            name: 'Pão integral',
            grams: 60,
            calories: 150,
            protein: 6,
            carbs: 28,
            fat: 2,
          },
        ],
      },
    ],
    plannedMeals: [],
    recipes: [],
    shopping: [
      { id: 'shop-1', name: 'Ovos', quantity: '12', checked: false, fromPlan: false },
      { id: 'shop-2', name: 'Aveia', quantity: '1 kg', checked: true, fromPlan: false },
    ],
    mealPlanSummary: null,
    mealPlanGenerationMeta: null,
    selectedHistoryDate: today,
    accountOwnerKind: 'guest',
    accountOwnerUserId: null,
    bodyProgressOwnerUserId: null,
    bodyProgressEntries: [],
    bodyProfile: {
      heightCm: null,
      targetWeightKg: null,
      targetDirection: 'maintain',
    },
    bodyProgressSyncStatus: 'idle',
    bodyProgressLastSyncedAt: null,
  },
  version: 2,
};

const viewports = [
  { name: '360', width: 360, height: 800 },
  { name: '390', width: 390, height: 844 },
  { name: '430', width: 430, height: 932 },
  { name: 'desktop', width: 1280, height: 800 },
];

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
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
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ port, server });
    });
    server.on('error', reject);
  });
}

async function main() {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    throw new Error('dist/ missing — run npm run build:web first');
  }
  fs.mkdirSync(outDir, { recursive: true });
  const { port, server } = await startStaticServer();
  const base = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch();
  const captures = [];

  try {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      page.on('pageerror', (err) => console.error('PAGEERROR', err.message));
      await page.addInitScript(
        ({ key, value }) => {
          window.localStorage.setItem(key, value);
        },
        { key: STORAGE_KEY, value: JSON.stringify(seed) },
      );
      await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
      await page.getByRole('tab', { name: 'Hoje' }).waitFor({ timeout: 20_000 });

      const shots = [
        ['home', async () => {}],
        [
          'diet',
          async () => {
            await page.getByRole('tab', { name: 'Dieta' }).click();
            await page.waitForTimeout(400);
          },
        ],
        [
          'meal',
          async () => {
            await page.getByRole('tab', { name: 'Refeição' }).click();
            await page.waitForTimeout(400);
          },
        ],
        [
          'shopping',
          async () => {
            await page.getByRole('tab', { name: 'Compras' }).click();
            await page.waitForTimeout(400);
          },
        ],
        [
          'profile',
          async () => {
            await page.getByRole('tab', { name: 'Hoje' }).click();
            await page.getByRole('button', { name: 'Abrir perfil' }).click();
            await page.getByRole('heading', { name: /Perfil/i }).waitFor();
            await page.waitForTimeout(400);
          },
        ],
      ];

      for (const [screen, prep] of shots) {
        await prep();
        const file = path.join(outDir, `${screen}-${vp.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        captures.push(path.relative(root, file));
        console.log('OK', captures[captures.length - 1]);
      }
      await context.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`\nCaptured ${captures.length} screenshots → ${path.relative(root, outDir)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
