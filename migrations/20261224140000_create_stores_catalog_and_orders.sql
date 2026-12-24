-- Stores, their versions, products and orders.
--
-- Only the app's server reads and writes these tables, over a direct connection. Browsers get no grant on any
-- of them, and row level security is on without policies, so the Data API answers nothing even with a valid key.
-- The server checks ownership in one place (findOwnedStore) and the constraints below hold whatever the code does.
-- Ids are text, like the user ids of the platform. Amounts are integers in minor units, up to 1 000 000 000.

create table public.stores (
  id               text primary key default gen_random_uuid()::text,
  -- One store per user. Unique also gives the index the ownership check uses.
  owner_id         text not null unique references auth."user" (id) on delete cascade,
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 60),
  name             text not null check (length(name) between 2 and 60),
  currency         text not null check (currency in ('COP', 'MXN', 'PEN', 'CLP', 'USD')),
  whatsapp_phone   text check (whatsapp_phone ~ '^[1-9][0-9]{7,14}$'),
  draft_rev_id     text not null,
  published_rev_id text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.store_revisions (
  id             text primary key default gen_random_uuid()::text,
  store_id       text not null references public.stores (id) on delete cascade,
  parent_rev_id  text,
  author_type    text not null check (author_type in ('AI', 'MANUAL')),
  message        text not null check (length(message) between 1 and 120),
  diff_summary   text not null check (length(diff_summary) between 1 and 200),
  -- The whole look and content of a store. The server validates it with StoreSnapshotSchema before writing.
  snapshot       jsonb not null check (jsonb_typeof(snapshot) = 'object' and snapshot ? 'schemaVersion'),
  -- Order of creation. Two revisions can share a created_at.
  sequence       bigint generated always as identity,
  created_at     timestamptz not null default now(),
  unique (store_id, id),
  foreign key (store_id, parent_rev_id) references public.store_revisions (store_id, id)
);
create index store_revisions_history_idx on public.store_revisions (store_id, sequence desc);
create index store_revisions_parent_idx on public.store_revisions (store_id, parent_rev_id);

-- A store can only point at its own revisions. Deferred, because a store and its first revision need each other.
alter table public.stores
  add constraint stores_draft_revision_fk foreign key (id, draft_rev_id)
    references public.store_revisions (store_id, id) deferrable initially deferred,
  add constraint stores_published_revision_fk foreign key (id, published_rev_id)
    references public.store_revisions (store_id, id) deferrable initially deferred;

-- Versions are history: restoring and publishing move a pointer, and nothing rewrites a version.
create function public.refuse_revision_update() returns trigger language plpgsql set search_path = ''
  as $$ begin raise exception 'store revisions cannot be changed'; end $$;
create trigger store_revisions_are_immutable before update on public.store_revisions
  for each row execute function public.refuse_revision_update();

create table public.products (
  id           text primary key default gen_random_uuid()::text,
  store_id     text not null references public.stores (id) on delete cascade,
  title        text not null check (length(title) between 1 and 120),
  category     text not null check (length(category) between 1 and 60),
  -- 0 means "not priced yet": visitors do not see the product and cannot order it.
  price        integer not null check (price between 0 and 1000000000),
  -- Private: what the merchant pays. Never part of a public answer.
  cost         integer not null check (cost between 0 and 1000000000),
  asset_id     text not null,
  supplier_ref text not null check (length(supplier_ref) between 1 and 60),
  sequence     bigint generated always as identity,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (store_id, supplier_ref)
);
create index products_store_idx on public.products (store_id, sequence);

create table public.order_counters (
  store_id    text primary key references public.stores (id) on delete cascade,
  last_number integer not null check (last_number > 0)
);

create table public.orders (
  id               text primary key default gen_random_uuid()::text,
  store_id         text not null references public.stores (id) on delete cascade,
  number           text not null check (number ~ '^ORD-[0-9]{6,}$'),
  total            integer not null check (total between 0 and 1000000000),
  margin           integer not null check (margin between -1000000000 and 1000000000),
  customer_name    text not null check (length(customer_name) between 2 and 80),
  customer_phone   text not null check (length(customer_phone) between 6 and 20),
  customer_address text not null check (length(customer_address) between 5 and 160),
  customer_city    text not null check (length(customer_city) between 2 and 80),
  customer_notes   text not null default '' check (length(customer_notes) <= 300),
  status           text not null default 'NEW' check (status in ('NEW')),
  sequence         bigint generated always as identity,
  created_at       timestamptz not null default now(),
  unique (store_id, number)
);
create index orders_store_idx on public.orders (store_id, sequence desc);

-- A copy of each product as it was sold, so a later price change does not alter an order.
create table public.order_items (
  order_id   text not null references public.orders (id) on delete cascade,
  position   integer not null check (position between 1 and 50),
  product_id text not null,
  title      text not null check (length(title) between 1 and 120),
  quantity   integer not null check (quantity between 1 and 99),
  unit_price integer not null check (unit_price between 0 and 1000000000),
  unit_cost  integer not null check (unit_cost between 0 and 1000000000),
  primary key (order_id, position)
);

-- One row per use of a limited operation. The bucket is a hash, so it holds no address or email.
create table public.rate_limit_events (
  id         bigint generated always as identity primary key,
  bucket     text not null,
  created_at timestamptz not null default now()
);
create index rate_limit_events_bucket_idx on public.rate_limit_events (bucket, created_at);
create index rate_limit_events_age_idx on public.rate_limit_events (created_at);

alter table public.stores enable row level security;
alter table public.store_revisions enable row level security;
alter table public.products enable row level security;
alter table public.order_counters enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.rate_limit_events enable row level security;

revoke all on public.stores, public.store_revisions, public.products, public.order_counters, public.orders,
  public.order_items, public.rate_limit_events from anon, authenticated;
revoke execute on function public.refuse_revision_update() from public, anon, authenticated;
