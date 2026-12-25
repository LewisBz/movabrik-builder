# Architecture

Movabrik is one Next.js app and one database: a **modular monolith** on AWS Amplify Gen 3. The product decisions behind it are in [the store builder design](superpowers/specs/2026-12-24-store-builder-design.md). How code reaches production is in [CI/CD](ci-cd.md).

```text
 Browser                         Next.js server                                   Amplify backend
┌──────────────────┐   HTTP    ┌───────────────────────────────────────────┐    ┌───────────────┐
│ Screens          │  POST     │ src/app/api/gateway    one endpoint        │    │               │
│ src/app          │ ────────> │ src/server/gateway     use cases           │    │ PostgreSQL 17 │
│ src/features     │           │ src/server/modules                         │ ─> │ Sign-in       │
│                  │           │   identity organizations stores ...        │    │               │
│ StorefrontGateway│           │ src/server/shared      database, results   │    └───────────────┘
└──────────────────┘           └───────────────────────────────────────────┘
          └────────────── src/contract: types, Zod schemas, limits ─────────┘
```

| Need | Building block | State |
|---|---|---|
| Hosting and server rendering | Next.js on Amplify Hosting | Deployed to `preview` |
| Organizations, stores, versions, products, orders | Managed PostgreSQL 17 with SQL migrations | Built |
| Sign-in | Sign-in of the Amplify backend | Built and deployed, still to be tried by hand |
| Prompt to store, and changes by asking | Amazon Bedrock through the `bedrock` integration | Connected to `preview`. Where it is not, a keyword reader stands in for the model |
| Photos of each business | A private Amazon S3 bucket through the `s3` integration | Built. The bucket is connected to `preview` |
| Image bank | 16 pictures that ship with the app | To be replaced by licensed photos |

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
| `organizations` | Businesses and who belongs to each | `organizations`, `memberships` |
| `stores` | Stores, versions, publishing | `stores`, `store_revisions` |
| `catalog` | Products and the supplier catalogue | `products` |
| `photos` | The pictures that merchants upload | `media_assets` |
| `orders` | Prices, totals, order numbers and who bought | `orders`, `order_items`, `order_counters`, `customers` |
| `generation` | Turning a prompt into a valid store, or into changes to one | None |

Four rules keep them apart. ESLint checks the first two:

1. A module is imported through its `index.ts` only.
2. Modules do not import each other. `src/server/gateway` joins them.
3. Only a module's repository touches its tables.
4. Whatever may be replaced sits behind an interface: the sign-in service (`IdentityProvider`) the prompt model (`SnapshotGenerator` and `EditAssistant`) and the files (`PhotoStorage`).

To add an operation: add it to the contract with its schema, to the module that owns the data, to `create-gateway.ts` and to the simulated gateway. TypeScript fails until all of them have it.

## Asking for a change

"Make the title bigger" must change the title and nothing else. So the assistant never answers with a store: it answers with a short sentence and a list of at most 20 changes from a closed list, `StoreEditSchema` in `src/contract/store-edits.ts`. There is no operation that writes HTML, CSS, prices or products.

```text
 request + the store on screen ──> EditAssistant ──> { reply, edits }
                                        ^                   │
                                        │ the reason        v
                                        └── refused ── dry run on a copy ── valid ──> browser: applies the
                                           (once)                                     changes, Undo, Save
```

1. `proposeEdits` receives the store as it is on the screen, with changes that are not saved yet, and what is chosen there.
2. The server applies the changes to a copy with `applyStoreEdits`, the same function that the browser uses. One change that cannot be done refuses the whole list, and the assistant gets the reason and one more attempt. So does a list that leaves the store as it was, because its reply would say that something changed. After a second refusal the store stays as it was and the answer says why.
3. Nothing is saved. The browser applies the list as one step of the history, so "Undo" takes it back, and "Save version" keeps it.

To let the assistant do something new, add an operation to `StoreEditSchema`, its case to `applyStoreEdits`, and its line to `instructions.ts`. The tests fail until the model knows it.

### The model

| | |
|---|---|
| Which one | The one in `BEDROCK_MODEL_ID`, which Amplify sets where the integration is connected. Without it, `keywordAssistant` answers and nothing is spent |
| How it answers | It fills in a form (a tool that it must call) with flat changes. `flat-changes.ts` moves their values to where the contract has them, and checks nothing |
| What it sees | The instructions, the store, the name and category of up to 60 products, and the request. Never costs, prices, suppliers, customers or orders |
| A new store | The keyword generator picks a template for the kind of business, and the model rewrites it with the same changes. It keeps the name that the owner chose, unless the request gives another one. If it cannot, the owner gets the template |
| Time | 45 seconds for both attempts, because Amplify ends a request after 60 |
| Limits | 20 requests a day for each business and 200 for the whole platform, besides the 30 an hour of every request. They are counted before asking |
| What is recorded | Model, time and tokens of each call, in the server log. Never the words of the owner |

How well it does is measured with real requests: see [Testing](testing.md#the-assistant).

## Many businesses, one database

Every business is an **organization**, and every row of a business carries its `organization_id`. People belong to an organization through a membership, as `OWNER` or `STAFF`, so a business does not disappear with the account of whoever opened it.

```text
 signed-in user ── membership ──┐
                                ├─> organization ─> transaction that names it ─> only its rows exist
 visitor ── address of a store ─┘
```

1. **The organization never comes from the browser.** For a user it is the one of their membership, and for a visitor the one that published the store at that address. `create-gateway.ts` is the only place that decides it.
2. **The server names it at the start of each transaction** (`app.organization_id`). `databases.forOrganization(id)` does that, and it is the only connection the modules of a business get.
3. **Every query filters by the organization, or by a store that belongs to it.** This is the barrier that protects the deployed app, so a query without its filter is a leak.
4. **A row cannot point outside.** Foreign keys include `organization_id`, so an order can only belong to a store of its own organization.
5. **The policies repeat the separation, for roles that obey them.** Each table has one that compares `organization_id` with the setting of point 2, with `force row level security`. The app does not benefit from it today: on Amplify it connects as `amplify_admin`, which has `BYPASSRLS` and can neither create a role nor switch to another one.

The database tests run every operation twice: with a role that skips the policies, as on Amplify, and with one that obeys them.

For now a person has one organization, and an organization has one store. Both limits are a unique constraint, to be lifted when the app can switch between them. Inviting staff is not built yet.

## Photos

```text
 browser: reduces to 1600 px, WebP ─ POST /api/photos ─> server: session, store, limits, real type ─> S3 bucket
 visitor: <img> ─ GET /media/photo-… ──────────────────> server ───────────────────────────────────> S3 bucket
```

- **A picture is named by an id, never by an address.** `assetId` is one of the image bank or `photo-` and 32 random characters. The AI and the editor cannot point a store at another site.
- **The bucket is private.** Only the server reads and writes it, with the role of the deployment. A photo is public once someone has its address, which cannot be guessed.
- **The server reads what the file is from its own bytes.** It takes WebP and JPEG, up to 2 MB and 4096 px a side. The browser draws the photo again before sending it, which also removes the place where it was taken.
- **A store can only show its own photos.** The server checks it when a version is saved, and a foreign key does for products.
- **The page asks for a photo directly, not through `/_next/image`.** On Amplify, the image optimizer answers 403 for a picture that comes from a route of the app.
- **A photo never changes,** so the browser and the edge keep it for a year. Another picture gets another id.
- **Limits:** 60 uploads an hour and 100 photos per store. Deleting a photo is not built yet.

An environment without a bucket works, except for uploading. Connect one with `aws amplifygen3 integration connect s3 --name <name> --id <bucket> --env <environment>`, and deploy again.

## Data rules

- **Browsers never reach the database.** They have no grant on any table, so Amplify's Data API refuses every request.
- **Ownership is proven, not remembered.** Private queries take an `OwnedStoreId`, a type that only the ownership check can produce. Someone else's store answers `NOT_FOUND`.
- **Versions are immutable.** Publishing and restoring move a pointer, and a trigger refuses any rewrite. A store can only point at its own versions.
- **Two tabs cannot overwrite each other.** A save names the version it started from, and an older one gets `CONFLICT`.
- **The server sets prices.** An order is priced from the catalogue when it arrives, and keeps a copy of what was sold.
- **An order is recorded once.** The page gives each order an id before sending it. When a double click or a lost connection sends it again, the server answers the receipt of the first one.
- **A customer is a phone number in a store,** however it was written. The name and address stay on each order, so ordering with someone else's number changes nothing about them.
- **Cost is private.** Visitors can read product prices, never supplier cost or margin.
- **Everything that costs money or can be abused has a limit:** prompts, sign-in, sign-up, password resets, demos, orders, products and photos.
- **The AI returns data, not code.** Its JSON is validated with Zod and may only use known blocks, theme values, images and products. After one failed retry the store gets a default template.
- **A free design is data too.** Its layers sit on whole columns and rows, and every change to them is one of a closed list, made by hand or by the AI. The [design of the layer editor](superpowers/specs/2026-12-24-layer-editor-design.md) has the rules.
- **Public stores live at `/s/[slug]`,** cached and refreshed at once when something visible changes.

## Changing the database

```bash
aws amplifygen3 local migration create --description "add coupons"
```

Write the SQL in the new file under `migrations/`. Never edit one that was already applied. Every new table needs an index on each foreign key and `enable row level security`.

A table with data of a business also needs `organization_id` with its default, a foreign key that includes it, the policy `organization_isolation` and `force row level security`. The latest migration that adds one is the model to copy, and a database test fails when any of it is missing.

A migration that rewrites rows of those tables sees none of them, because it runs without an organization. Turn `force row level security` off at its start and on again at its end.

## Running it

| Command | What it needs | What it gives |
|---|---|---|
| `npm run dev` | Node.js | The app on simulated data |
| `aws amplifygen3 local run` | Docker and the AWS CLI | The app with its own local database and sign-in |

How to test it, by hand and automatically: [Testing](testing.md).

## Out of scope

Free positioning on a canvas, card payments, custom domains and per-store subdomains.
