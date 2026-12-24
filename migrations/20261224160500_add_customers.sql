-- Customers of each store, and orders that are recorded once however many times they are sent.
--
-- A customer is a phone number in a store. The name and address stay on each order as they were given, so nobody
-- can change what a store already knows about someone by ordering with their number.

create table public.customers (
  id              text primary key default gen_random_uuid()::text,
  organization_id text not null default public.current_organization_id(),
  store_id        text not null,
  -- The number without spaces, signs or calling code: see phoneKey in src/contract/phone.ts.
  phone_key       text not null check (length(phone_key) between 1 and 20),
  created_at      timestamptz not null default now(),
  unique (store_id, phone_key),
  -- What orders refer to, so an order can never point at a customer of another store.
  unique (organization_id, store_id, id),
  foreign key (organization_id, store_id) references public.stores (organization_id, id) on delete cascade
);

alter table public.orders
  add column customer_id text,
  -- Made by the page that sends the order. Sending it again finds the first one.
  add column request_id  text check (length(request_id) between 1 and 64);

-- A migration runs without an organization, so it sees the rows of a business only while this is off.
alter table public.orders no force row level security;

-- Every store sells in COP until now, so 57 is the only calling code to take off.
create temporary table order_phones on commit drop as
  select id as order_id, organization_id, store_id,
         coalesce(nullif(regexp_replace(regexp_replace(customer_phone, '\D', '', 'g'), '^(00)?57(\d{10})$', '\2'), ''), customer_phone) as phone_key
    from public.orders;
insert into public.customers (organization_id, store_id, phone_key)
  select distinct organization_id, store_id, phone_key from order_phones;
update public.orders o set customer_id = c.id, request_id = o.id
  from order_phones p join public.customers c on c.store_id = p.store_id and c.phone_key = p.phone_key
 where p.order_id = o.id;

alter table public.orders
  alter column customer_id set not null,
  alter column request_id set not null,
  add constraint orders_request_key unique (store_id, request_id),
  add constraint orders_customer_fkey foreign key (organization_id, store_id, customer_id)
    references public.customers (organization_id, store_id, id);
create index orders_customer_idx on public.orders (organization_id, store_id, customer_id);

alter table public.orders force row level security;

alter table public.customers enable row level security;
create policy organization_isolation on public.customers
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
alter table public.customers force row level security;
revoke all on public.customers from anon, authenticated;
