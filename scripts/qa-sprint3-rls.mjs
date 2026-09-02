/**
 * RLS remoto Sprint 3 — duas contas QA.
 * Não imprime passwords. Não usa contas reais.
 *
 * Env:
 *   EXPO_PUBLIC_SUPABASE_URL
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY
 *   QA_BODY_A_EMAIL QA_BODY_A_PASSWORD
 *   QA_BODY_B_EMAIL QA_BODY_B_PASSWORD
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';

function loadEnv() {
  try {
    for (const line of readFileSync('.env', 'utf8').split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const i = t.indexOf('=');
      if (i < 0) continue;
      const k = t.slice(0, i);
      if (!process.env[k]) process.env[k] = t.slice(i + 1);
    }
  } catch {
    // .env optional
  }
}

loadEnv();

function req(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing ${name}`);
  return v;
}

async function signIn(url, anon, email, password) {
  const client = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(`signIn failed for QA account (${error?.message ?? 'no user'})`);
  return { client, userId: data.user.id };
}

async function cleanup(client, userId) {
  await client.from('body_progress_entries').delete().eq('user_id', userId);
}

async function main() {
  const url = req('EXPO_PUBLIC_SUPABASE_URL');
  const anon = req('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  const a = await signIn(url, anon, req('QA_BODY_A_EMAIL'), req('QA_BODY_A_PASSWORD'));
  const b = await signIn(url, anon, req('QA_BODY_B_EMAIL'), req('QA_BODY_B_PASSWORD'));
  if (a.userId === b.userId) throw new Error('QA A and B must be different users');

  await cleanup(a.client, a.userId);
  await cleanup(b.client, b.userId);

  const dateA = '2026-09-01';
  const dateB = '2026-09-02';

  const insertA = await a.client.from('body_progress_entries').insert({
    user_id: a.userId,
    date_iso: dateA,
    weight_kg: 80.1,
    notes: 'qa-a',
  }).select('id').single();
  if (insertA.error) throw new Error(`A insert failed: ${insertA.error.message}`);

  const insertB = await b.client.from('body_progress_entries').insert({
    user_id: b.userId,
    date_iso: dateB,
    weight_kg: 70.2,
    notes: 'qa-b',
  }).select('id').single();
  if (insertB.error) throw new Error(`B insert failed: ${insertB.error.message}`);

  const readA = await a.client.from('body_progress_entries').select('user_id, notes');
  if (readA.error) throw new Error(readA.error.message);
  if (readA.data.some((row) => row.user_id !== a.userId || row.notes === 'qa-b')) {
    throw new Error('A can see B rows');
  }

  const readB = await b.client.from('body_progress_entries').select('user_id, notes');
  if (readB.error) throw new Error(readB.error.message);
  if (readB.data.some((row) => row.user_id !== b.userId || row.notes === 'qa-a')) {
    throw new Error('B can see A rows');
  }

  const stealSelect = await a.client.from('body_progress_entries').select('*').eq('user_id', b.userId);
  if (stealSelect.error) throw new Error(stealSelect.error.message);
  if ((stealSelect.data ?? []).length !== 0) throw new Error('A SELECT B returned rows');

  const stealUpdate = await a.client
    .from('body_progress_entries')
    .update({ notes: 'hacked' })
    .eq('id', insertB.data.id);
  if (stealUpdate.error && !/row-level security|0 rows/i.test(stealUpdate.error.message)) {
    // RLS may return success with 0 rows
  }
  const bAfter = await b.client.from('body_progress_entries').select('notes').eq('id', insertB.data.id).single();
  if (bAfter.data?.notes === 'hacked') throw new Error('A updated B');

  const stealDelete = await a.client.from('body_progress_entries').delete().eq('id', insertB.data.id);
  const bStill = await b.client.from('body_progress_entries').select('id').eq('id', insertB.data.id).maybeSingle();
  if (!bStill.data) throw new Error('A deleted B');

  const stealInsert = await a.client.from('body_progress_entries').insert({
    user_id: b.userId,
    date_iso: '2026-09-03',
    weight_kg: 99,
  });
  if (!stealInsert.error) throw new Error('A inserted row as B');

  const editA = await a.client
    .from('body_progress_entries')
    .update({ weight_kg: 80.4 })
    .eq('id', insertA.data.id)
    .select('weight_kg')
    .single();
  if (editA.error) throw new Error(`A edit failed: ${editA.error.message}`);

  await cleanup(a.client, a.userId);
  await cleanup(b.client, b.userId);

  console.log('RLS A/B PASS — isolamento verificado; dados QA apagados.');
}

main().catch((err) => {
  console.error('RLS A/B FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
