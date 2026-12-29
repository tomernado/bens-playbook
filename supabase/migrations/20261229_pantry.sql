-- Storage for the pantry site (/pantry/). Adds one table, changes nothing that exists.
-- Same rule as every other table: only app_members, nothing for anonymous visitors.
-- The content (products, recipe amounts, stock) is loaded separately and is never in this repo.
begin;

create table if not exists public.pantry_docs (
  path       text primary key check (path ~ '^(stock|lists)/[A-Za-z0-9_-]+$'),
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.pantry_docs enable row level security;
revoke all on public.pantry_docs from public, anon, authenticated;
-- no delete: the site marks documents as deleted (del: true) so every removal can be undone
grant select, insert, update on public.pantry_docs to authenticated;
grant all on public.pantry_docs to service_role;

drop policy if exists members_only on public.pantry_docs;
create policy members_only on public.pantry_docs for all to authenticated
  using ((select public.is_member())) with check ((select public.is_member()));

commit;
