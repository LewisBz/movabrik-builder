# CI/CD

GitHub Actions checks the code. AWS Amplify Gen 3 deploys it. No AWS key is stored in GitHub.

| Event | GitHub Actions | Amplify |
|---|---|---|
| Pull request, any branch | Lint, types, unit tests, database tests, build, browser tests and the full journey on a real database | Nothing |
| Merge into `dev` | The same checks | Deploys to `preview` |
| Merge into `main` | The same checks | Deploys to `production` |

`main` only changes through a pull request whose `CI` check passed, so nothing reaches production untested. Merging into `main` is the human approval of a production deploy.

## Branches and commits

- Branches are named `<type>/<person>/<topic>`, with the person's GitHub name in lower case, for example `feature/lewisbz/store-data`. Types: `feature`, `fix`, `chore`, `docs`.
- Work goes into `dev` by pull request. A pull request from `dev` into `main` releases it.
- Commits carry the name of the person responsible for them. AI assistants are not added as co-authors.

## The checks

The workflow is [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). Its last job, `CI`, passes only when every other job did, and it is the only check the rules require. A new job has to be added to its `needs`.

When a browser test fails, the run keeps a Playwright report for 7 days as an artifact.

## The rules of `main`

They are in [`.github/rulesets/main.json`](../.github/rulesets/main.json): no direct pushes, no force pushes, no deletion, resolved review conversations and a passing `CI` check. No approval is required, because the team is two people. To require one, set `required_approving_review_count` to 1.

GitHub does not read that file by itself. After a change, update the ruleset under **Settings > Rules > Rulesets**, or delete it there and choose **New ruleset > Import a ruleset**.

## Connecting Amplify

Done once, on a computer signed in to the AWS account, in the project folder and with the AWS CLI profile of the project:

```bash
aws amplifygen3 app list                     # checks the credentials
aws amplifygen3 deploy                       # creates the app and its backend, and deploys to preview
aws amplifygen3 app edit --git https://github.com/LewisBz/movabrik-builder --git-branch main
aws amplifygen3 env edit --env preview --git-branch dev --deploy-on-push enable --deploy-on-pull-request disable
aws amplifygen3 env get --env preview        # shows the tracked branch and the triggers
```

The third command asks to install the Amplify GitHub App on the repository the first time, and prints the link.

Connecting makes `preview` deploy every branch and every pull request, twice per commit. The fourth command limits it to `dev`, because builds count against the monthly compute of the free plan.

## When something goes wrong

- **A bad release:** `aws amplifygen3 rollback -e production` serves the previous deployment. It does not undo database migrations: fix those forward with a new one.
- **A failed deploy:** the previous version stays online. The build log is in the Amplify console, linked from the check on the commit.
