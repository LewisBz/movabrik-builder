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
| 2026-12-23 | Mapped the planned architecture to Gen 3 building blocks | `docs/architecture.md` |
| 2026-12-24 | Chose a Next.js version the Gen 3 adapter supports and left Cache Components off, following `getting-started.md` | `package.json`, `next.config.ts` |
| 2026-12-24 | Designed the public store's caching with `isr-cache.md`: one tag per store, a 5-minute limit and no per-visitor data in a shared response | `src/app/s/[slug]/page.tsx`, `src/contract/cache.ts` |
| 2026-12-24 | Designed the data model, permissions, AI flow and free plan limits from the skill's backend, integration and runtime references | `docs/superpowers/specs/2026-12-24-store-builder-design.md` |
| 2026-12-24 | Added the backend with `aws amplifygen3 local init --type fullstack`, following `backend-start.md` | `amplify.jsonc` |
| 2026-12-24 | Wrote the first migration with `backend-migrations-create.md`: tables in `public`, an index per foreign key, row level security on and no grants to browsers | `migrations/` |
| 2026-12-24 | Connected server code to the database and to sign-in with `backend-database-connect.md` and `backend-auth-signin.md`, keeping the session in an HTTP-only cookie | `src/server/shared/pool.ts`, `src/server/modules/identity` |
| 2026-12-24 | Chose Amplify's own Git deploys over a deploy workflow, and one deploy per merge to save free plan compute, following `deployment-ci-cd.md` and `core-git.md` | `docs/ci-cd.md` |
| 2026-12-24 | Separated businesses with forced row level security, after `backend-database-cloud.md` and `backend-auth-policies.md` showed that the app connects as `amplify_admin`, which owns the tables and cannot switch roles | `migrations/20261224151500_add_organizations.sql`, [Many businesses, one database](architecture.md#many-businesses-one-database) |
| 2026-12-24 | Connected the repository with `app edit --git` and limited `preview` to `dev`, following `core-git.md` and `core-env.md`. The merge of pull request 15 deployed by itself (`n3lcfz0w32`) and applied both migrations | `docs/ci-cd.md` |
| 2026-12-24 | First deployment with a database and sign-in, `aws amplifygen3 deploy` to `preview` | [First deployment](#first-deployment) |
