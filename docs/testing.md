# Testing

## By hand, in five minutes

Open the [preview](https://preview-3mbt--movabrik-builder.amplify.app). It runs the latest deployed version of `dev`, with its own database: nothing done there reaches production.

1. **Try the demo.** "Try the demo" on the landing page opens a store with products, without an account.
2. **Open a store of your own.** Create an account with any email and a new password, and name the store.
3. **Add a product of your own.** In Products, press "Add product" and upload a photo from the computer or the phone. Then use it in the main banner of the builder.
4. **Build it.** Describe what you sell in the builder, for example "quiero vender perfumes elegantes, estilo oscuro", then change a text by hand and save.
5. **Publish and buy.** Publish, open the public link in a private window, and place an order without signing in.
6. **Check the order.** It shows up under Orders in the first window.
7. **Check the separation.** In the private window, create a second account and store. Neither account sees the products or orders of the other.

8. **Change a forgotten password.** With an account at a real email address, sign out, press "Forgot your password?" and follow the link of the email. It works once, for one hour.

If something fails, note the step and the time: the server logs of that minute have the cause.

## Automatic

| Command | What it needs | What it proves |
|---|---|---|
| `npm run test` | Node.js | Rules, screens and the simulated data, piece by piece |
| `npm run test:e2e` | A browser for Playwright | Every screen in a real browser, on simulated data |
| `npm run test:db` | A throwaway Postgres | The server on the real migrations, and that no business can reach the data of another |
| `npm run test:live` | A browser and a throwaway Postgres | The steps above, from sign-up to order, on the real server |

`npx playwright install chromium` installs the browser, once. Docker gives the throwaway Postgres:

```bash
docker run --rm -d -p 5433:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17
TEST_DATABASE_URL=postgres://postgres@localhost:5433/postgres npm run test:db
```

In PowerShell, set the variable first: `$env:TEST_DATABASE_URL = "postgres://postgres@localhost:5433/postgres"`.

The tests create a database of their own there and drop it at the end. They replace two parts: sign-in, because only Amplify has it, and the S3 bucket. To try the real one, run the live test against a deployment instead, with `LIVE_URL` set to its address. It leaves a test account with one store and one order there, so never point it at production.

Every pull request runs all four, see [CI/CD](ci-cd.md).

## The assistant

`npm run eval:assistant` sends the real model 62 requests that owners make, in Spanish and English, and looks at the store that comes out: that what was asked changed, and that nothing else did. Run it after changing the instructions or the model. It is not part of the tests, because a model costs money and may answer differently.

```bash
AWS_PROFILE=<profile> BEDROCK_REGION=us-east-2 BEDROCK_MODEL_ID=us.amazon.nova-2-lite-v1:0 npm run eval:assistant
```

`EVAL_ONLY="Summer sale,photo first"` runs only the requests with one of those words, to repeat the ones that failed. `EVAL_OUTPUT=<file>` keeps each answer.

Results with Amazon Nova 2 Lite in `us-east-2`, 24 December 2026, one run each. After each one the instructions or the code were corrected, and requests that nobody had tried were added. The last column has only those, so it is the closest to what a new owner finds:

| Commit | All the requests | Only the new ones |
|---|---|---|
| `3055b79` | 24 of 33 | 24 of 33 |
| `b5f057d` | 40 of 46 | 10 of 13 |
| `3b9e599` | 52 of 55 | 7 of 9 |
| `b52a57c` | 58 of 62 | 4 of 7 |

These count whether the store changed as asked, not whether every word of the reply is exact.

After the last run only 9 requests were repeated, on `ae31018`: the 4 that failed and 5 like them. 5 came out right. Of the others:

- "The photo looks very big on the phone" wrote the size that the photo already had, and moved it. The code now completes a change for phones with what the layer has, and refuses it when nothing changes. The model has not been asked again since.
- "Put the prices in dollars" changed nothing, which is right, with a reply that did not say so clearly. The reply is another one now.
- "Another background for the banner, not black" still fails: in a dark palette the model chooses the second ground, which is almost black.
- "Add an empty free design" adds one with sample words and says that it is empty.

A request takes 0.8 seconds, and 3 at most. It costs 0.002 US dollars, so the 200 of a day cost 40 cents.

The numbers are lower than what the program printed, which was 41 and 61 in the second and fourth runs, because reading the answers showed passes that were not. The checks were corrected each time, but they do not replace reading.

