import { defineConfig, devices } from "@playwright/test";

// The journey on the real server. With LIVE_URL it runs against that deployment. Without it, the app is built and
// started here against TEST_DATABASE_URL, with a stand-in for the sign-in of Amplify and for S3.
const liveUrl = process.env.LIVE_URL;
const port = 3300;
const backendUrl = "http://127.0.0.1:3301";

export default defineConfig({
  testDir: "./e2e-live",
  forbidOnly: !!process.env.CI,
  // A deployment that nobody used for a while needs some seconds to wake its database.
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: { ...devices["Desktop Chrome"], baseURL: liveUrl ?? `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: liveUrl
    ? undefined
    : [
        {
          command: "node e2e-live/stand-in-backend.mjs",
          url: `${backendUrl}/health`,
          env: { PORT: "3301" },
          // Time to drop its database.
          gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
        },
        {
          command: `npm run build && npm run start -- --port ${port}`,
          url: `http://localhost:${port}`,
          timeout: 240_000,
          env: {
            AMPLIFY_BACKEND_URL: backendUrl,
            AMPLIFY_BACKEND_PUBLISHABLE_KEY: "stand-in",
            BUCKET_NAME: "media-bucket",
            BUCKET_REGION: "us-east-2",
            // Read by the AWS SDK itself.
            AWS_ENDPOINT_URL_S3: backendUrl,
            AWS_ACCESS_KEY_ID: "stand-in",
            AWS_SECRET_ACCESS_KEY: "stand-in",
          },
        },
      ],
});
