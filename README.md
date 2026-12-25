# Movabrik Builder

> Entry for the AWS **Amplify Your Ideas** hackathon, category `#commercial-potential`.

**From an idea to a store that sells, without anything breaking.**

Describe what you want to sell and get a complete online store. The AI never writes HTML or CSS: it fills in a strictly validated JSON document that maps to pre-built, responsive blocks, so the store cannot break.

![The builder: a request in Spanish, the change it made, the profit of each product and the store beside it](docs/images/builder.webp)

1. **Describe** what you sell, in English or Spanish.
2. **Adjust** texts, colours, fonts and sections. Every change is a version, and one click goes back.
3. **Publish** and share the link. Orders arrive with their profit, paid on delivery and confirmed by WhatsApp.

![The products with their cost, price, profit and margin](docs/images/products.webp)

## Status

The landing page, sign-up, demo, builder, versions, publishing, public stores and cash-on-delivery orders work, in English and Spanish, on any screen from 320 px. Each business has its data apart from the others, in one database. There is no production yet, only a [preview](https://preview-3mbt--movabrik-builder.amplify.app), where the assistant uses Amazon Bedrock. Without Bedrock, as on a computer, it understands a few requests by their words.

## Run locally

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev        # development server at http://localhost:3000, on simulated data
npm run lint       # ESLint
npm run typecheck  # TypeScript, strict mode
npm run test       # unit tests (Vitest)
npm run test:db    # server tests on a throwaway Postgres, see docs/testing.md
npm run build      # production build
npm run test:e2e   # end-to-end tests (Playwright); run `npx playwright install chromium` once
npm run test:live  # sign-up to order on the real server, see docs/testing.md
```

With Docker and the AWS CLI, `aws amplifygen3 local run` starts the app with its own local database and sign-in.

## Stack

Next.js (App Router, TypeScript), Tailwind CSS and Zod on AWS Amplify Gen 3 with its PostgreSQL backend. Amazon Bedrock turns what the owner asks for into changes of a closed list.

## Agent tooling

The repository includes the `aws-amplify` skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws) and the AWS MCP Server configuration. Setup and installation evidence: [docs/agent-toolkit.md](docs/agent-toolkit.md).

## Documentation

- [Hackathon requirements](docs/hackathon-requirements.md)
- [Architecture](docs/architecture.md)
- [Frontend: devices, speed and languages](docs/frontend.md)
- [Testing](docs/testing.md)
- [Agent toolkit setup](docs/agent-toolkit.md)
- [CI/CD, branches and releases](docs/ci-cd.md)

## Third-party content

`.claude/skills/aws-amplify` is copyright Amazon.com, Inc. or its affiliates, under the Apache License 2.0. Its `LICENSE` and `NOTICE` are in that folder.

## License

[Apache License 2.0](LICENSE)
