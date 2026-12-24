-- The parts of an Amplify backend that the migrations refer to, for tests on a plain Postgres server.
-- Never applied to a real backend, which already has them.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create table auth."user" (id text primary key);
grant usage on schema public to anon, authenticated;
