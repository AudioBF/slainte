/**
 * Create synthetic Account A / B and seed distinct private data.
 * Uses local service_role only — never prints secrets.
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalSupabaseUrl } from './assert-local-host.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const statusPath = path.join(root, '.local', 'supabase-r22', 'r22-status.json');
const accountsPath = path.join(root, '.local', 'supabase-r22', 'r22-accounts.json');

const MARKERS = {
  A: {
    email: 'r22.account.a@slainte.local',
    password: 'R22-Synthetic-A!pass',
    displayName: 'R22 Account A',
    mealName: 'SYNTH-A-MEAL-MARKER',
    recipeName: 'SYNTH-A-RECIPE-MARKER',
    shopItem: 'SYNTH-A-SHOP-MARKER',
    plannedName: 'SYNTH-A-PLAN-MARKER',
    bodyNote: 'SYNTH-A-BODY-MARKER',
    calories: 2111,
  },
  B: {
    email: 'r22.account.b@slainte.local',
    password: 'R22-Synthetic-B!pass',
    displayName: 'R22 Account B',
    mealName: 'SYNTH-B-MEAL-MARKER',
    recipeName: 'SYNTH-B-RECIPE-MARKER',
    shopItem: 'SYNTH-B-SHOP-MARKER',
    plannedName: 'SYNTH-B-PLAN-MARKER',
    bodyNote: 'SYNTH-B-BODY-MARKER',
    calories: 2222,
  },
};

function loadStatus() {
  const raw = JSON.parse(readFileSync(statusPath, 'utf8'));
  assertLocalSupabaseUrl(raw.apiUrl, 'r22-status.apiUrl');
  if (!raw.anonKey || !raw.serviceRoleKey) throw new Error('status missing keys');
  return raw;
}

async function ensureUser(admin, marker) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (listed.error) throw listed.error;
  const existing = (listed.data?.users ?? []).find(
    (u) => (u.email || '').toLowerCase() === marker.email.toLowerCase(),
  );
  if (existing) {
    await admin.auth.admin.updateUserById(existing.id, {
      password: marker.password,
      email_confirm: true,
    });
    return existing.id;
  }
  const created = await admin.auth.admin.createUser({
    email: marker.email,
    password: marker.password,
    email_confirm: true,
  });
  if (created.error || !created.data.user) {
    throw new Error(`createUser ${marker.email}: ${created.error?.message ?? 'no user'}`);
  }
  return created.data.user.id;
}

function seedPayload(userId, marker) {
  const now = new Date().toISOString();
  const date = now.slice(0, 10);
  return {
    profile: {
      id: userId,
      display_name: marker.displayName,
      goal: 'maintain',
      restrictions: `${marker.displayName}-restrictions`,
      daily_goals: {
        calories: marker.calories,
        protein: 140,
        carbs: 220,
        fat: 65,
      },
      onboarding_complete: true,
      height_cm: marker === MARKERS.A ? 180 : 170,
      target_weight_kg: marker === MARKERS.A ? 80 : 70,
      target_direction: 'maintain',
      updated_at: now,
    },
    sync: {
      user_id: userId,
      logged_meals: [
        {
          id: `meal-${marker.displayName.replace(/\s+/g, '-').toLowerCase()}`,
          date,
          slot: 'lunch',
          name: marker.mealName,
          components: [],
        },
      ],
      planned_meals: [
        {
          id: `plan-${marker.displayName.replace(/\s+/g, '-').toLowerCase()}`,
          date,
          slot: 'dinner',
          name: marker.plannedName,
          components: [],
        },
      ],
      recipes: [
        {
          id: `recipe-${marker.displayName.replace(/\s+/g, '-').toLowerCase()}`,
          name: marker.recipeName,
          ingredients: [],
          steps: [],
        },
      ],
      shopping: [
        {
          id: `shop-${marker.displayName.replace(/\s+/g, '-').toLowerCase()}`,
          name: marker.shopItem,
          checked: false,
        },
      ],
      meal_plan_summary: `${marker.displayName} weekly plan`,
      selected_history_date: date,
      updated_at: now,
    },
    body: {
      user_id: userId,
      date_iso: date,
      weight_kg: marker === MARKERS.A ? 81.5 : 71.5,
      notes: marker.bodyNote,
    },
  };
}

async function main() {
  const status = loadStatus();
  const admin = createClient(status.apiUrl, status.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const idA = await ensureUser(admin, MARKERS.A);
  const idB = await ensureUser(admin, MARKERS.B);
  if (idA === idB) throw new Error('A and B must differ');

  for (const [label, id, marker] of [
    ['A', idA, MARKERS.A],
    ['B', idB, MARKERS.B],
  ]) {
    const seed = seedPayload(id, marker);
    const p = await admin.from('profiles').upsert(seed.profile);
    if (p.error) throw new Error(`profiles ${label}: ${p.error.message}`);
    const s = await admin.from('user_sync').upsert(seed.sync);
    if (s.error) throw new Error(`user_sync ${label}: ${s.error.message}`);
    await admin.from('body_progress_entries').delete().eq('user_id', id);
    const b = await admin.from('body_progress_entries').insert(seed.body);
    if (b.error) throw new Error(`body ${label}: ${b.error.message}`);
    console.log(`Seeded Account ${label} (${id.slice(0, 8)}…)`);
  }

  const accounts = {
    A: { email: MARKERS.A.email, password: MARKERS.A.password, userId: idA, markers: MARKERS.A },
    B: { email: MARKERS.B.email, password: MARKERS.B.password, userId: idB, markers: MARKERS.B },
    apiUrl: status.apiUrl,
    anonKey: status.anonKey,
  };
  writeFileSync(accountsPath, JSON.stringify(accounts, null, 2), 'utf8');
  console.log('Accounts file:', accountsPath);
  console.log('SEED PASS');
}

main().catch((err) => {
  console.error('SEED FAIL:', err instanceof Error ? err.message : err);
  process.exit(1);
});
