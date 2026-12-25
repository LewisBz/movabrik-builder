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

`npm run eval:assistant` sends the real model 33 requests that owners make, in Spanish and English, and looks at the store that comes out: that what was asked changed, and that nothing else did. Run it after changing the instructions or the model. It is not part of the tests, because a model costs money and may answer differently.

```bash
AWS_PROFILE=<profile> BEDROCK_REGION=us-east-2 BEDROCK_MODEL_ID=us.amazon.nova-2-lite-v1:0 npm run eval:assistant
```

