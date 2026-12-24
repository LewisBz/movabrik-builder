import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";

// Set PLAYWRIGHT_PORT to test a server that is already running somewhere else.
const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = `http://localhost:${port}`;

// Chromium only by default and in CI. Set PLAYWRIGHT_BROWSERS=chromium,firefox,webkit to run the others too.
const BROWSERS = {
  chromium: { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  firefox: { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  webkit: { name: "webkit", use: { ...devices["Desktop Safari"] } },
} as const;

type BrowserName = keyof typeof BROWSERS;

function selectedBrowsers(value: string | undefined): BrowserName[] {
  if (!value) return ["chromium"];
  const names = value.split(",").map((name) => name.trim());
  const unknown = names.filter((name) => !(name in BROWSERS));
  if (unknown.length > 0) throw new Error(`Unknown browser in PLAYWRIGHT_BROWSERS: ${unknown.join(", ")}`);
  return names as BrowserName[];
}

const config: PlaywrightTestConfig = {
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: selectedBrowsers(process.env.PLAYWRIGHT_BROWSERS).map((browser) => BROWSERS[browser]),
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { SHOW_UI_SAMPLES: "1" },
  },
};

export default defineConfig(config);
