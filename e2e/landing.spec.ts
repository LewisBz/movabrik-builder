import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./fixtures";

function trackErrors(page: import("@playwright/test").Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test("from the landing to the editor with one click on the demo", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");

  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();

  await expect(page).toHaveURL("/builder");
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await expect(page.getByText("Only this browser can open this demo. An account starts with a new store.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the demo button cannot start a second store and continues an open demo", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: "Try the demo" }).dblclick();
  await expect(page).toHaveURL("/builder");

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Continue editing" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Try the demo" })).toHaveCount(0);
});

// Reading whether a session is open must not bring the validation code with it.
test("an idle landing downloads no validation code, with and without an open demo", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".js")) scripts.push(response.text().catch(() => ""));
  });
  const validationScripts = async () => (await Promise.all(scripts)).filter((body) => body.includes("invalid_type")).length;

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(await validationScripts()).toBe(0);

  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL("/builder");
  // The builder does use it, which proves the check above can see it.
  expect(await validationScripts()).toBeGreaterThan(0);

  // The link to the builder is prefetched, code included. Without the prefetch only the session read is left.
  await page.route(/[?&]_rsc=/, (route) => route.abort());
  scripts.length = 0;
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Continue editing" }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(await validationScripts()).toBe(0);
});

test("the whole landing can be used with the keyboard, and focus never enters the example preview", async ({ page }) => {
  await page.goto("/");
  // The demo button is disabled until the session is read, and a disabled button is skipped by Tab.
  await expect(page.getByRole("main").getByRole("button", { name: "Try the demo" })).toBeEnabled();
  await page.keyboard.press("Tab");

  let reachedDemo = false;
  for (let step = 0; step < 60; step++) {
    const inside = await page.evaluate(() => document.activeElement?.closest("[inert]") != null);
    expect(inside, "focus must not enter the inert preview").toBe(false);
    const label = await page.evaluate(() => document.activeElement?.textContent ?? "");
    if (label.includes("Try the demo")) {
      reachedDemo = true;
      break;
    }
    await page.keyboard.press("Tab");
  }
  expect(reachedDemo).toBe(true);

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/builder");
});

test("the hero and the demo button fit without scrolling at 375x667 and 1280x720", async ({ page }) => {
  for (const viewport of [
    { width: 375, height: 667 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const button = page.getByRole("main").getByRole("button", { name: "Try the demo" });
    await expect(button).toBeInViewport();
    await expect(page.getByText("No sign-up needed")).toBeInViewport();
  }
});

test("the landing has no overflow at 320 pixels wide", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  const widths = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(widths.scroll).toBeLessThanOrEqual(widths.client);
});

test("the landing has no serious or critical accessibility violations", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
  expect(blocking.map((violation) => violation.id)).toEqual([]);
});
