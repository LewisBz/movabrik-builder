# Project instructions

Movabrik Builder: an AI storefront builder for the AWS "Amplify Your Ideas" hackathon.

## Priority: AWS Amplify Gen 3

- Load the project skill `.claude/skills/aws-amplify` BEFORE any work on hosting, database, sign-in, storage, AI integration or deployment. The hackathon requires that this skill is used to build the app.
- Target Amplify Gen 3 only: `amplify.jsonc` and `aws amplifygen3`. Never mix in Gen 2 (`npx ampx`, `amplify/backend.ts`, `defineAuth`, `defineData`).
- Use the `aws-mcp` server from `.mcp.json` for AWS documentation and API calls. Run `aws amplifygen3` locally, in the project folder.
- Production deploys, deletes and `local reset` need explicit human approval.
- Record evidence of skill use in `docs/agent-toolkit.md`.

## Sources of truth

1. `docs/hackathon-requirements.md`: contest rules. They win over everything else.
2. `docs/architecture.md`: design rules and MVP scope.

## Product rules

- The AI never writes HTML, CSS or code. It returns JSON validated with Zod, limited to known blocks, asset IDs and products.
- Never commit secrets. Only the publishable backend key may reach the browser.
