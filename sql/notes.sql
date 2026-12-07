-- Tabla independiente en el proyecto Supabase conectado; no modifica registros de Fichas.
create table if not exists public.notes (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  body text not null default '',
  folder text not null default '',
  tags text[] not null default '{}',
  pinned boolean not null default false,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_owner_updated_idx on public.notes (owner_id, updated_at desc);
alter table public.notes enable row level security;
revoke all on public.notes from anon;
grant select, insert, update, delete on public.notes to authenticated;

create policy "notes_select_own" on public.notes for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "notes_insert_own" on public.notes for insert to authenticated
  with check ((select auth.uid()) = owner_id);
create policy "notes_update_own" on public.notes for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "notes_delete_own" on public.notes for delete to authenticated
  using ((select auth.uid()) = owner_id);
