-- The parts of an Amplify backend that the migrations and the server refer to, for tests on a plain Postgres
-- server. Never applied to a real backend, which already has them.
--
-- Run by the superuser of the test server. Everything after it runs as the role of the app, which owns the tables
-- and is no superuser. setup.mjs creates that role and gives it its rights on the sign-in table.
grant usage on schema public to anon, authenticated;
create schema auth;
create table auth."user" (id text primary key);
