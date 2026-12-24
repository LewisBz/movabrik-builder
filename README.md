# Movabrik Builder

> Entry for the AWS **Amplify Your Ideas** hackathon, category `#commercial-potential`.

**From an idea to a store that sells, without anything breaking.**

Describe what you want to sell and get a complete online store. The AI never writes HTML or CSS: it fills in a strictly validated JSON document that maps to pre-built, responsive blocks, so the store cannot break.

## Status

Frontend foundations are in place: a Next.js app with a home page, not-found and error pages, and the test setup. The app runs on mock data. **There is no backend or deployment yet.**

## Run locally

Requires Node.js 22.12 or later.

```bash
npm install
npm run dev        # development server at http://localhost:3000
npm run lint       # ESLint
npm run typecheck  # TypeScript, strict mode
npm run test       # unit tests (Vitest)
npm run build      # production build
npm run test:e2e   # end-to-end tests (Playwright); run `npx playwright install chromium` once
```

## Planned stack

Next.js (App Router, TypeScript), Tailwind CSS and Zod on AWS Amplify Gen 3, with Amazon Bedrock for prompt-to-JSON.

## Agent tooling

The repository includes the `aws-amplify` skill from the [Agent Toolkit for AWS](https://github.com/aws/agent-toolkit-for-aws) and the AWS MCP Server configuration. Setup and installation evidence: [docs/agent-toolkit.md](docs/agent-toolkit.md).

## Documentation

- [Hackathon requirements](docs/hackathon-requirements.md)
- [Architecture and MVP scope](docs/architecture.md)
- [Agent toolkit setup](docs/agent-toolkit.md)
- [CI/CD, branches and releases](docs/ci-cd.md)

## Third-party content

`.claude/skills/aws-amplify` is copyright Amazon.com, Inc. or its affiliates, under the Apache License 2.0. Its `LICENSE` and `NOTICE` are in that folder.

## License

[Apache License 2.0](LICENSE)
