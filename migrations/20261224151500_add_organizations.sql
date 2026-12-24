-- Multitenancy: every business is an organization, and every row of a business carries its organization_id.
--
-- Two walls keep organizations apart. The queries filter by the active organization, and the policies below hide
-- the rows of every other one, also from the server. The server names the active organization at the start of each
-- transaction (app.organization_id). Without one, no row of any business is visible.
-- Users belong to an organization through a membership, so a business outlives the account of whoever opened it.

create table public.organizations (
  id         text primary key default gen_random_uuid()::text,
  name       text not null check (length(name) between 2 and 60),
  created_at timestamptz not null default now()
);

create table public.memberships (
  organization_id text not null references public.organizations (id) on delete cascade,
  -- One organization per person until the app has a way to switch between them.
  user_id         text not null unique references auth."user" (id) on delete cascade,
  role            text not null check (role in ('OWNER', 'STAFF')),
  created_at      timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create function public.current_organization_id() returns text language sql stable set search_path = ''
  as $$ select nullif(current_setting('app.organization_id', true), '') $$;

-- Each existing store becomes the store of an organization of its own.
alter table public.stores add column organization_id text;
update public.stores set organization_id = gen_random_uuid()::text;
insert into public.organizations (id, name) select organization_id, name from public.stores;
insert into public.memberships (organization_id, user_id, role) select organization_id, owner_id, 'OWNER' from public.stores;

alter table public.store_revisions add column organization_id text;
alter table public.products add column organization_id text;
alter table public.order_counters add column organization_id text;
alter table public.orders add column organization_id text;
alter table public.order_items add column organization_id text;

alter table public.store_revisions disable trigger store_revisions_are_immutable;
update public.store_revisions c set organization_id = s.organization_id from public.stores s where s.id = c.store_id;
alter table public.store_revisions enable trigger store_revisions_are_immutable;
update public.products c set organization_id = s.organization_id from public.stores s where s.id = c.store_id;
update public.order_counters c set organization_id = s.organization_id from public.stores s where s.id = c.store_id;
update public.orders c set organization_id = s.organization_id from public.stores s where s.id = c.store_id;
update public.order_items c set organization_id = o.organization_id from public.orders o where o.id = c.order_id;

-- A new row belongs to the active organization. Without one the insert fails.
alter table public.stores
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop column owner_id,
  -- One store per organization for now.
  add constraint stores_organization_id_key unique (organization_id),
  add constraint stores_organization_id_fkey foreign key (organization_id) references public.organizations (id) on delete cascade,
  -- What the tables below refer to, so a row can never point at a store of another organization.
  add constraint stores_organization_id_id_key unique (organization_id, id);

alter table public.store_revisions
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop constraint store_revisions_store_id_fkey,
  add constraint store_revisions_store_fkey foreign key (organization_id, store_id)
    references public.stores (organization_id, id) on delete cascade;
drop index public.store_revisions_history_idx;
create index store_revisions_history_idx on public.store_revisions (organization_id, store_id, sequence desc);

alter table public.products
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop constraint products_store_id_fkey,
  add constraint products_store_fkey foreign key (organization_id, store_id)
    references public.stores (organization_id, id) on delete cascade;
drop index public.products_store_idx;
create index products_store_idx on public.products (organization_id, store_id, sequence);

alter table public.order_counters
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop constraint order_counters_store_id_fkey,
  add constraint order_counters_store_fkey foreign key (organization_id, store_id)
    references public.stores (organization_id, id) on delete cascade;
create index order_counters_store_idx on public.order_counters (organization_id, store_id);

alter table public.orders
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop constraint orders_store_id_fkey,
  add constraint orders_store_fkey foreign key (organization_id, store_id)
    references public.stores (organization_id, id) on delete cascade,
  add constraint orders_organization_id_id_key unique (organization_id, id);
drop index public.orders_store_idx;
create index orders_store_idx on public.orders (organization_id, store_id, sequence desc);

alter table public.order_items
  alter column organization_id set not null,
  alter column organization_id set default public.current_organization_id(),
  drop constraint order_items_order_id_fkey,
  add constraint order_items_order_fkey foreign key (organization_id, order_id)
    references public.orders (organization_id, id) on delete cascade;
create index order_items_order_idx on public.order_items (organization_id, order_id);

-- FORCE applies the policies to the owner of the tables too, which is who the server connects as.
create policy organization_isolation on public.stores
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
create policy organization_isolation on public.store_revisions
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
create policy organization_isolation on public.products
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
create policy organization_isolation on public.order_counters
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
create policy organization_isolation on public.orders
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
create policy organization_isolation on public.order_items
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));

-- A visitor arrives with an address, not with an organization. Naming the address shows that one published store.
create policy published_address on public.stores for select
  using (published_rev_id is not null and slug = nullif(current_setting('app.store_slug', true), ''));

alter table public.stores force row level security;
alter table public.store_revisions force row level security;
alter table public.products force row level security;
alter table public.order_counters force row level security;
alter table public.orders force row level security;
alter table public.order_items force row level security;

-- The directory of who belongs where. Only the organizations module reads it, before an organization is active.
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
revoke all on public.organizations, public.memberships from anon, authenticated;
revoke execute on function public.current_organization_id() from public, anon, authenticated;
