import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page, waitForHydration } from "./fixtures";

const OWNER = "owner.esencia@example.test";
const PASSWORD = "mock-password-1";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await waitForHydration(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/builder");
}

async function openOrders(page: Page) {
  await page.goto("/orders");
  await waitForHydration(page);
  await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  await expect(page.getByLabel("Loading orders")).toHaveCount(0);
}

async function openCustomers(page: Page) {
  await page.goto("/orders/customers");
  await waitForHydration(page);
  await expect(page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
  await expect(page.getByLabel("Loading customers")).toHaveCount(0);
}

function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("customers", () => {
  test("the switch goes from the orders to the customers and back", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);

    await owner.page.getByRole("navigation", { name: "Orders views" }).getByRole("link", { name: "Customers" }).click();
    await expect(owner.page).toHaveURL(/\/orders\/customers$/);
    await expect(owner.page.getByRole("heading", { level: 1, name: "Customers" })).toBeVisible();
    await expect(owner.page.getByRole("table", { name: "Customers" }).getByRole("button", { name: /Ana Pérez/ })).toBeVisible();

    await owner.page.getByRole("navigation", { name: "Orders views" }).getByRole("link", { name: "Orders" }).click();
    await expect(owner.page).toHaveURL(/\/orders$/);
  });

  test("open Ana, then follow one of her orders to its panel", async ({ browser }) => {
    const owner = await newPage(browser);
    const errors = consoleErrors(owner.page);
    await signIn(owner.page, OWNER);
    await openCustomers(owner.page);

    await owner.page.getByRole("button", { name: /Ana Pérez/ }).click();
    const panel = owner.page.getByRole("complementary", { name: "Ana Pérez" });
    await expect(panel).toBeVisible();
    await expect(owner.page).toHaveURL(/\?customer=/);

    const link = panel.getByRole("link", { name: /^ORD-\d+/ }).first();
    await expect(link).toBeVisible();
    const number = (await link.textContent())?.trim();
    if (!number) throw new Error("no order link in the panel of the customer");
    await link.click();
    await expect(owner.page).toHaveURL(/\/orders\?order=/);
    await expect(owner.page.getByRole("complementary", { name: number })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("on a phone the list and the open panel fit 320 pixels without sideways scroll", async ({ browser }) => {
    const owner = await newPage(browser, { width: 320, height: 640 });
    await signIn(owner.page, OWNER);
    await openCustomers(owner.page);
    const overflow = () => owner.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);

    await owner.page.getByRole("list", { name: "Customers" }).getByRole("button", { name: /Ana Pérez/ }).click();
    await expect(owner.page.getByRole("complementary", { name: "Ana Pérez" })).toBeVisible();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });

  test("has no serious or critical accessibility violations on the list and on the panel", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openCustomers(owner.page);
    const blocking = async () => {
      const results = await new AxeBuilder({ page: owner.page }).analyze();
      return results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
    };
    expect(await blocking()).toEqual([]);

    await owner.page.getByRole("table", { name: "Customers" }).getByRole("button", { name: /Ana Pérez/ }).click();
    await expect(owner.page.getByRole("complementary", { name: "Ana Pérez" })).toBeVisible();
    expect(await blocking()).toEqual([]);
  });
});

async function newPage(browser: Browser, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  return { context, page };
}
