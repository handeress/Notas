-- Migración aplicada en Supabase: búsqueda de notas y versionado.
-- No contiene datos personales ni credenciales.
-- Ejecutar una sola vez sobre el esquema de Notas existente.

alter table public.notes
  add column if not exists search_document tsvector generated always as (
    setweight(to_tsvector('spanish'::regconfig, coalesce(title,'')), 'A') ||
    setweight(to_tsvector('spanish'::regconfig, coalesce(folder,'')), 'B') ||
    setweight(to_tsvector('spanish'::regconfig, coalesce(body,'')), 'C')
  ) stored;

create index if not exists notes_search_document_gin
  on public.notes using gin (search_document);

create or replace function public.search_my_notes(p_query text, p_limit integer default 30)
returns table (
  note_id uuid, title text, folder text, excerpt text, updated_at timestamptz, rank real
)
language sql stable security invoker set search_path = ''
as $function$
  select n.id, n.title, n.folder,
         left(regexp_replace(n.body, E'\\s+', ' ', 'g'), 350),
         n.updated_at,
         ts_rank_cd(n.search_document, websearch_to_tsquery('spanish'::regconfig, p_query))
  from public.notes n
  where n.owner_id = (select auth.uid())
    and not n.deleted
    and length(btrim(coalesce(p_query, ''))) between 2 and 300
    and (
      n.search_document @@ websearch_to_tsquery('spanish'::regconfig, p_query)
      or array_to_string(n.tags, ' ') ilike '%' || p_query || '%'
    )
  order by rank desc, n.updated_at desc
  limit least(greatest(coalesce(p_limit,30),1),100);
$function$;

revoke execute on function public.search_my_notes(text, integer) from public, anon;
grant execute on function public.search_my_notes(text, integer) to authenticated;

create table if not exists public.note_revisions (
  id bigint generated always as identity primary key,
  note_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  snapshot jsonb not null,
  operation text not null check (operation in ('update', 'delete')),
  recorded_at timestamptz not null default now()
);
create index if not exists note_revisions_owner_note_idx
  on public.note_revisions(owner_id,note_id,recorded_at desc);
alter table public.note_revisions enable row level security;
revoke all on public.note_revisions from anon;
grant select, insert on public.note_revisions to authenticated;
create policy "revisions_read_own" on public.note_revisions
  for select to authenticated using ((select auth.uid()) = owner_id);
create policy "revisions_insert_own" on public.note_revisions
  for insert to authenticated with check ((select auth.uid()) = owner_id);

create or replace function public.capture_note_revision()
returns trigger language plpgsql security invoker set search_path = ''
as $function$
begin
  if tg_op = 'UPDATE' then
    if row(old.title,old.body,old.folder,old.tags,old.pinned,old.deleted)
       is not distinct from
       row(new.title,new.body,new.folder,new.tags,new.pinned,new.deleted)
    then return new; end if;
  end if;
  insert into public.note_revisions(note_id,owner_id,snapshot,operation)
  values (
    old.id,old.owner_id,
    jsonb_build_object('title',old.title,'body',old.body,'folder',old.folder,
       'tags',old.tags,'pinned',old.pinned,'deleted',old.deleted,
       'created_at',old.created_at,'updated_at',old.updated_at),
    lower(tg_op)
  );
  if tg_op = 'DELETE' then return old; else return new; end if;
end;
$function$;
revoke execute on function public.capture_note_revision() from public, anon;

drop trigger if exists notes_capture_revision on public.notes;
create trigger notes_capture_revision
  after update or delete on public.notes
  for each row execute function public.capture_note_revision();
