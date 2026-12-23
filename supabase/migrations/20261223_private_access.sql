-- Makes the recipe data private: only the site's login user can read or write it.
-- recipes-mcp (the Claude connector) uses the service role, so RLS does not affect it.
--
-- Before running: Supabase -> Authentication -> Users -> Add user (Auto Confirm) with
-- the email in src/lib/supabase.js. Without that user this script stops and changes nothing.

begin;

-- 1. Who may enter
create table if not exists public.app_members (
  user_id uuid primary key references auth.users (id) on delete cascade
);

do $$
begin
  insert into public.app_members (user_id)
  select id from auth.users where email = 'kitchen@after-taste.invalid'
  on conflict do nothing;

  if not exists (select 1 from public.app_members) then
    raise exception 'Login user not found. Create it under Authentication > Users first. Nothing was changed.';
  end if;
end $$;

-- 2. Recipe-derived texts that used to sit in the public site code
create table if not exists public.app_data (
  key   text primary key,
  value text not null
);

-- 3. security definer: members can be checked without exposing the members table
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.app_members where user_id = (select auth.uid())) $$;

-- 4. Every table in public: drop the old policies, RLS on, nothing for anonymous visitors
do $$
declare t record; p record;
begin
  for p in select tablename, policyname from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  for t in
    select c.relname, c.relkind from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
      and not exists (select 1 from pg_depend d where d.objid = c.oid and d.deptype = 'e')
  loop
    execute format('revoke all on public.%I from public, anon, authenticated', t.relname);
    if t.relkind in ('r', 'p') then
      execute format('alter table public.%I enable row level security', t.relname);
    end if;
  end loop;
end $$;

-- 5. The login user gets the tables the site uses
do $$
declare t text;
begin
  foreach t in array array['categories', 'recipes', 'ingredients', 'event_menu', 'chat_bookmarks'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy members_only on public.%I for all to authenticated
                    using ((select public.is_member())) with check ((select public.is_member()))', t);
  end loop;
end $$;

grant select on public.app_data to authenticated;
create policy members_only on public.app_data for select to authenticated using ((select public.is_member()));

-- 6. Database functions are callable through the API too
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
      and pg_get_userbyid(p.proowner) = current_user
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
grant execute on function public.is_member() to authenticated;

-- 7. The connector keeps full access; future tables start closed
grant all on public.app_members, public.app_data to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

commit;
