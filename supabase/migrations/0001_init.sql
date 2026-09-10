-- Deep Field — cloud storage.
--
-- One table, not eleven. The plan called for a relational schema with a table
-- per entity and typed columns, and that would be the right shape if anything
-- ever queried this data server-side. Nothing does: the app is a static export
-- with no server, every read is "give me the whole collection", and all the
-- filtering happens in the browser. A relational schema would buy nothing here
-- except eleven hand-written mappers that no test can reach until a project
-- exists to run them against.
--
-- So: one row per record, the record itself as JSONB, and a composite key of
-- (user_id, store, id) that maps exactly onto the DataAdapter interface. If you
-- later want typed columns and dashboard-editable rows, that is a migration
-- away rather than a rewrite, because the app never sees the storage shape.
--
-- The `files` store is deliberately absent. StoredFile carries a real Blob;
-- binaries belong in Supabase Storage, not a JSONB column, so uploaded course
-- materials stay in IndexedDB on the device that holds them.

-- `default auth.uid()` is what lets the client insert without ever naming a
-- user. Combined with the `with check` policy below, a row simply cannot be
-- written against the wrong account, whatever the client sends.
create table if not exists public.records (
  user_id    uuid        not null default auth.uid()
                         references auth.users (id) on delete cascade,
  store      text        not null,
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, store, id)
);

-- Every read the app makes is "all rows in one collection, for me".
create index if not exists records_user_store_idx
  on public.records (user_id, store);

alter table public.records enable row level security;

-- The anon key is public by design; this policy is what actually protects the
-- data. `with check` matters as much as `using` — without it a signed-in user
-- could insert rows carrying somebody else's user_id.
drop policy if exists "records are private to their owner" on public.records;
create policy "records are private to their owner"
  on public.records
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Keep updated_at honest without the client having to remember.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists records_touch_updated_at on public.records;
create trigger records_touch_updated_at
  before update on public.records
  for each row execute function public.touch_updated_at();
