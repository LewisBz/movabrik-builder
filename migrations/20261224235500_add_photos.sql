-- Photos that the merchants upload. The files are in a private S3 bucket, and here is whose each one is.

-- Ids that follow the order of creation, so new rows go at the end of the index. PostgreSQL has uuidv7() from
-- version 18. It is a random UUID with the time in its first 48 bits, and 7 as its version (RFC 9562).
create function public.uuid_v7() returns uuid language sql volatile set search_path = ''
  as $$
    select encode(
      set_bit(set_bit(
        overlay(uuid_send(gen_random_uuid())
          placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3) from 1 for 6),
        52, 1), 53, 1), 'hex')::uuid
  $$;

create table public.media_assets (
  id              text primary key default public.uuid_v7()::text,
  organization_id text not null default public.current_organization_id(),
  store_id        text not null,
  -- The address of the photo and its name in the bucket. Random, because a v7 tells when it was made.
  public_id       text not null unique check (public_id ~ '^photo-[0-9a-f]{32}$'),
  content_type    text not null check (content_type in ('image/webp', 'image/jpeg')),
  bytes           integer not null check (bytes between 1 and 2097152),
  width           integer not null check (width between 1 and 4096),
  height          integer not null check (height between 1 and 4096),
  created_at      timestamptz not null default now(),
  -- What products refer to, so a product can never show a photo of another store.
  unique (organization_id, store_id, public_id),
  foreign key (organization_id, store_id) references public.stores (organization_id, id) on delete cascade
);
create index media_assets_store_idx on public.media_assets (organization_id, store_id, id desc);

-- The picture of a product is one of the image bank or a photo. Only the second one is a reference.
alter table public.products
  add column photo_id text generated always as (case when asset_id like 'photo-%' then asset_id end) stored,
  add constraint products_photo_fkey foreign key (organization_id, store_id, photo_id)
    references public.media_assets (organization_id, store_id, public_id);
create index products_photo_idx on public.products (organization_id, store_id, photo_id);

alter table public.media_assets enable row level security;
create policy organization_isolation on public.media_assets
  using (organization_id = (select public.current_organization_id()))
  with check (organization_id = (select public.current_organization_id()));
alter table public.media_assets force row level security;
revoke all on public.media_assets from anon, authenticated;
revoke execute on function public.uuid_v7() from public, anon, authenticated;
