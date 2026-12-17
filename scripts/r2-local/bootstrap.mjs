/**
 * R2.2 — bootstrap isolated local Supabase (Docker + CLI).
 * Does NOT touch production. Does NOT link remote projects.
 *
 * Layout (isolated workdir under .local/):
 *   .local/supabase-r22/supabase/config.toml
 *   .local/supabase-r22/supabase/migrations/*.sql
 *
 * Usage: node scripts/r2-local/bootstrap.mjs
 */
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalSupabaseUrl } from './assert-local-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const workdir = path.join(root, '.local', 'supabase-r22');
const supabaseDir = path.join(workdir, 'supabase');
const migrationsDir = path.join(supabaseDir, 'migrations');
const statusPath = path.join(workdir, 'r22-status.json');
const secretsPath = path.join(workdir, 'r22-secrets.env');
const DB_CONTAINER = 'supabase_db_supabase-r22';

function run(cmd, args, opts = {}) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const result = spawnSync(cmd, args, {
    cwd: opts.cwd ?? root,
    env: { ...process.env, ...(opts.env ?? {}) },
    stdio: opts.stdio ?? 'inherit',
    encoding: opts.encoding,
    shell: true,
    windowsHide: true,
  });
  if ((result.status ?? 1) !== 0) {
    throw new Error(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
  return result;
}

function runCapture(cmd, args) {
  const result = spawnSync(cmd, args, {
    cwd: root,
    encoding: 'utf8',
    shell: true,
    windowsHide: true,
  });
  if ((result.status ?? 1) !== 0) {
    throw new Error(
      `Command failed (${result.status}): ${cmd} ${args.join(' ')}\n${result.stderr || result.stdout}`,
    );
  }
  return result.stdout ?? '';
}

function ensureWorkdir() {
  mkdirSync(migrationsDir, { recursive: true });
  const cfg = path.join(root, 'scripts', 'r2-local', 'workdir-config.toml');
  copyFileSync(cfg, path.join(supabaseDir, 'config.toml'));
  // Keep a copy at workdir root for older CLI layouts.
  copyFileSync(cfg, path.join(workdir, 'config.toml'));

  const baseSrc = path.join(root, 'scripts', 'r2-local', 'migrations', '20240101000000_base_schema.sql');
  const bodySrc = path.join(root, 'scripts', 'r2-local', 'migrations', '20260902_body_progress.sql');
  // Prefer committed copies under scripts/r2-local/migrations; fall back to .local copies.
  const base =
    existsSync(baseSrc)
      ? baseSrc
      : path.join(workdir, 'migrations', '20240101000000_base_schema.sql');
  const body =
    existsSync(bodySrc)
      ? bodySrc
      : path.join(workdir, 'migrations', '20260902_body_progress.sql');
  if (!existsSync(base) || !existsSync(body)) {
    throw new Error('Missing local migration SQL files');
  }
  copyFileSync(base, path.join(migrationsDir, '20240101000000_base_schema.sql'));
  copyFileSync(body, path.join(migrationsDir, '20260902_body_progress.sql'));
}

function parseEnvStatus(stdout) {
  /** @type {Record<string, string>} */
  const envMap = {};
  for (const line of stdout.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#') || !t.includes('=')) continue;
    const i = t.indexOf('=');
    const k = t.slice(0, i).trim();
    let v = t.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    envMap[k] = v;
  }
  return envMap;
}

function isStackHealthy() {
  const ps = spawnSync('docker', ['ps', '--format', '{{.Names}}\t{{.Ports}}'], {
    encoding: 'utf8',
    shell: true,
    windowsHide: true,
  });
  const out = ps.stdout || '';
  // Require host-published API/DB ports — containers without binds are not usable.
  const hasDb = out.includes(DB_CONTAINER) && /0\.0\.0\.0:\d+->5432/.test(out);
  const hasKong =
    out.includes('supabase_kong_supabase-r22') && /0\.0\.0\.0:\d+->8000/.test(out);
  return hasDb && hasKong;
}

function applySchemaIfNeeded() {
  const check = spawnSync(
    'docker',
    [
      'exec',
      DB_CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-tAc',
      "select count(*) from information_schema.tables where table_schema='public' and table_name in ('profiles','user_sync','body_progress_entries')",
    ],
    { encoding: 'utf8', shell: true, windowsHide: true },
  );
  const count = Number((check.stdout || '').trim());
  if (count >= 3) {
    console.log('Schema already present (profiles, user_sync, body_progress_entries).');
    return;
  }
  console.log('Applying local base schema via psql…');
  for (const file of [
    path.join(migrationsDir, '20240101000000_base_schema.sql'),
    path.join(migrationsDir, '20260902_body_progress.sql'),
  ]) {
    const sql = readFileSync(file, 'utf8');
    const applied = spawnSync(
      'docker',
      ['exec', '-i', DB_CONTAINER, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'],
      { input: sql, encoding: 'utf8', shell: true, windowsHide: true },
    );
    if ((applied.status ?? 1) !== 0) {
      throw new Error(`Schema apply failed for ${file}: ${applied.stderr || applied.stdout}`);
    }
  }
  console.log('Schema applied.');
}

function writeStatus(envMap) {
  const apiUrl = envMap.API_URL || 'http://127.0.0.1:54321';
  assertLocalSupabaseUrl(apiUrl, 'local API_URL');
  const anonKey = envMap.ANON_KEY;
  const serviceKey = envMap.SERVICE_ROLE_KEY;
  if (!anonKey || !serviceKey) {
    throw new Error('Could not resolve local anon/service_role keys from supabase status');
  }
  const payload = {
    apiUrl,
    anonKey,
    serviceRoleKey: serviceKey,
    dbUrl: envMap.DB_URL || '',
    workdir,
    startedAt: new Date().toISOString(),
  };
  writeFileSync(statusPath, JSON.stringify(payload, null, 2), 'utf8');
  writeFileSync(
    secretsPath,
    [
      '# Generated by scripts/r2-local/bootstrap.mjs — LOCAL ONLY. Do not commit.',
      `EXPO_PUBLIC_SUPABASE_URL=${apiUrl}`,
      `EXPO_PUBLIC_SUPABASE_ANON_KEY=${anonKey}`,
      `SUPABASE_SERVICE_ROLE_KEY=${serviceKey}`,
      'EXPO_PUBLIC_AI_MOCK=true',
      'EXPO_PUBLIC_GEMINI_API_KEY=',
      'EXPO_PUBLIC_USE_EDGE_MEAL_PLAN=false',
      'EXPO_PUBLIC_USE_BODY_PROGRESS=true',
      'EXPO_NO_DOTENV=1',
      '',
    ].join('\n'),
    'utf8',
  );
  console.log('\nLocal Supabase ready.');
  console.log('API URL:', apiUrl);
  console.log('Status file:', statusPath);
}

async function main() {
  console.log('=== R2.2 local Supabase bootstrap ===');
  console.log('Workdir:', workdir);
  run('docker', ['info'], { stdio: 'ignore' });
  ensureWorkdir();

  if (!isStackHealthy()) {
    console.log('Starting isolated Supabase stack…');
    run('npx', [
      'supabase',
      'start',
      '--workdir',
      workdir,
      '--exclude',
      'imgproxy,vector,logflare',
    ]);
  } else {
    console.log('Stack already healthy — skipping restart.');
  }

  applySchemaIfNeeded();
  const statusOut = runCapture('npx', ['supabase', 'status', '-o', 'env', '--workdir', workdir]);
  writeStatus(parseEnvStatus(statusOut));
  console.log('Next: node scripts/r2-local/seed-accounts.mjs');
}

main().catch((err) => {
  console.error('BOOTSTRAP FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
