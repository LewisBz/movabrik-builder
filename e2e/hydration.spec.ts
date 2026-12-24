import { expect, test, waitForHydration, type Page } from "./fixtures";

// The forms are drawn by the server, so a visitor on a slow connection can type, and even press Enter, before the
// scripts arrive. Nothing typed may be lost and nothing typed may leak into the address.
// Run with PLAYWRIGHT_BROWSERS=chromium,webkit to check Safari's engine too.
test.use({ hydrationWait: false });

async function holdScripts(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/*.js", async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

// Reading the session re-renders the forms after they hydrate, which is when a lost value would be wiped.
async function settle(page: Page) {
  await waitForHydration(page);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1_000);
}

test("sign-in keeps what was typed before the page became interactive", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/login", { waitUntil: "commit" });
  await page.getByLabel("Email").fill("owner.esencia@example.test");
  await page.getByLabel("Password").fill("mock-password-1");

  release();
  await settle(page);

  await expect(page.getByLabel("Email")).toHaveValue("owner.esencia@example.test");
  await expect(page.getByLabel("Password")).toHaveValue("mock-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/builder$/);
});

test("sign-up keeps what was typed before the page became interactive", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/signup", { waitUntil: "commit" });
  await page.getByLabel("Email").fill("early@example.com");
  await page.getByLabel("Password").fill("correct-horse-1");

  release();
  await settle(page);

  await expect(page.getByLabel("Email")).toHaveValue("early@example.com");
  await expect(page.getByLabel("Password")).toHaveValue("correct-horse-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/create-store$/);
});

test("password reset keeps what was typed before the page became interactive", async ({ page }) => {
  const release = await holdScripts(page);
  await page.goto("/forgot-password", { waitUntil: "commit" });
  await page.getByLabel("Email").fill("early@example.com");

  release();
  await settle(page);

  await expect(page.getByLabel("Email")).toHaveValue("early@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If an account exists for that email")).toBeVisible();
});

for (const path of ["/login", "/signup", "/forgot-password"]) {
  test(`pressing Enter before ${path} is interactive sends nothing into the address`, async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto(path, { waitUntil: "commit" });
    await page.getByLabel("Email").fill("early@example.com");
    await page.getByLabel("Email").press("Enter");

    await expect(page).toHaveURL(new RegExp(`${path}$`));
    release();
    await settle(page);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByLabel("Email")).toBeVisible();
  });
}
