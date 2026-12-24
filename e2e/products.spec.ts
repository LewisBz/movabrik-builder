import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const STATE_KEY = "storefront-builder.mock-state";
const EMAIL = "marta@example.com";
const PASSWORD = "correct-horse-1";

// Rows are located by their table element: a phone lays the table out as a grid, which can hide its table role.
const products = (page: Page) => page.locator("table[aria-label=\"Products\"]");
const rowOf = (page: Page, title: string) => products(page).locator("tbody tr").filter({ hasText: title });
const editButton = (page: Page, title: string) => page.getByRole("button", { name: new RegExp(`Edit price of ${title}$`) });
const priceField = (page: Page) => page.getByLabel("Price in COP", { exact: true });
const search = (page: Page) => page.getByRole("searchbox", { name: "Search", exact: true });
const sortBy = (page: Page) => page.getByLabel("Sort by", { exact: true });
const attention = (page: Page) => page.getByLabel("Needs attention", { exact: true });
const showing = (page: Page) => page.getByText(/^Showing \d+ of \d+ products?$/);

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

// The demo store is the merchant's own: its twelve supplier products, none of them published yet.
async function openDemoProducts(page: Page) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Products" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
  await expect(products(page)).toBeVisible();
}

async function publishDemo(page: Page) {
  await page.goto("/builder");
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
  const live = page.getByRole("dialog", { name: "Your store is live" });
  await expect(live).toBeVisible();
  const address = await live.getByLabel("Store address").inputValue();
  await live.getByRole("button", { name: "Done" }).click();
  return new URL(address).pathname;
}

test.describe("products", () => {
  test("a new account with no products imports the supplier catalogue from the empty state", async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto("/signup");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL("/create-store");
    await page.getByLabel("Store name").fill("Casa Marta");
    await page.getByRole("button", { name: "Create store" }).click();
    await expect(page).toHaveURL("/builder");

    // Empty the catalogue, as a store that never received one would have it.
    await page.evaluate((key) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      state.products = [];
      window.localStorage.setItem(key, JSON.stringify(state));
    }, STATE_KEY);
    await page.goto("/products");
    await expect(page.getByRole("heading", { level: 2, name: "No products in this store yet" })).toBeVisible();

    await page.getByRole("button", { name: "Import supplier catalogue" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Added 12 products" })).toBeVisible();
    await expect(page.getByText("Showing 12 of 12 products")).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("a price edited in the table reaches the summary and a public tab that is already open", async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await openDemoProducts(page);
    const address = await publishDemo(page);

    const publicPage = await context.newPage();
    await publicPage.goto(address);
    await expect(publicPage.getByRole("main")).toContainText("147,200");

    await page.goto("/products");
    await expect(products(page)).toBeVisible();
    await editButton(page, "Amber oud 50 ml").click();
    await priceField(page).fill("120.000");
    await expect(page.getByRole("group", { name: "Edit price of Amber oud 50 ml" })).toContainText("23.3%");
    await page.keyboard.press("Enter");

    const row = rowOf(page, "Amber oud 50 ml");
    await expect(row).toContainText("120,000");
    await expect(row).toContainText("28,000");
    await expect(row).toContainText("23.3%");
    await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Price saved");

    await expect.poll(() => publicPage.getByRole("main").innerText()).toContain("120,000");
    expect(errors).toEqual([]);
  });

  test("keyboard only: Enter opens the editor, a loss is pointed out, Escape cancels and focus returns", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoProducts(page);

    const button = editButton(page, "Amber oud 50 ml");
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(priceField(page)).toBeFocused();

    await priceField(page).fill("50.000");
    await expect(page.getByRole("status").filter({ hasText: "This price is below the cost" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(priceField(page)).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(button).toContainText("147,200");

    await page.keyboard.press("Enter");
    await priceField(page).fill("abc");
    await expect(page.getByText("Type the number only")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save price" })).toBeDisabled();
    await page.keyboard.press("Escape");
  });

  test("filters live in the address: Back returns to the earlier filters, and a reload keeps them", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoProducts(page);
    await expect(page).toHaveURL(/\/products$/);

    await sortBy(page).selectOption("price-desc");
    await expect(page).toHaveURL(/sort=price-desc/);

    await search(page).fill("oud");
    await expect(page).toHaveURL(/q=oud/);
    await expect(showing(page)).toHaveText("Showing 1 of 12 products");

    await page.goBack();
    await expect(page).not.toHaveURL(/q=oud/);
    await expect(search(page)).toHaveValue("");

    await page.goForward();
    await expect(search(page)).toHaveValue("oud");
    await page.reload();
    await expect(search(page)).toHaveValue("oud");
    await expect(sortBy(page)).toHaveValue("price-desc");
    await expect(showing(page)).toHaveText("Showing 1 of 12 products");
  });

  test("an empty result says so, and clearing the filters brings the list back", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoProducts(page);
    await search(page).fill("zzz");
    await expect(page.getByRole("heading", { name: "No products match these filters" })).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).first().click();
    await expect(search(page)).toHaveValue("");
    await expect(showing(page)).toHaveText("Showing 12 of 12 products");
  });

  test("needs attention lists only the products that are not healthy", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoProducts(page);
    await attention(page).check();
    await expect(page.getByRole("heading", { name: "No products match these filters" })).toBeVisible();
    await attention(page).uncheck();
    await expect(showing(page)).toHaveText("Showing 12 of 12 products");
  });

  for (const width of [320, 375]) {
    test(`a phone at ${width} px shows price, profit and margin without a horizontal scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 667 });
      await openDemoProducts(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const row = rowOf(page, "Amber oud 50 ml");
      for (const label of ["Price", "Profit", "Margin"]) {
        const cell = row.locator("td").filter({ hasText: label }).first();
        await expect(cell).toBeVisible();
        const box = await cell.boundingBox();
        expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      }
    });
  }

  test("the products screen has no serious or critical accessibility violations and no console errors", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const errors = collectErrors(page);
    await openDemoProducts(page);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("on a 375 by 667 phone the summary and the first product are on the first screen", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openDemoProducts(page);
    await expect(page.getByText("Avg. margin")).toBeInViewport();
    await expect(editButton(page, "Amber oud 50 ml")).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Filter and sort" }).click();
    const sheet = page.getByRole("dialog", { name: "Filter and sort" });
    await sheet.getByLabel("Sort by").selectOption("price-desc");
    await sheet.getByRole("button", { name: "Show 12 products" }).click();
    await expect(page).toHaveURL(/sort=price-desc/);
  });

  test("opening an editor moves no column, and headers line up with their numbers", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openDemoProducts(page);
    const other = rowOf(page, "Brass floor lamp").locator("th, td");
    const lefts = () => other.evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().x)));
    const before = await lefts();
    const headers = await products(page).locator("thead th").evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().x)));
    expect(headers).toEqual(before);
    await expect(products(page).locator("thead th").first()).toBeInViewport();

    await editButton(page, "Amber oud 50 ml").click();
    await priceField(page).fill("1.000.000.000");
    expect(await lefts()).toEqual(before);
  });

  test("a touch screen shows no keyboard hint", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await openDemoProducts(page);
    await editButton(page, "Amber oud 50 ml").click();
    await expect(page.getByText("Enter saves, Escape cancels.")).toBeHidden();
    await context.close();
  });

  test("a reload while a price is saving is warned about, also from another screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openDemoProducts(page);
    await editButton(page, "Amber oud 50 ml").click();
    await priceField(page).fill("200.000");
    const asked = page.waitForEvent("dialog");
    await page.keyboard.press("Enter");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Builder" }).click();
    await page.evaluate(() => void setTimeout(() => window.location.reload(), 0));
    const dialog = await asked;
    expect(dialog.type()).toBe("beforeunload");
    await dialog.dismiss();
    await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Price saved");
  });

  for (const width of [320, 375]) {
    test(`a phone at ${width} px holds a long title and the largest price without a horizontal scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 667 });
      await openDemoProducts(page);
      await page.evaluate((key) => {
        const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
        const product = state.products.find((item: { title: string; storeId: string }) => item.title === "Amber oud 50 ml" && item.storeId === state.stores.find((entry: { ownerId: string }) => entry.ownerId === state.session.userId).store.id);
        product.title = "Extraordinarily".repeat(5);
        product.price = 1_000_000_000;
        window.localStorage.setItem(key, JSON.stringify(state));
      }, STATE_KEY);
      await page.reload();
      await expect(products(page)).toContainText("1,000,000,000");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
