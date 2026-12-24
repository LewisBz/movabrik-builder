# Architecture

Planned design of Movabrik Builder, checked against the `aws-amplify` skill (v3). Nothing here is deployed yet. The full design, with the options considered, is in [the store builder design](superpowers/specs/2026-12-24-store-builder-design.md).

| Need | Amplify Gen 3 building block |
|---|---|
| Hosting and server rendering | Next.js (App Router) on Amplify Hosting |
| Stores, versions, products, orders | Managed PostgreSQL 17, SQL migrations and row level security |
| Sign-in | Sign-in included in the Amplify backend |
| Drag and drop editor | Puck inside our own interface, in the browser only |
| Prompt to store | Next.js server code calling Amazon Bedrock through the `bedrock` integration |
| Image bank | Existing Amazon S3 bucket through the `s3` integration |

## Design rules

- **The editor and the AI share one closed list of operations.** They are applied completely or not at all, and the result is validated before it is saved.
- **The AI returns data, not code.** Its JSON is validated with Zod and may only reference known blocks, theme values, image IDs and catalog products. One retry on invalid output, then a new store gets a default template and an existing one stays as it was.
- **The AI proposes and the owner decides.** Nothing is saved until the owner accepts, and only the owner publishes.
- **Versions are immutable.** Publishing and rolling back only move a pointer.
- **Product data stays out of the store JSON.** The product block stores presentation options and highlighted product IDs.
- **Cost is private.** Visitors can read product prices, never supplier cost or margin.
- **Prompts are rate limited** per user to control the Bedrock bill.
- **Public stores live at `/s/[slug]`.**

## MVP scope

The complete product: brand, landing page, sign-in, dashboard, editor, prompt agent, public store and orders without card payment.

The drag and drop editor comes first and the prompt second. Blocks: Navbar and Footer (fixed), HeroBanner, ProductGrid, TrustBadges, ImageText, Faq, Testimonials and CallToAction. Every block can also be moved with up/down buttons.

Out of scope: free positioning on a canvas, card payments, custom domains and per-store subdomains.
