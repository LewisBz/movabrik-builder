-- The parts of an Amplify backend that the migrations and the server refer to, for tests on a plain Postgres
-- server. Never applied to a real backend, which already has them.
--
-- Run by the superuser of the test server. Everything after it runs as amplify_admin, the role the app has in
-- Amplify: it owns the tables and is no superuser, so the policies of the tables are tested for real.
grant usage on schema public to anon, authenticated;
create schema auth;
create table auth."user" (id text primary key);
grant usage on schema auth to amplify_admin;
grant select, insert, delete, references on auth."user" to amplify_admin;
