# Architecture

Planned design of Movabrik Builder, checked against the `aws-amplify` skill (v3). Nothing here is deployed yet.

| Need | Amplify Gen 3 building block |
|---|---|
| Hosting and server rendering | Next.js (App Router) on Amplify Hosting |
| Stores, versions, products, orders | Managed PostgreSQL 17, SQL migrations and row level security |
| Sign-in | Sign-in included in the Amplify backend |
| Prompt to store | Next.js server code calling Amazon Bedrock through the `bedrock` integration |
| Image bank | Existing Amazon S3 bucket through the `s3` integration |

## Design rules

- **The AI returns data, not code.** Its JSON is validated with Zod and may only reference known blocks, theme values, image IDs and catalog products. One retry on invalid output, then a default template.
- **Versions are immutable.** Publishing and rolling back only move a pointer.
- **Product data stays out of the store JSON.** The product block stores presentation options and highlighted product IDs.
- **Cost is private.** Visitors can read product prices, never supplier cost or margin.
- **Prompts are rate limited** per user to control the Bedrock bill.
- **Public stores live at `/s/[slug]`.**

## MVP scope

Five blocks: Navbar, HeroBanner, ProductGrid, TrustBadges and Footer. Blocks are reordered with up/down buttons.

Out of scope: free-form drag and drop, card payments, custom domains and per-store subdomains.
