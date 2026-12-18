/**
 * R2.2 — export web build against local Supabase + Playwright real-auth / multitab.
 * Fail-closed host allowlist. Never loads developer .env (EXPO_NO_DOTENV=1).
 */
import { spawn, spawnSync } from 'node:child_process';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalSupabaseUrl } from './r2-local/assert-local-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, 'artifacts', 'qa-r2-real-auth');
const statusPath = path.join(root, '.local', 'supabase-r22', 'r22-status.json');
const accountsPath = path.join(root, '.local', 'supabase-r22', 'r22-accounts.json');
const outDir = 'dist-qa-r2-real-auth';
const PORT = 4196;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.map': 'application/json',
};

function run(cmd, args, env = {}) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'inherit',
    shell: true,
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
}

function loadLocalEnv() {
  if (!existsSync(statusPath) || !existsSync(accountsPath)) {
    throw new Error('Missing local status/accounts — run bootstrap + seed first');
  }
  const status = JSON.parse(readFileSync(statusPath, 'utf8'));
  assertLocalSupabaseUrl(status.apiUrl, 'r22-status.apiUrl');
  if (!status.anonKey) throw new Error('missing anon key');
  return {
    EXPO_NO_DOTENV: '1',
    EXPO_PUBLIC_SUPABASE_URL: status.apiUrl,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: status.anonKey,
    EXPO_PUBLIC_USE_EDGE_MEAL_PLAN: 'false',
    EXPO_PUBLIC_AI_MOCK: 'true',
    EXPO_PUBLIC_GEMINI_API_KEY: '',
    EXPO_PUBLIC_USE_MACRO_CONSISTENCY: '',
    EXPO_PUBLIC_USE_DAY_TARGETS: '',
    EXPO_PUBLIC_USE_MULTI_TARGET_MEAL_PLAN: '',
    EXPO_PUBLIC_USE_BODY_PROGRESS: 'true',
    EXPO_PUBLIC_USE_DARK_THEME: '',
    EXPO_PUBLIC_USE_FITNESS_NAV: '',
    EXPO_PUBLIC_USE_MANUAL_MEAL_ENTRY: '',
  };
}

function exportIsolated(env) {
  const absOut = path.join(root, outDir);
  rmSync(absOut, { recursive: true, force: true });
  mkdirSync(artifacts, { recursive: true });
  rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  run('npx', ['expo', 'export', '--platform', 'web', '--clear'], env);
  run('node', ['scripts/patch-html.mjs'], env);
  renameSync(path.join(root, 'dist'), absOut);

  const entry = readdirSync(path.join(absOut, '_expo', 'static', 'js', 'web')).find(
    (f) => f.startsWith('entry-') && f.endsWith('.js'),
  );
  if (!entry) throw new Error(`entry bundle missing in ${outDir}`);
  const bundle = readFileSync(path.join(absOut, '_expo', 'static', 'js', 'web', entry), 'utf8');

  // supabase-js ships a default host allowlist including "*.supabase.co" — ignore that.
  // Refuse only concrete https://*.supabase.co project URLs baked into env.
  if (/https:\/\/[a-z0-9-]+\.supabase\.co/i.test(bundle)) {
    throw new Error(`${outDir} contains hosted https://*.supabase.co project URL — aborting`);
  }
  // @google/generative-ai ships its API host string; refuse only a non-empty key.
  if (!/geminiApiKey:""/.test(bundle) && /geminiApiKey:"[^"]+"/.test(bundle)) {
    throw new Error(`${outDir} embeds a non-empty Gemini API key — aborting`);
  }
  if (/aiMock:!1/.test(bundle) && !/aiMock:!0/.test(bundle)) {
    throw new Error(`${outDir} has AI mock disabled — aborting`);
  }
  const localNeedle = env.EXPO_PUBLIC_SUPABASE_URL.replace(/\/$/, '');
  if (!bundle.includes(localNeedle) && !/127\.0\.0\.1:\d+/.test(bundle)) {
    throw new Error(`${outDir} does not embed local Supabase URL — aborting`);
  }
  if (!/supabaseUrl:"http:\/\/127\.0\.0\.1:\d+"/.test(bundle)) {
    throw new Error(`${outDir} supabaseUrl is not the local allowlisted host — aborting`);
  }
  writeFileSync(
    path.join(artifacts, 'bundle-host-check.json'),
    JSON.stringify(
      {
        localUrl: env.EXPO_PUBLIC_SUPABASE_URL,
        hasLocal: true,
        hasHostedSupabase: false,
        entry,
      },
      null,
      2,
    ),
  );
  console.log(`[export ${outDir}] OK — local Supabase embedded, production hosts absent`);
}

function startStaticServer(dir, serverPort) {
  const abs = path.join(root, dir);
  const server = http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let filePath = path.join(abs, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(abs)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = path.join(abs, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      createReadStream(filePath).pipe(res);
    } catch {
      res.writeHead(500);
      res.end('error');
    }
  });
  server.listen(serverPort, '127.0.0.1');
  return server;
}

function runPlaywright(spec, env) {
  return new Promise((resolve, reject) => {
    const child = spawn('npx', ['playwright', 'test', spec, '--project=desktop'], {
      cwd: root,
      env: {
        ...process.env,
        ...env,
        QA_PORT: String(PORT),
        QA_BASE_URL: `http://127.0.0.1:${PORT}`,
        QA_ARTIFACTS: path.join('artifacts', 'qa-r2-real-auth'),
      },
      stdio: 'inherit',
      shell: true,
      windowsHide: true,
    });
    child.on('exit', (code) => {
      if (code === 0) resolve(undefined);
      else reject(new Error(`Playwright ${spec} failed (${code})`));
    });
  });
}

async function main() {
  console.log('=== R2.2 real-auth E2E (local Supabase only) ===');
  const env = loadLocalEnv();
  assertLocalSupabaseUrl(env.EXPO_PUBLIC_SUPABASE_URL);

  if (process.env.QA_SKIP_EXPORT !== '1') exportIsolated(env);

  // Matrix + RLS before UI (faster fail)
  if (process.env.QA_SKIP_MATRIX !== '1') {
    run('node', ['scripts/r2-local/real-auth-matrix.mjs'], env);
  }
  if (process.env.QA_SKIP_RLS !== '1') {
    run('node', ['scripts/r2-local/rls-ab.mjs'], env);
  }

  const server = startStaticServer(outDir, PORT);
  try {
    await runPlaywright('e2e/r2-real-auth.spec.ts', env);
    await runPlaywright('e2e/r2-multitab-real-auth.spec.ts', env);
  } finally {
    try {
      server.close();
    } catch {}
  }
  console.log('\nR2.2 real-auth E2E complete. Artifacts:', artifacts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
