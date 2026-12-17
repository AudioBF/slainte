/**
 * Capture local Supabase status into .local files without restarting.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalSupabaseUrl } from './assert-local-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const workdir = path.join(root, '.local', 'supabase-r22');
const statusPath = path.join(workdir, 'r22-status.json');
const secretsPath = path.join(workdir, 'r22-secrets.env');

const result = spawnSync(
  'npx',
  ['supabase', 'status', '-o', 'env', '--workdir', workdir],
  { cwd: root, encoding: 'utf8', shell: true, windowsHide: true },
);
if (result.status !== 0) {
  console.error(result.stderr || result.stdout);
  process.exit(1);
}

/** @type {Record<string, string>} */
const envMap = {};
for (const line of (result.stdout || '').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#') || !t.includes('=')) continue;
  const i = t.indexOf('=');
  const k = t.slice(0, i).trim();
  let v = t.slice(i + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  envMap[k] = v;
}

const apiUrl = envMap.API_URL || 'http://127.0.0.1:54321';
assertLocalSupabaseUrl(apiUrl, 'API_URL');
const anonKey = envMap.ANON_KEY;
const serviceKey = envMap.SERVICE_ROLE_KEY;
if (!anonKey || !serviceKey) {
  console.error('Missing ANON_KEY or SERVICE_ROLE_KEY');
  process.exit(1);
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
    '# Generated — LOCAL ONLY. Do not commit.',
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
console.log('Wrote', statusPath);
console.log('API URL:', apiUrl);
