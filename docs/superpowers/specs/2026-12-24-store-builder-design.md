# Movabrik Builder: design

Date: 2026-12-24. Status: **approved by LewisG, in progress**.

Lines marked **(call)** are choices made while writing this design. They are open to change.

## What changed after approval

The first version was written without the frontend that already existed in `dev`. The screens, the editor and the contract between screens and data stay as they are, and the data side is built to fit them. Where this section and the rest differ, this section wins. [Architecture](../../architecture.md) describes what is built.

| Topic | First version | Now |
|---|---|---|
| Editor | Puck | The existing editor (`src/features/builder`): block list, forms and live preview. Drag and drop is added to its list |
| Store document | `header`, `footer` and up to 20 sections | The snapshot of `src/contract`, version 1.0: up to 10 sections of five blocks, navigation bar and footer included |
| Theme | One brand colour, the rest calculated | A closed list of palettes, fonts, text sizes and corners |
| Drafts | Saved on their own | The owner saves a version. Every save is kept and can be restored |
| Stores per user | Up to 3 | One |
| Data access | Policies per table | Only the server reads the database. Browsers have no access to any table |
| Owner of the data | The user | An organization with members, `OWNER` or `STAFF`. The database keeps each one apart ([Many businesses, one database](../../architecture.md#many-businesses-one-database)) |
| Product cost | A table of its own | A private column, since no visitor can query the table |
| Prompt result | A proposal to accept or discard | Saved as a new draft version that can be restored. Nothing is published without the owner |

Still to be built from this design: drag and drop, prompts on Amazon Bedrock with changes expressed as operations, uploads to S3, the product and order screens, a page to set a new password, the blocks `ImageText`, `Faq`, `Testimonials` and `CallToAction`, and the interface in Spanish.

What comes next for the data of a business, in this order:

1. **Customers** of each store: built, with protection against the same order sent twice. Their screen, the department of the address and the data consent (Law 1581 of 2012: date and version of the text) are still missing.
2. **Order states:** to confirm, confirmed, packed, shipped, delivered, cancelled and returned. A cash-on-delivery order is confirmed with the buyer before it is packed.
3. **Variants and stock:** reserved with the order, taken out when it ships, released when it is cancelled.
4. **Staff:** invitations by email that expire.

### Who does what

| Area | Person |
|---|---|
| Brand, screens, editor and blocks | Viaña (`Davz31`) |
| Data, sign-in, prompts, images, deployment | LewisG (`LewisBz`) |

`src/contract` belongs to both: a change there is agreed first.

## Intent

Small and medium business owners with no technical background should be able to build and publish a complete online store. They do it in two ways that share the same foundation:

1. **By hand:** dragging ready-made blocks in an editor that is easy to understand.
2. **With a prompt:** asking an agent, which uses the same blocks and the same rules.

The block editor is built first and the prompt second. The result has to be a whole product (brand, landing page, sign-in, dashboard, editor, public store), not a demo of one feature.

### Goals

- A new user goes from sign-up to a published store without help.
- No prompt and no drag can leave a store broken.
- Every change can be undone, and any published version can be restored.
- It runs on the free Amplify plan throughout judging.

### Non-goals for the contest

Card payments, custom domains, per-store subdomains, free positioning on a canvas, several people editing one store, blocks or code written by the AI.

### What would make this a failure

- An editor that needs explaining.
- An agent that invents prices, reviews or products.
- A public URL that is down during judging.

## The central idea: one set of operations

The editor and the agent never change a store directly. Both produce **operations** from one closed list, and one pure function applies them.

```text
 Drag and drop editor ──┐
                        ├──> operations ──> applyOperations(document) ──> valid document
 Prompt agent ──────────┘                          │
                                                   └──> or a refusal, and nothing changes
```

| Operation | What it does |
|---|---|
| `add_section` | Adds a known block at a position |
| `update_section` | Changes properties of one block |
| `move_section` | Changes its position |
| `remove_section` | Removes it |
| `set_theme` | Changes brand colour, font pair, corner style or logo |
| `update_header`, `update_footer` | Changes the fixed top and bottom |

A list of operations is applied completely or not at all. The resulting document is validated with Zod, and every image and product ID is checked against that store.

## Approaches considered

### How a store is saved

| Option | For | Against |
|---|---|---|
| **One JSONB document per version (chosen)** | Publishing and restoring move one pointer. The whole store is validated at once. The agent and the editor read the same thing | Changing the block format needs a document upgrade step |
| One table row per block | Easy to query single blocks | Reordering touches many rows, versions need copies of every row, and a half-saved store is possible |
| Only the history of operations | Complete audit trail | The store has to be rebuilt to be read. Too much for three weeks |

Products, prices and orders stay in normal tables. Only the look and content of the page is JSONB.

### How drag and drop is built

| Option | For | Against |
|---|---|---|
| **Puck (`@puckeditor/core`) inside our own interface (chosen)** | MIT, supports React 19, released this month. Drag and drop, undo, phone and desktop preview and per-block permissions already work | Still 0.x, so the format can change. We pin the exact version |
| dnd-kit, editor from scratch | Full control | Undo, preview, property panels and touch support are ours to build. That time is needed for the agent |
| Craft.js | Mature idea | Last published in February 2025 |

Puck is only the editing surface. The saved format is ours, an adapter translates in both directions, and public stores do not load Puck. Replacing it later would not touch any saved store. Puck's own hosted AI is not used.

## Store document

```jsonc
{
  "schemaVersion": 1,
  "theme":  { "brandColor": "#1F6F5C", "fontPair": "modern", "corners": "soft", "logoImageId": null },
  "header": { "showLogo": true, "links": [] },
  "sections": [
    { "id": "sec_a1", "type": "HeroBanner",  "props": { "title": "...", "imageId": "..." } },
    { "id": "sec_b2", "type": "ProductGrid", "props": { "columns": 3, "productIds": ["..."] } }
  ],
  "footer": { "text": "..." }
}
```

- The header and footer are fixed parts, not sections, so they cannot be dragged, duplicated or deleted.
- The owner chooses one brand colour. The rest of the palette is calculated, and text colours are picked to reach a contrast of at least 4.5:1. **(call)**
- Text fields have length limits taken from the block's layout, and they are plain text, never HTML.
- Prices are never in the document. Product blocks hold product IDs only.
- Limits: 20 sections per store. **(call)**

### Blocks

`Navbar` and `Footer` are the fixed parts. The seven sections **(call)**:

| Block | Notes |
|---|---|
| `HeroBanner` | Three layouts |
| `ProductGrid` | 2 to 4 columns, all products or a selection |
| `TrustBadges` | Shipping, returns, contact |
| `ImageText` | For the story of the business |
| `Faq` | Questions and answers |
| `Testimonials` | The agent may place it, but only the owner writes the quotes |
| `CallToAction` | Leads to products or WhatsApp |

Each block is one folder: a React component, a Zod schema, defaults, and a short description for the editor and the agent. The editor's panels and the agent's instructions are generated from that folder, so they cannot drift apart.

## Data

PostgreSQL in the Amplify backend. Every table is in `public`, with its grants, row level security and policies in the same migration.

| Table | Holds | Who can write |
|---|---|---|
| `stores` | Owner, name, unique `slug`, currency, WhatsApp number, `published_version_id` | Owner for the settings, server only for the published pointer |
| `store_drafts` | The document being edited and a `revision` number | Server only, after validation |
| `store_versions` | Immutable documents: number, origin (`manual`, `ai`, `restore`), date | Server only, insert only |
| `products` | Name, description, price, image, availability, `is_sample` | Owner |
| `product_costs` | Supplier and cost, one row per product | Owner. Never readable by visitors |
| `images` | S3 key, description, size. Either in the shared bank or owned by a user | Server only |
| `orders`, `order_items` | Customer details, status, and the name and price at the time of the order | Server creates, owner changes the status |
| `ai_runs` | Prompt, proposed operations, result, tokens used | Server only |

Rules that the database itself enforces:

- **Owner columns are `text`** and reference the signed-in user, as Amplify requires.
- **Visitors have no access to any table.** A public store is read through one function that returns only the published document, the shop's public details and the visible products. Cost, drafts and owner IDs cannot leak through a mistaken query.
- **A store can only publish its own versions.** The published pointer is a foreign key on store and version together.
- **Owners cannot move the published pointer directly.** Their update permission on `stores` lists the settings columns only, so every publish passes through validation.
- **Two open tabs cannot overwrite each other.** Saving a draft states the `revision` it started from, and an older one is refused.
- **Totals are calculated on the server** from current prices, never taken from the browser.

Server code that writes to server-only tables bypasses row level security, so each of those functions receives the signed-in user's ID and checks ownership itself. Tests cover the owner, a second user and a signed-out visitor for every table.

## Images

The browser reduces each upload to 1600 px WebP before sending it (Amplify refuses request bodies above 6 MB). The server checks the type and size, stores it in the private S3 bucket under a random name, and serves it from an app route. The shared bank holds images with a licence that allows this use, recorded for each one.

## The agent

The agent runs on Amazon Bedrock, called from Next.js server code.

1. **Understand.** It reads the prompt, the current document, the block descriptions and the store's product names.
2. **Look up.** It may search the image bank and the store's products. Those are its only tools, and both only read.
3. **Propose.** It returns a list of operations.
4. **Check.** Ordinary code applies them to a copy and validates it. On failure the agent gets the exact errors and one more attempt.
5. **Show.** The owner sees the result beside the current store, with a plain list of changes, and accepts or discards it. Accepting saves a draft. Only the owner publishes.

If the second attempt fails, an existing store stays as it was, and a new one starts from a template for its type of business.

- **Time:** Amplify ends a request after 60 seconds, so the whole run stops itself at 45. **(call)**
- **Cost:** 20 runs per user per day and 200 per day for the whole platform. **(call)** The run is counted before calling the model, so simultaneous requests cannot get around it. The free plan has no firewall rate limiting, which makes this limit ours to enforce.
- **Honesty:** the agent does not write prices, testimonials, discounts or shipping promises. It points out what the owner has to fill in.
- **Untrusted text:** product names and prompts are data. Whatever they say, the only possible output is an operation from the list, shown for approval.
- **Model:** chosen by running a fixed set of about 30 prompts in Spanish and English and comparing valid results, time and cost. The ID is a setting, not code. The results also feed the contest article.

## The whole product

| Place | What happens there |
|---|---|
| `/` | Landing page: what Movabrik is, a live example, sign-up |
| `/login` | Sign-up and sign-in with email |
| `/new` | Three short steps: business, brand, and start from a template or a prompt |
| `/app` | The user's stores (up to 3 **(call)**), products, orders, brand and versions |
| `/app/[store]/editor` | Blocks on the left, the store in the centre, properties and the agent on the right |
| `/s/[slug]` | The public store, its product pages and its cart |

Editor, as the owner sees it:

```text
┌──────────────────────────────────────────────────────────────┐
│ Movabrik   My store ▾     Undo Redo   Phone|Desktop  [Publish] │
├───────────┬───────────────────────────────────┬──────────────┤
│ Blocks    │  Logo          Products   Contact │ Banner       │
│ ▦ Banner  │ ┌───────────────────────────────┐ │ Title        │
│ ▦ Products│ │ ⠿  Handmade coffee      ▲ ▼  │ │ [__________] │
│ ▦ Trust   │ │    [ See products ]           │ │ Image [⋯]    │
│ ▦ Story   │ └───────────────────────────────┘ │──────────────│
│ ▦ FAQ     │ ┌──────┐ ┌──────┐ ┌──────┐        │ Ask for a    │
│           │ │ prod │ │ prod │ │ prod │        │ change...    │
└───────────┴───────────────────────────────────┴──────────────┘
```

- Every block can also be moved with up and down buttons, for phones and for keyboard use.
- Drafts save on their own a few seconds after the last change.
- **Orders without card payments:** the customer fills in name, phone and address, the order appears in the owner's dashboard, and WhatsApp opens with the summary ready to send. **(call)**
- Sample products are clearly marked and do not appear in the published store. **(call)**
- The interface is in Spanish and English from the start, from one text file per language. The contest audience is international and the first users are in Latin America. **(call)** Store content stays in the owner's language.

### Brand

Two different things:

- **Movabrik's brand:** logo, colours, typography, tone and interface components, built on the idea of movable bricks. Two or three visual directions are shown to LewisG before any is applied.
- **Each store's brand:** logo, one colour, a font pair and a corner style, set once and applied to every block.

## Limits of the free plan

| Limit per month | Effect on the design |
|---|---|
| 5 vCPU-hours of compute, builds included | Test locally and deploy only finished steps. Public stores are cached and refreshed on publish or when a product changes |
| 100 BCU-hours of database | The database sleeps after 5 idle minutes. No page refreshes itself on a timer |
| 1 GB per database | Images live in S3 |
| 2 environments | `preview` and `production` |
| Paused after 7 days without use | Check the live app every few days until February 12 |

Passing the compute or delivery limits stops the site until the next month, which would fail the contest's live URL requirement. S3 and Bedrock are billed separately. Source: [Amplify pricing](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html).

## Build order

| Step | Finished when | Target |
|---|---|---|
| 1. Foundation and brand | Sign-in works, the tables and their access tests pass, `applyOperations` refuses every invalid case, and a brand direction is chosen | December 30 |
| 2. Blocks and editor | A store can be built by dragging, with real products, then published and restored. First production deploy, with LewisG's approval | January 5 |
| 3. Prompt agent | A prompt creates or changes a store, with preview, limits and measured results | January 9 |
| 4. Whole experience and submission | Landing page, orders, final polish, README, video and article | January 14 |

The contest closes on January 15 at 23:59 PT. If step 3 is not finished by January 9, these are dropped in this order: the `Testimonials` block, the third banner layout, several stores per user.

## Left to the builder

Folder structure, exact names, test tools, component styling within the chosen brand, and the wording of messages.
