# Agent Toolkit for AWS

The contest requires proof that the Amplify skill was installed through the AWS Agent Toolkit **and** used to build the app.

## What is installed

| Item | Value |
|---|---|
| Skill | `aws-amplify` (covers Amplify Gen 3) |
| Version | Declares version `3` in its metadata. It comes from the toolkit's `main` branch, so some reference files differ slightly from the `v3` that the AWS CLI distributes |
| Source | [`aws/agent-toolkit-for-aws`](https://github.com/aws/agent-toolkit-for-aws), `skills/core-skills/aws-amplify` |
| Commit | `854f7d923d2a5f61457c5df69d52f254afc3e476`, pinned in `skills-lock.json` |
| Location | `.claude/skills/aws-amplify` |
| MCP server | `aws-mcp`, in `.mcp.json` |

## Installation

Project level, already committed:

```bash
npx skills add aws/agent-toolkit-for-aws/skills --skill aws-amplify --agent claude-code --project --copy -y
```

Per developer, with the AWS CLI:

```bash
aws configure agent-toolkit
aws agent-toolkit list-installed-skills
```

Output of `aws agent-toolkit list-installed-skills --output text` on 2026-12-23, filtered to this skill, with the home path shortened to `~`:

```text
SKILLS	Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)	aws-amplify	~/.agents\skills\aws-amplify\SKILL.md
SKILLS	Claude Code	aws-amplify	~/.claude/skills\aws-amplify\SKILL.md
SKILLS	Cursor	aws-amplify	~/.cursor/skills\aws-amplify\SKILL.md
SKILLS	Pi	aws-amplify	~/.pi/agent/skills\aws-amplify\SKILL.md
```

Checked again on 2026-12-24 against the two official guides, [Set up AWS credentials for AI tools](https://docs.aws.amazon.com/agent-toolkit/latest/setup.md) and [Deploy with AI coding agents](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md): AWS CLI, uv, sign-in, skill, MCP server, and the AWS rules in [`CLAUDE.md`](../CLAUDE.md).

## First deployment

Made on 2026-12-24 by an AI agent that loaded the `aws-amplify` skill and followed its `getting-started.md`, `deployment-deploy.md` and `backend-deploy.md`. Account data is left out.

```text
$ aws --version
aws-cli/2.43.5 Python/3.14.10 Windows/11 script-exe/AMD64

$ aws amplifygen3 deploy -e preview
DeploymentID c4t278j37d created in Environment preview!
  OK Migrations applied in 21s (1 applied)
  OK Built in 32s
  OK Deployed in 8.7s
  OK Deployment succeeded! (1m 05s)

$ aws amplifygen3 env get --env preview
Environment: preview
App:         movabrik-builder
URL:         https://preview-3mbt--movabrik-builder.amplify.app
Active deployment:
  ID:        c4t278j37d
  Status:    SUCCEEDED
```

## MCP server

Requires [uv](https://docs.astral.sh/uv/) and AWS credentials. `.mcp.json` uses the AWS profile `Amplify-Your-Ideas`. To use another one, set `AWS_MCP_PROXY_PROFILES` before opening the agent.

## Evidence of use

Add a row, with a screenshot or commit, each time the skill guides a build step.

| Date | Step | Evidence |
|---|---|---|
| 2026-12-24 | Connected Amazon Bedrock to `preview` only with `integration connect bedrock`, pinned to one model, following `integration-overview.md` and `integration-aws.md`. The app gets no key: its role can call that model and no other | [Amazon Bedrock](#amazon-bedrock) |
| 2026-12-24 | Called the model from the server with the packages and the credential chain of `integration-aws.md`, with a limit for each day, and measured its answers to 62 requests | `src/server/modules/generation/model-assistant.ts`, `evals/assistant.eval.ts`, [Results](testing.md#the-assistant) |
| 2026-12-24 | Created a private bucket and connected it to `preview` with `integration connect s3`, and stored the photos of the merchants in it, following `integration-overview.md`, `integration-aws.md` and `firewall.md` (body limit) | `src/server/modules/photos`, `migrations/20261224235500_add_photos.sql`, [Photos](architecture.md#photos) |
| 2026-12-23 | Mapped the planned architecture to Gen 3 building blocks | `docs/architecture.md` |
| 2026-12-24 | Chose a Next.js version the Gen 3 adapter supports and left Cache Components off, following `getting-started.md` | `package.json`, `next.config.ts` |
| 2026-12-24 | Designed the public store's caching with `isr-cache.md`: one tag per store, a 5-minute limit and no per-visitor data in a shared response | `src/app/s/[slug]/page.tsx`, `src/contract/cache.ts` |
| 2026-12-24 | Designed the data model, permissions, AI flow and free plan limits from the skill's backend, integration and runtime references | `docs/superpowers/specs/2026-12-24-store-builder-design.md` |
| 2026-12-24 | Added the backend with `aws amplifygen3 local init --type fullstack`, following `backend-start.md` | `amplify.jsonc` |
| 2026-12-24 | Wrote the first migration with `backend-migrations-create.md`: tables in `public`, an index per foreign key, row level security on and no grants to browsers | `migrations/` |
| 2026-12-24 | Connected server code to the database and to sign-in with `backend-database-connect.md` and `backend-auth-signin.md`, keeping the session in an HTTP-only cookie | `src/server/shared/pool.ts`, `src/server/modules/identity` |
| 2026-12-24 | Chose Amplify's own Git deploys over a deploy workflow, and one deploy per merge to save free plan compute, following `deployment-ci-cd.md` and `core-git.md` | `docs/ci-cd.md` |
| 2026-12-24 | Separated businesses with forced row level security, after `backend-database-cloud.md` and `backend-auth-policies.md` showed that the app connects as `amplify_admin`, which owns the tables and cannot switch roles | `migrations/20261224151500_add_organizations.sql`, [Many businesses, one database](architecture.md#many-businesses-one-database) |
| 2026-12-24 | Checked on `preview` that `amplify_admin` skips row level security, as `backend-database-cloud.md` warns, and made the database tests run without the policies too | `src/server/gateway/create-gateway.db.test.ts`, [Many businesses, one database](architecture.md#many-businesses-one-database) |
| 2026-12-24 | Connected the repository with `app edit --git` and limited `preview` to `dev`, following `core-git.md` and `core-env.md`. The merge of pull request 15 deployed by itself (`n3lcfz0w32`) and applied both migrations | `docs/ci-cd.md` |
| 2026-12-24 | First deployment with a database and sign-in, `aws amplifygen3 deploy` to `preview` | [First deployment](#first-deployment) |
| 2026-12-24 | Frontend: read `SKILL.md`, `getting-started.md`, `backend-start.md`, `backend-sdk-auth.md` and `isr-cache.md` before planning the screens, the sign-in flow and the data layer | `src/contract`, `src/features/gateway` |
| 2026-12-24 | Frontend: took the public address of the site from the variable Amplify provides, after `core-env.md`, `core-var.md` and `domains.md` | `src/config/site.ts` |
| 2026-12-24 | Frontend: loaded the skill to fix links that reloaded the whole page on Amplify Hosting, following `isr-cache.md` and `core-routes.md` | [Page navigation](#page-navigation-on-amplify-hosting) |
| 2026-12-24 | Added the page where a reset link ends, in both languages, following `backend-auth-signup-email.md` and `backend-sdk-auth.md` | `src/features/auth/reset-password-form.tsx`, `src/server/modules/identity` |
| 2026-12-25 | Frontend: found on `preview` that the photos of the merchants did not show. `/media/photo-…` answered 200 and `/_next/image` 403, "Error loading source image". `troubleshooting-errors.md` explains that Amplify's own optimizer fetches the source, so these photos now go straight to the visitor ([pull request 28](https://github.com/LewisBz/movabrik-builder/pull/28)) | `src/features/assets/asset-image.tsx` |

### Amazon Bedrock

The integration `assistant_ai` gives the server two variables in `preview`: `BEDROCK_REGION` (`us-east-2`) and `BEDROCK_MODEL_ID` (`us.amazon.nova-2-lite-v1:0`, the inference profile of Amazon Nova 2 Lite). Production has neither. A test call from the AWS CLI answered in 392 ms and used 54 tokens.

On 25 December 2026 the app on `preview` answered with its own role: it made a store from a description in 2.7 seconds and changed a title in 1.5, and the log had three "assistant answered" lines, of 640 to 2,004 ms in the model.

The model is part of the connection. To use another one, make a new integration and disconnect this one.

### Screenshots

Pictures live in `docs/evidence/agent-toolkit/`, named `<area>-<number>-<what it shows>.png`. Before adding one, check that it shows no email, account ID, key or token: this repository is public.

| Picture | What it shows |
|---|---|
| ![The aws-amplify skill folder in this repository](evidence/agent-toolkit/frontend-01-skill-installed.png) | The `aws-amplify` skill installed in the repository, added from the AWS Agent Toolkit |
| ![The skills lock file](evidence/agent-toolkit/frontend-02-skill-lock.png) | `skills-lock.json`: the source is `aws/agent-toolkit-for-aws`, pinned to one commit |
| ![The landing page on its amplify.app address, in Spanish](evidence/agent-toolkit/frontend-03-live-app.png) | The app on Amplify Hosting, after the navigation fix below |

### Page navigation on Amplify Hosting

The skill was loaded in Claude Code on 2026-12-24 at 18:32 UTC for this problem.

**Problem.** On the deployed site, every link in the dashboard loaded the whole document again and asked for the session and the store again. A link asks for navigation data (`RSC: 1`), and the answer was the HTML page:

```text
GET /products              200  text/html
GET /products  + RSC: 1    200  text/html      <- should be text/x-component
```

**Cause.** The build output has both `static/products.html` and `static/products.rsc.html`, but a page with no revalidation time is served by path alone, so the second file is never used.

**Fix.** `isr-cache.md` says that the app answers pages with a revalidation time and that the edge keeps them for `s-maxage` seconds. The three page groups now set one day, and `src/app/navigation-data.test.ts` keeps it that way.

**Check.** The bundle made by `npx @aws-amplifygen3/adapter-nextjs`, opened in a browser before the deploy:

```text
GET /products              Cache-Control: s-maxage=86400, stale-while-revalidate=31449600
                           Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch

Orders -> Products -> Builder -> Products: the same document in all four steps
```

Then the deployed site, on 2026-12-24 after [pull request 19](https://github.com/LewisBz/movabrik-builder/pull/19):

```text
/builder   200  text/x-component
/orders    200  text/x-component
/products  200  text/x-component

The same document after four links
```
