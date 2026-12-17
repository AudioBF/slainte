/**
 * Local RLS A/B verification for profiles, user_sync, body_progress_entries.
 * Fail-closed: refuses non-local hosts.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalSupabaseUrl } from './assert-local-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const accountsPath = path.join(root, '.local', 'supabase-r22', 'r22-accounts.json');

function loadAccounts() {
  const raw = JSON.parse(readFileSync(accountsPath, 'utf8'));
  assertLocalSupabaseUrl(raw.apiUrl, 'accounts.apiUrl');
  return raw;
}

async function signIn(url, anon, email, password) {
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(`signIn failed: ${error?.message ?? 'no user'}`);
  return { client, userId: data.user.id };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function main() {
  const accounts = loadAccounts();
  const a = await signIn(accounts.apiUrl, accounts.anonKey, accounts.A.email, accounts.A.password);
  const b = await signIn(accounts.apiUrl, accounts.anonKey, accounts.B.email, accounts.B.password);
  assert(a.userId === accounts.A.userId, 'A id mismatch');
  assert(b.userId === accounts.B.userId, 'B id mismatch');

  // --- profiles ---
  const profilesA = await a.client.from('profiles').select('id, display_name');
  assert(!profilesA.error, profilesA.error?.message ?? 'profiles A');
  assert(
    (profilesA.data ?? []).every((r) => r.id === a.userId),
    'A saw foreign profiles',
  );
  assert(
    (profilesA.data ?? []).some((r) => r.display_name?.includes('Account A')),
    'A missing own profile',
  );

  const stealProfile = await a.client
    .from('profiles')
    .select('*')
    .eq('id', b.userId);
  assert(!stealProfile.error, stealProfile.error?.message ?? 'steal profile');
  assert((stealProfile.data ?? []).length === 0, 'A SELECT B profile returned rows');

  const hackProfile = await a.client
    .from('profiles')
    .update({ display_name: 'HACKED-BY-A' })
    .eq('id', b.userId)
    .select();
  assert((hackProfile.data ?? []).length === 0, 'A updated B profile');

  const bProfile = await b.client.from('profiles').select('display_name').eq('id', b.userId).single();
  assert(bProfile.data?.display_name !== 'HACKED-BY-A', 'B profile was mutated by A');

  // --- user_sync ---
  const syncA = await a.client.from('user_sync').select('user_id, logged_meals, recipes, shopping');
  assert(!syncA.error, syncA.error?.message ?? 'sync A');
  assert((syncA.data ?? []).every((r) => r.user_id === a.userId), 'A saw foreign user_sync');
  const mealsA = JSON.stringify(syncA.data?.[0]?.logged_meals ?? []);
  assert(mealsA.includes('SYNTH-A-MEAL-MARKER'), 'A missing meal marker');
  assert(!mealsA.includes('SYNTH-B-MEAL-MARKER'), 'A has B meal marker');

  const stealSync = await a.client.from('user_sync').select('*').eq('user_id', b.userId);
  assert((stealSync.data ?? []).length === 0, 'A SELECT B user_sync');

  const hackSync = await a.client
    .from('user_sync')
    .update({ meal_plan_summary: 'HACKED-BY-A' })
    .eq('user_id', b.userId)
    .select();
  assert((hackSync.data ?? []).length === 0, 'A updated B user_sync');

  const insertAsB = await a.client.from('user_sync').upsert({
    user_id: b.userId,
    logged_meals: [{ name: 'INTRUSION' }],
    updated_at: new Date().toISOString(),
  });
  assert(!!insertAsB.error, 'A upserted user_sync as B without RLS error');

  // --- body_progress_entries ---
  const bodyA = await a.client.from('body_progress_entries').select('user_id, notes');
  assert(!bodyA.error, bodyA.error?.message ?? 'body A');
  assert((bodyA.data ?? []).every((r) => r.user_id === a.userId), 'A saw foreign body rows');
  assert(
    (bodyA.data ?? []).some((r) => r.notes === 'SYNTH-A-BODY-MARKER'),
    'A missing body marker',
  );

  const bodyBId = (
    await b.client.from('body_progress_entries').select('id').limit(1).single()
  ).data?.id;
  assert(!!bodyBId, 'B body row missing');

  const stealBody = await a.client.from('body_progress_entries').select('*').eq('user_id', b.userId);
  assert((stealBody.data ?? []).length === 0, 'A SELECT B body');

  const hackBody = await a.client
    .from('body_progress_entries')
    .update({ notes: 'HACKED-BY-A' })
    .eq('id', bodyBId)
    .select();
  assert((hackBody.data ?? []).length === 0, 'A updated B body');

  const delBody = await a.client.from('body_progress_entries').delete().eq('id', bodyBId).select();
  assert((delBody.data ?? []).length === 0, 'A deleted B body');

  const insertBodyAsB = await a.client.from('body_progress_entries').insert({
    user_id: b.userId,
    date_iso: '2099-01-01',
    weight_kg: 99,
    notes: 'INTRUSION',
  });
  assert(!!insertBodyAsB.error, 'A inserted body as B');

  // Symmetric quick check for B
  const stealFromB = await b.client.from('profiles').select('*').eq('id', a.userId);
  assert((stealFromB.data ?? []).length === 0, 'B SELECT A profile');

  console.log('RLS A/B LOCAL PASS — profiles, user_sync, body_progress_entries isolated.');
  console.log('NOTE: This is local RLS only — not production RLS verification.');
}

main().catch((err) => {
  console.error('RLS LOCAL FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
