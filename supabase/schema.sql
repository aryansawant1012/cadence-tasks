-- Cadence Tasks schema for Supabase (Postgres)
-- Run this in your own Supabase project's SQL Editor.

create table if not exists public.cadence_tasks (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 200),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  category text not null default 'none' check (category in ('none', 'work', 'personal', 'study', 'errands')),
  due_date text not null default '' check (due_date = '' or due_date ~ '^\d{4}-\d{2}-\d{2}$'),
  note text not null default '' check (char_length(note) <= 2000),
  subtasks jsonb not null default '[]'::jsonb,
  completed boolean not null default false,
  position integer not null default 0,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at timestamptz not null default now()
);

create index if not exists cadence_tasks_user_pos_idx
  on public.cadence_tasks (user_id, position);

alter table public.cadence_tasks enable row level security;

drop policy if exists "cadence_tasks_select_own" on public.cadence_tasks;
create policy "cadence_tasks_select_own"
  on public.cadence_tasks for select
  using (auth.uid() = user_id);

drop policy if exists "cadence_tasks_insert_own" on public.cadence_tasks;
create policy "cadence_tasks_insert_own"
  on public.cadence_tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "cadence_tasks_update_own" on public.cadence_tasks;
create policy "cadence_tasks_update_own"
  on public.cadence_tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "cadence_tasks_delete_own" on public.cadence_tasks;
create policy "cadence_tasks_delete_own"
  on public.cadence_tasks for delete
  using (auth.uid() = user_id);

create or replace function public.set_cadence_tasks_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists cadence_tasks_updated_at on public.cadence_tasks;
create trigger cadence_tasks_updated_at
  before update on public.cadence_tasks
  for each row execute function public.set_cadence_tasks_updated_at();
