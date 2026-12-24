import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const ESENCIA = "/s/casa-esencia";
const URBANO = "/s/hilo-urbano";
const NIDO = "/s/nido-hogar";
const UNAVAILABLE = "This store is not available";
const STORAGE_KEY = "storefront-builder.mock-state";

// Purchase prices that must never reach a visitor: the cost of every supplier item in the fixtures.
const SUPPLIER_COSTS = [92000, 71000, 118000, 58000, 96000, 135000, 64000, 124000, 45000, 105000, 620000, 88000];
const PRIVATE_KEYS = ["supplierRef", '"cost"', '"margin"', "SUP-000"];

function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("published store page", () => {
  test("Casa Esencia renders its published store with products and text", async ({ page }) => {
    const response = await page.goto(ESENCIA);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "Fragrances that define you" })).toBeVisible();
    await expect(page.getByText("Our perfumes")).toBeVisible();
    await expect(page.getByText("Amber oud 50 ml")).toBeVisible();
  });

  test("Hilo Urbano shows its published version, never the draft", async ({ page }) => {
    await page.goto(URBANO);
    await expect(page.getByRole("heading", { level: 1, name: "Everyday style, made to last" })).toBeVisible();
    await expect(page.getByText("Night looks for the city")).toHaveCount(0);
  });

  test("Nido Hogar was never published, so it is not available", async ({ page }) => {
    await page.goto(NIDO);
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
    await expect(page.getByText("A warm, functional home")).toHaveCount(0);
  });

  test("the store HTML works without JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(ESENCIA);
    await expect(page.getByRole("heading", { level: 1, name: "Fragrances that define you" })).toBeVisible();
    await expect(page.getByText("Amber oud 50 ml")).toBeVisible();
    await context.close();
  });

  test("an unknown slug answers 200 with noindex, and the message appears after the browser check", async ({ page }) => {
    const response = await page.goto("/s/no-such-store");
    expect(response?.status()).toBe(200);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
  });

  test("the same unavailable message for unknown and unpublished stores", async ({ page }) => {
    await page.goto("/s/no-such-store");
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
    await page.goto(NIDO);
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
  });

  test("sets the title, description, Open Graph image and canonical link", async ({ page }) => {
    await page.goto(ESENCIA);
    await expect(page).toHaveTitle("Casa Esencia");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/s\/casa-esencia$/);
    const image = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(image).toMatch(/^https?:\/\/.+\/assets\/perfume-light-01\.webp$/);
  });

  test("the response is shared, sets no cookies and keeps a five-minute safety cache", async ({ request }) => {
    const response = await request.get(ESENCIA);
    expect(response.headers()["set-cookie"]).toBeUndefined();
    expect(response.headers()["cache-control"] ?? "").toMatch(/s-maxage=300/);
  });

  test("the HTML and the data sent to the browser contain no cost, margin or supplier reference", async ({ request }) => {
    for (const path of [ESENCIA, URBANO, NIDO]) {
      const body = await (await request.get(path)).text();
      for (const key of PRIVATE_KEYS) expect(body, `${path} contains ${key}`).not.toContain(key);
      for (const cost of SUPPLIER_COSTS) expect(body, `${path} contains cost ${cost}`).not.toContain(String(cost));
    }
  });

  test("publishing in another tab updates an open store tab", async ({ context, page }) => {
    await page.goto(ESENCIA);
    await expect(page.getByRole("heading", { level: 1, name: "Fragrances that define you" })).toBeVisible();

    const other = await context.newPage();
    await other.goto("/s/no-such-store");
    // The browser writes its state on its first call, a little after the first answer.
    await expect.poll(() => other.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).not.toBeNull();
    await other.evaluate((key) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      const revision = state.revisions.find((rev: { id: string }) => rev.id === "rev-esencia-2");
      const hero = revision.snapshot.sections.find((section: { type: string }) => section.type === "HeroBanner");
      hero.props.headline = "Changed in another tab";
      window.localStorage.setItem(key, JSON.stringify(state));
    }, STORAGE_KEY);

    await expect(page.getByRole("heading", { level: 1, name: "Changed in another tab" })).toBeVisible();
    await other.close();
  });

  test("no visible overflow at 320px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const path of [ESENCIA, URBANO]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });

  test("passes axe without serious or critical violations in the stores and unavailable states", async ({ page }) => {
    for (const path of [ESENCIA, URBANO, "/s/no-such-store"]) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(blocking, path).toEqual([]);
    }
  });

  test("a blocked localStorage falls back to memory and the pages still answer", async ({ page }) => {
    // Test-only switch: while it is set, reading the browser state throws, as a blocked storage does.
    await page.addInitScript(() => {
      (window as unknown as { __failStorage: boolean }).__failStorage = true;
      const original = Storage.prototype.getItem;
      Storage.prototype.getItem = function getItem(this: Storage, key: string) {
        if ((window as unknown as { __failStorage: boolean }).__failStorage && key === "storefront-builder.mock-state") {
          throw new Error("storage blocked");
        }
        return original.call(this, key);
      };
    });
    await page.goto(ESENCIA);
    await expect(page.getByRole("heading", { level: 1, name: "Fragrances that define you" })).toBeVisible();
    await page.goto("/s/no-such-store");
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
  });

  test("logs no console errors on a store page or an unavailable page", async ({ page }) => {
    const errors = consoleErrors(page);
    await page.goto(ESENCIA);
    await expect(page.getByText("Amber oud 50 ml")).toBeVisible();
    await page.goto("/s/no-such-store");
    await expect(page.getByRole("heading", { level: 1, name: UNAVAILABLE })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
