-- Sprint 3 — Evolução corporal (aditivo)
-- Não altera user_sync, day-targets, Edge ou secrets.
-- Reexecutável: IF NOT EXISTS / policies drop+create.

alter table public.profiles
  add column if not exists height_cm numeric(5, 2),
  add column if not exists target_weight_kg numeric(6, 2),
  add column if not exists target_direction text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_target_direction_check'
  ) then
    alter table public.profiles
      add constraint profiles_target_direction_check
      check (
        target_direction is null
        or target_direction in ('lose', 'gain', 'maintain', 'recompose')
      );
  end if;
end
$$;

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

create policy "body_entries_select_own"
  on public.body_progress_entries
  for select
  using (auth.uid() = user_id);

create policy "body_entries_insert_own"
  on public.body_progress_entries
  for insert
  with check (auth.uid() = user_id);

create policy "body_entries_update_own"
  on public.body_progress_entries
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "body_entries_delete_own"
  on public.body_progress_entries
  for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.body_progress_entries to authenticated;
