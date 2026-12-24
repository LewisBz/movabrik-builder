---
name: verify
description: Check a Movabrik Builder change by running the real app and trying to break it, as a merchant and as a buyer. Use before calling a change to behavior or screens done. Not for docs, comments or tests alone.
---

# Verify a change in Movabrik Builder

Run everything from the repository root, in Bash (Git Bash on Windows). Check what the change touches, once. Nothing here uses AWS: never verify against `preview` or production unless asked.

## 1. Choose how to run it

| The change touches | Run | Data |
|---|---|---|
| Only screens, texts or styles | `npm run dev`, on port 3000 | Simulated, in the browser |
| `src/server`, `migrations`, sign-in, publishing, orders or anything that saves data | The real server, below | A throwaway Postgres |

The real server needs three things. Run the second and the last command in the background:

```bash
docker run --rm -d --name movabrik-verify -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17

PORT=3301 TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres node e2e-live/stand-in-backend.mjs

export AMPLIFY_BACKEND_URL=http://127.0.0.1:3301 AMPLIFY_BACKEND_PUBLISHABLE_KEY=stand-in
npm run build && npm run start -- --port 3300
```

- **Set both variables for the build too.** The build decides where the data comes from. Without them it uses simulated data and looks fine. To be sure, `curl -s -o /dev/null -w '%{http_code}' localhost:3300/s/nope` must print 404; 200 means simulated data.
- The stand-in replaces only the sign-in of Amplify. It applies the real migrations to a new database and drops it when it stops. Restarting it deletes the accounts.
- Build again after each change: `npm run start` serves the last build.
- `npm run dev` writes an `AGENTS.md` at the root. It is not part of your change: do not commit it.

## 2. Use it like a person

As a merchant: `/signup` with any email, name the store, describe it in the builder, change something by hand, publish. As a buyer, in another browser context: open `/s/<slug>`, order, and check that the order reaches the merchant.

Drive it with the browser tools you have. Without them, write a short script outside the repository that uses `@playwright/test`. `chromium.launch({ channel: "chrome" })` uses the installed Chrome. `e2e-live/journey.spec.ts` has the labels of the whole journey. Take a screenshot and look at it. Any error in the browser console is a failure, except the 404 of a store that is not published.

## 3. Try to break it

Pick what fits the change:

- **Data of a business:** a second merchant asks for the orders, customers and products of the first through `/api/gateway/<operation>`. The answer must be `NOT_FOUND`, and `UNAUTHENTICATED` when signed out.
- **What the AI returns:** odd, huge or hostile prompts. The store must keep working, and only known blocks, assets and products may appear.
- **Orders:** double click, two tabs, a product that changed price or was removed meanwhile. The cost of a product never reaches the public page.
- **Publishing:** a change shows on the public page at once, and an unpublished store answers 404.
- **Screens:** 320 px wide, English and Spanish, keyboard only, reduced motion, reload halfway.

## 4. Run the checks and clean up

Run once what covers the change, then stop what you started and `docker stop movabrik-verify`:

```bash
npm run lint && npm run typecheck && npm run test
TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres npm run test:db     # server or migrations
TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres npm run test:live   # sign-up to order; needs 3300 and 3301 free
npm run test:e2e -- e2e/<file>.spec.ts                                            # the screens you changed
```

Every pull request runs all of them, so the full browser suite can wait for CI.

## 5. Report

Say what you ran and what it showed, with the screenshot for screens. If something did not build or start, give the error. List what you could not check, such as the real Amplify sign-in.
