# Architecture

Movabrik is one Next.js app and one database: a **modular monolith** on AWS Amplify Gen 3. The product decisions behind it are in [the store builder design](superpowers/specs/2026-12-24-store-builder-design.md). How code reaches production is in [CI/CD](ci-cd.md).

```text
 Browser                         Next.js server                                   Amplify backend
┌──────────────────┐   HTTP    ┌───────────────────────────────────────────┐    ┌───────────────┐
│ Screens          │  POST     │ src/app/api/gateway    one endpoint        │    │               │
│ src/app          │ ────────> │ src/server/gateway     use cases           │    │ PostgreSQL 17 │
│ src/features     │           │ src/server/modules                         │ ─> │ Sign-in       │
│                  │           │   identity stores catalog orders generation│    │               │
│ StorefrontGateway│           │ src/server/shared      database, results   │    └───────────────┘
└──────────────────┘           └───────────────────────────────────────────┘
          └────────────── src/contract: types, Zod schemas, limits ─────────┘
```

| Need | Building block | State |
|---|---|---|
| Hosting and server rendering | Next.js on Amplify Hosting | Builds, not deployed yet |
| Stores, versions, products, orders | Managed PostgreSQL 17 with SQL migrations | Built |
| Sign-in | Sign-in of the Amplify backend | Built, still to be tried on a real backend |
| Prompt to store | Amazon Bedrock through the `bedrock` integration | A keyword generator stands in for it |
| Image bank | Amazon S3 through the `s3` integration | The app ships a fixed set of images |

## The contract

`src/contract` belongs to both sides. `StorefrontGateway` lists every operation the screens can ask for, and each one answers a `Result`: data, or an error code the screens know how to explain.

It has two implementations, and the same test suite (`describeGateway`) runs against both:

- **Simulated:** data in the browser, for working on screens with `npm run dev` and nothing else.
- **Server:** the real one. The browser sends each operation to `/api/gateway/<operation>`.

A build uses the server when it has an Amplify backend, and simulated data otherwise. `NEXT_PUBLIC_GATEWAY_SOURCE` (`simulated` or `amplify`) forces one.

## The modules

| Module | Owns | Tables |
|---|---|---|
| `identity` | Accounts, session, demo accounts | Those of Amplify sign-in |
| `stores` | Stores, versions, publishing | `stores`, `store_revisions` |
| `catalog` | Products and the supplier catalogue | `products` |
| `orders` | Prices, totals and order numbers | `orders`, `order_items`, `order_counters` |
| `generation` | Turning a prompt into a valid store | None |

Four rules keep them apart. ESLint checks the first two:

1. A module is imported through its `index.ts` only.
2. Modules do not import each other. `src/server/gateway` joins them.
3. Only a module's repository touches its tables.
4. Whatever may be replaced sits behind an interface: the sign-in service (`IdentityProvider`) and the prompt model (`SnapshotGenerator`).

To add an operation: add it to the contract with its schema, to the module that owns the data, to `create-gateway.ts` and to the simulated gateway. TypeScript fails until all of them have it.

## Data rules

- **Browsers never reach the database.** Row level security is on for every table with no policy and no grant, so Amplify's Data API answers nothing.
- **Ownership is proven, not remembered.** Private queries take an `OwnedStoreId`, a type that only the ownership check can produce. Someone else's store answers `NOT_FOUND`.
- **Versions are immutable.** Publishing and restoring move a pointer, and a trigger refuses any rewrite. A store can only point at its own versions.
- **Two tabs cannot overwrite each other.** A save names the version it started from, and an older one gets `CONFLICT`.
- **The server sets prices.** An order is priced from the catalogue when it arrives, and keeps a copy of what was sold.
- **Cost is private.** Visitors can read product prices, never supplier cost or margin.
- **Everything that costs money or can be abused has a limit:** prompts, sign-in, sign-up, password resets, demos and orders.
- **The AI returns data, not code.** Its JSON is validated with Zod and may only use known blocks, theme values, images and products. After one failed retry the store gets a default template.
- **Public stores live at `/s/[slug]`,** cached and refreshed at once when something visible changes.

## Changing the database

```bash
aws amplifygen3 local migration create --description "add coupons"
```

Write the SQL in the new file under `migrations/`. Never edit one that was already applied. Every new table needs an index on each foreign key and `enable row level security`.

## Running it

| Command | What it needs | What it gives |
|---|---|---|
| `npm run dev` | Node.js | The app on simulated data |
| `aws amplifygen3 local run` | Docker and the AWS CLI | The app with its own local database and sign-in |
| `npm run test:db` | A throwaway Postgres in `TEST_DATABASE_URL` | The server tested against the real migrations |

For the last one:

```bash
docker run --rm -d -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres npm run test:db
```

The tests create a database of their own and drop it at the end.

## Out of scope

Free positioning on a canvas, card payments, custom domains and per-store subdomains.
