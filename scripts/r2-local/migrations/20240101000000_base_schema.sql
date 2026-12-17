-- R2.2 local-only base schema (derived from supabase/schema.sql).
-- Lives under .local/ — never pushed as a remote migration.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_uri text,
  goal text not null default 'maintain' check (goal in ('lose', 'maintain', 'gain')),
  restrictions text not null default '',
  daily_goals jsonb not null default '{"calories":2100,"protein":140,"carbs":220,"fat":65}'::jsonb,
  onboarding_complete boolean not null default false,
  height_cm numeric(5, 2),
  target_weight_kg numeric(6, 2),
  target_direction text check (target_direction is null or target_direction in ('lose', 'gain', 'maintain', 'recompose')),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  logged_meals jsonb not null default '[]'::jsonb,
  planned_meals jsonb not null default '[]'::jsonb,
  recipes jsonb not null default '[]'::jsonb,
  shopping jsonb not null default '[]'::jsonb,
  meal_plan_summary text,
  selected_history_date text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_sync enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "user_sync_select_own" on public.user_sync;
drop policy if exists "user_sync_insert_own" on public.user_sync;
drop policy if exists "user_sync_update_own" on public.user_sync;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

create policy "user_sync_select_own" on public.user_sync
  for select using (auth.uid() = user_id);

create policy "user_sync_insert_own" on public.user_sync
  for insert with check (auth.uid() = user_id);

create policy "user_sync_update_own" on public.user_sync
  for update using (auth.uid() = user_id);

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_sync to authenticated;
grant all on public.profiles to service_role;
grant all on public.user_sync to service_role;

create table if not exists public.body_progress_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  date_iso date not null,
  weight_kg numeric(6, 2) not null,
  waist_cm numeric(5, 1),
  chest_cm numeric(5, 1),
  hips_cm numeric(5, 1),
  arm_cm numeric(5, 1),
  thigh_cm numeric(5, 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, date_iso)
);

create index if not exists body_progress_entries_user_date_idx
  on public.body_progress_entries (user_id, date_iso desc);

create index if not exists body_progress_entries_user_updated_idx
  on public.body_progress_entries (user_id, updated_at desc);

alter table public.body_progress_entries enable row level security;

drop policy if exists "body_entries_select_own" on public.body_progress_entries;
drop policy if exists "body_entries_insert_own" on public.body_progress_entries;
drop policy if exists "body_entries_update_own" on public.body_progress_entries;
drop policy if exists "body_entries_delete_own" on public.body_progress_entries;

create policy "body_entries_select_own" on public.body_progress_entries
  for select using (auth.uid() = user_id);

create policy "body_entries_insert_own" on public.body_progress_entries
  for insert with check (auth.uid() = user_id);

create policy "body_entries_update_own" on public.body_progress_entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "body_entries_delete_own" on public.body_progress_entries
  for delete using (auth.uid() = user_id);

grant select, insert, update, delete on public.body_progress_entries to authenticated;
grant all on public.body_progress_entries to service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  insert into public.user_sync (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
