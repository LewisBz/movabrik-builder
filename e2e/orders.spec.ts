import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page, waitForHydration } from "./fixtures";

const OWNER = "owner.esencia@example.test";
const OTHER_OWNER = "owner.urbano@example.test";
const PASSWORD = "mock-password-1";
const ESENCIA = "/s/casa-esencia";
const STATE_KEY = "storefront-builder.mock-state";
const ESENCIA_STORE = "store-esencia";
const URBANO_STORE = "store-urbano";

interface StoredOrder {
  id: string;
  number: string;
  storeId: string;
  total: number;
  margin: number;
  customer: { name: string };
  items: { productId: string; quantity: number; unitPrice: number; unitCost: number }[];
}

async function stateOf(page: Page): Promise<{ orders: StoredOrder[]; products: { id: string; price: number; cost: number }[] }> {
  return page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? "null"), STATE_KEY);
}

// Changes the browser copy of the simulated state without telling the open page, as another tab's write would.
async function editStateSilently(page: Page, source: (state: unknown) => void) {
  await page.evaluate(
    ([key, body]) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      new Function("state", body)(state);
      window.localStorage.setItem(key, JSON.stringify(state));
    },
    [STATE_KEY, `(${source.toString()})(state)`] as const,
  );
}

// Amounts as the screen writes them: the currency code, then the whole units with grouping.
const cop = (minor: number) => `COP ${minor.toLocaleString("en-US")}`;

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await waitForHydration(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/builder");
}

async function openOrders(page: Page, query = "") {
  await page.goto(`/orders${query}`);
  await waitForHydration(page);
  await expect(page.getByRole("heading", { level: 1, name: "Orders" })).toBeVisible();
  await expect(page.getByLabel("Loading orders")).toHaveCount(0);
}

function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

// The words of the public store, which speaks the language of the merchant's request.
const SHOP = {
  en: { add: "Add to cart", cart: /^Cart, 1 item/, panel: "Your cart", name: /Full name/, phone: /Phone number/, address: /^Address/, city: /^City/, place: "Place order", done: "Order received" },
  es: { add: "Agregar al carrito", cart: /^Carrito, 1 /, panel: "Tu carrito", name: /Nombre completo/, phone: /Número de teléfono/, address: /^Dirección/, city: /^Ciudad/, place: "Hacer pedido", done: "Pedido recibido" },
} as const;

// The buyer's path on the public store: one product, then the details, then the order.
async function buyOne(
  page: Page,
  customer = { name: "Lucía Torres", address: "Carrera 7 # 12-30" },
  store: { path: string; language: keyof typeof SHOP } = { path: ESENCIA, language: "en" },
): Promise<string> {
  const words = SHOP[store.language];
  await page.goto(store.path);
  await waitForHydration(page);
  await page.getByRole("button", { name: words.add }).first().click();
  await page.getByRole("button", { name: words.cart }).click();
  await expect(page.getByRole("dialog", { name: words.panel })).toBeVisible();
  await page.getByLabel(words.name).fill(customer.name);
  await page.getByLabel(words.phone).fill("300 123 4567");
  await page.getByLabel(words.address).fill(customer.address);
  await page.getByLabel(words.city).fill("Medellín");
  await page.getByRole("button", { name: words.place }).click();
  await expect(page.getByRole("heading", { name: words.done })).toBeVisible();
  const number = /ORD-\d{6,}/.exec((await page.getByText(/ORD-\d{6,}/).first().textContent()) ?? "")?.[0];
  if (number === undefined) throw new Error("no order number on the receipt");
  return number;
}

test.describe("orders", () => {
  test("demo path: build in Spanish, publish with a number, buy in a second tab, and the order arrives with its margin", async ({ browser }) => {
    const owner = await newPage(browser, { width: 1280, height: 720 });
    const errors = consoleErrors(owner.page);

    await owner.page.goto("/");
    await waitForHydration(owner.page);
    await owner.page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
    await owner.page.getByLabel(/^Describe (your store|the change you want)$/).fill("quiero vender perfumes elegantes, estilo oscuro");
    await owner.page.getByRole("button", { name: "Build my store" }).click();
    await expect(owner.page.getByRole("heading", { name: "Last change" })).toBeVisible();

    await owner.page.getByRole("button", { name: "Publish", exact: true }).click();
    const publish = owner.page.getByRole("dialog", { name: "Publish your store" });
    await publish.getByLabel(/WhatsApp number for orders/).fill("301 555 0199");
    await publish.getByRole("button", { name: "Publish store" }).click();
    const live = owner.page.getByRole("dialog", { name: "Your store is live" });
    const address = new URL(await live.getByLabel("Store address").inputValue()).pathname;
    await live.getByRole("button", { name: "Done" }).click();

    await owner.page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Orders" }).click();
    await expect(owner.page.getByRole("heading", { name: "No orders yet" })).toBeVisible();

    const buyer = await owner.context.newPage();
    const number = await buyOne(buyer, undefined, { path: address, language: "es" });

    // Nothing is clicked in the owner's tab: the order arrives by itself.
    await owner.page.bringToFront();
    const row = owner.page.getByRole("row").filter({ hasText: number });
    await expect(row).toBeVisible();
    await expect(row.getByText("New", { exact: true })).toBeVisible();

    const stored = (await stateOf(owner.page)).orders.find((order) => order.number === number);
    if (stored === undefined) throw new Error("the order is not in the store");
    const profit = stored.items.reduce((sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity, 0);
    const margin = `${((profit / stored.total) * 100).toFixed(1)}%`;
    expect(stored.margin).toBe(profit);
    await expect(row.getByText(cop(stored.total), { exact: true })).toBeVisible();
    await expect(row.getByText(cop(profit), { exact: true })).toBeVisible();
    await expect(row.getByText(margin, { exact: true })).toBeVisible();

    // Anywhere on the row opens the order, not only its number.
    await row.getByRole("cell").nth(2).click();
    const panel = owner.page.getByRole("complementary", { name: number });
    await expect(panel.getByText(margin, { exact: true })).toBeVisible();
    const message = panel.getByRole("link", { name: "Message on WhatsApp" });
    await expect(message).toBeInViewport({ ratio: 1 });
    // The customer's number, not the store's, with the message about this order.
    // The text waits for the language of the store.
    await expect(message).toHaveAttribute("href", /text=/);
    const href = new URL((await message.getAttribute("href")) ?? "");
    expect(href.origin + href.pathname).toBe("https://wa.me/573001234567");
    expect(href.searchParams.get("text")).toContain(number);
    expect(errors).toEqual([]);
  });

  test("a buyer's order reaches the owner with its margin, and opens with a WhatsApp link", async ({ browser }) => {
    const owner = await newPage(browser);
    const errors = consoleErrors(owner.page);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const before = (await stateOf(owner.page)).orders.filter((order) => order.storeId === ESENCIA_STORE).length;
    expect(await owner.page.getByRole("button", { name: /^ORD-/ }).count()).toBeGreaterThan(0);

    const buyer = await owner.context.newPage();
    const number = await buyOne(buyer);

    // The owner's open list, which nobody is reading, shows it at once and marks it as new.
    await owner.page.bringToFront();
    const row = owner.page.getByRole("row").filter({ hasText: number });
    await expect(row).toBeVisible();
    await expect(row.getByText("New", { exact: true })).toBeVisible();
    await expect(owner.page.getByRole("button", { name: "Show it" })).toHaveCount(0);

    const stored = (await stateOf(owner.page)).orders.find((order) => order.number === number);
    if (stored === undefined) throw new Error("the order is not in the store");
    expect((await stateOf(owner.page)).orders.filter((order) => order.storeId === ESENCIA_STORE)).toHaveLength(before + 1);
    const expectedProfit = stored.items.reduce((sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity, 0);
    expect(stored.margin).toBe(expectedProfit);

    await owner.page.getByRole("button", { name: number }).click();
    const panel = owner.page.getByRole("complementary", { name: number });
    await expect(panel.getByText("Cash on delivery")).toBeVisible();
    await expect(panel.getByText(cop(stored.total), { exact: true }).first()).toBeVisible();
    await expect(panel.getByText(cop(expectedProfit), { exact: true }).first()).toBeVisible();
    await expect(panel.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute(
      "href",
      /^https:\/\/wa\.me\/573001234567\?text=/,
    );
    expect(errors).toEqual([]);
  });

  test("a later price change does not change the margin of an order that was already placed", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    const buyer = await owner.context.newPage();
    const number = await buyOne(buyer);
    const stored = (await stateOf(owner.page)).orders.find((order) => order.number === number);
    if (stored === undefined) throw new Error("the order is not in the store");

    await editStateSilently(owner.page, (state: unknown) => {
      const data = state as { products: { id: string; price: number }[] };
      for (const product of data.products) {
        product.price = Math.round(product.price * 2);
      }
    });
    await openOrders(owner.page, `?order=${stored.id}`);
    const panel = owner.page.getByRole("complementary", { name: number });
    await expect(panel.getByText(cop(stored.margin), { exact: true }).first()).toBeVisible();
    const after = (await stateOf(owner.page)).orders.find((order) => order.id === stored.id);
    expect(after?.margin).toBe(stored.margin);
  });

  test("two accounts never see each other's orders", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const mine = (await stateOf(owner.page)).orders.filter((order) => order.storeId === ESENCIA_STORE).length;

    const other = await newPage(browser);
    await signIn(other.page, OTHER_OWNER);
    await openOrders(other.page);
    const theirs = (await stateOf(other.page)).orders.filter((order) => order.storeId === URBANO_STORE);
    await expect(other.page.getByRole("button", { name: /^ORD-/ })).toHaveCount(Math.min(theirs.length, 50));
    await expect(other.page.getByText("Ana Pérez", { exact: true })).toHaveCount(0);
    expect(mine).toBeGreaterThan(0);
  });

  test("an order that does not exist, or belongs to another store, says so", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page, "?order=order-does-not-exist");
    await expect(owner.page.getByRole("heading", { name: "Order not found" })).toBeVisible();

    const urbano = (await stateOf(owner.page)).orders.find((order) => order.storeId === URBANO_STORE);
    if (urbano === undefined) throw new Error("no order of the other store in the seed");
    await openOrders(owner.page, `?order=${urbano.id}`);
    await expect(owner.page.getByRole("heading", { name: "Order not found" })).toBeVisible();
  });

  test("a reload keeps an order open, and Back closes it", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    const order = (await stateOf(owner.page)).orders.find((item) => item.storeId === ESENCIA_STORE);
    if (order === undefined) throw new Error("no order of this store in the seed");

    await openOrders(owner.page, `?order=${order.id}`);
    await expect(owner.page.getByRole("complementary", { name: order.number })).toBeVisible();
    await owner.page.reload();
    await expect(owner.page.getByRole("complementary", { name: order.number })).toBeVisible();

    await owner.page.getByRole("button", { name: "Close" }).click();
    await expect(owner.page.getByRole("complementary", { name: order.number })).toHaveCount(0);
    await expect(owner.page).toHaveURL(/\/orders$/);
  });

  test("after looking at several orders, one Close leaves the list, and so does one Back", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const rows = owner.page.getByRole("table", { name: "Orders" }).getByRole("button");
    await rows.nth(0).click();
    await rows.nth(1).click();
    await owner.page.getByRole("button", { name: "Close" }).click();
    await expect(owner.page.getByRole("complementary")).toHaveCount(0);
    await expect(owner.page).toHaveURL(/\/orders$/);

    await rows.nth(0).click();
    await rows.nth(1).click();
    await owner.page.goBack();
    await expect(owner.page.getByRole("complementary")).toHaveCount(0);
    await expect(owner.page).toHaveURL(/\/orders$/);
  });

  // Heights are compared with each other, so the test does not depend on the font of the machine that runs it.
  test("on a tablet the current section stays in view and an order number and date keep to one line", async ({ browser }) => {
    const owner = await newPage(browser, { width: 768, height: 800 });
    await signIn(owner.page, OWNER);
    const buyer = await owner.context.newPage();
    await openOrders(owner.page);
    const number = await buyOne(buyer);
    await owner.page.bringToFront();
    const button = owner.page.getByRole("button", { name: new RegExp(number) });
    await expect(button.getByText("New", { exact: true })).toBeVisible();

    await expect(owner.page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Orders" })).toBeInViewport({ ratio: 1 });
    for (const cell of [button.getByText(number, { exact: true }), owner.page.getByRole("row").nth(1).locator("time:visible")]) {
      const lines = await cell.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      });
      expect(lines).toBe(1);
    }
  });

  test("keyboard only: open an order from the list, close it with Escape, focus returns to the row", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const row = owner.page.getByRole("table", { name: "Orders" }).getByRole("button").first();
    await row.focus();
    await owner.page.keyboard.press("Enter");
    const panel = owner.page.getByRole("complementary").first();
    await expect(panel).toBeVisible();
    await owner.page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(row).toBeFocused();
  });

  test("the search filters the list and stays out of the address", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    await owner.page.getByRole("searchbox", { name: "Search orders" }).fill("zzz-no-such-customer");
    await expect(owner.page.getByRole("heading", { name: "No orders match" })).toBeVisible();
    await expect(owner.page).not.toHaveURL(/zzz/);
  });

  test("on a phone the first order shows on the first screen and nothing scrolls sideways at 320 pixels", async ({ browser }) => {
    const owner = await newPage(browser, { width: 375, height: 667 });
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const first = owner.page.getByRole("list", { name: "Orders" }).locator("li").first();
    await expect(first).toBeInViewport();
    await owner.page.setViewportSize({ width: 320, height: 640 });
    const overflow = await owner.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("has no serious or critical accessibility violations", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    const results = await new AxeBuilder({ page: owner.page }).analyze();
    const blocking = results.violations.filter((item) => item.impact === "serious" || item.impact === "critical");
    expect(blocking).toEqual([]);
  });

  test("HTML and formulas a customer types show as plain text, and run nothing", async ({ browser }) => {
    const owner = await newPage(browser);
    const errors = consoleErrors(owner.page);
    await signIn(owner.page, OWNER);
    const buyer = await owner.context.newPage();
    const hostile = { name: '<img src=x onerror="window.__pwned=1">=1+1 <b>bold</b>', address: "Calle 1 @ <script>x</script>" };
    const number = await buyOne(buyer, hostile);

    await openOrders(owner.page);
    await owner.page.getByRole("button", { name: number }).click();
    const panel = owner.page.getByRole("complementary", { name: number });
    await expect(panel.getByText(hostile.name, { exact: true })).toBeVisible();
    await expect(panel.getByText(hostile.address, { exact: true })).toBeVisible();
    expect(await owner.page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined();
    // The page's own scripts are not counted: only the injected image and bold text would be.
    expect(await owner.page.locator("img[src='x']").count()).toBe(0);
    expect(await owner.page.locator("b", { hasText: "bold" }).count()).toBe(0);
    expect(errors.filter((message) => !message.includes("favicon"))).toEqual([]);
  });

  test("very long names and addresses keep the list inside a 320 pixel screen", async ({ browser }) => {
    const owner = await newPage(browser, { width: 320, height: 640 });
    await signIn(owner.page, OWNER);
    const buyer = await owner.context.newPage();
    const long = {
      name: "Ana María de los Ángeles Fernández de la Torre Gutiérrez Salcedo Beltrán",
      address: "Avenida Circunvalar número cuarenta y tres guion ciento veintidós".padEnd(150, "x"),
    };
    await buyOne(buyer, long);
    await openOrders(owner.page);
    const overflow = await owner.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(owner.page.getByRole("list", { name: "Orders" }).locator("li").first()).toBeVisible();
  });

  test("500 orders are shown in steps and the count is exact", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    await editStateSilently(owner.page, (state: unknown) => {
      const data = state as { orders: Record<string, unknown>[] };
      const template = data.orders.find((order) => order.storeId === "store-esencia");
      if (template === undefined) throw new Error("no template order");
      for (let index = 0; index < 500; index += 1) {
        data.orders.push({ ...template, id: `order-bulk-${index}`, number: `ORD-${900000 + index}` });
      }
    });
    await openOrders(owner.page);
    const total = (await stateOf(owner.page)).orders.filter((order) => order.storeId === ESENCIA_STORE).length;
    expect(total).toBeGreaterThanOrEqual(500);
    await expect(owner.page.getByText(`Showing 50 of ${total}`)).toBeVisible();
    await owner.page.getByRole("button", { name: "Show 50 more" }).click();
    await expect(owner.page.getByText(`Showing 100 of ${total}`)).toBeVisible();
  });

  test("large sales figures are never cut short on a phone", async ({ browser }) => {
    const owner = await newPage(browser, { width: 320, height: 640 });
    await signIn(owner.page, OWNER);
    await editStateSilently(owner.page, (state: unknown) => {
      const data = state as { orders: { storeId: string; total: number; margin: number }[] };
      for (const order of data.orders.filter((item) => item.storeId === "store-esencia")) {
        order.total = 987_654_321;
        order.margin = 456_789_123;
      }
    });
    await openOrders(owner.page);
    const cut = await owner.page
      .locator("dl dd")
      .evaluateAll((values) => values.filter((value) => value.scrollWidth > value.clientWidth).map((value) => value.textContent));
    expect(cut).toEqual([]);
  });

  test("on a phone the keyboard stays inside the open order, which covers the whole screen", async ({ browser }) => {
    const owner = await newPage(browser, { width: 375, height: 667 });
    await signIn(owner.page, OWNER);
    await openOrders(owner.page);
    await owner.page.getByRole("list", { name: "Orders" }).getByRole("button").first().click();
    const panel = owner.page.getByRole("complementary");
    await expect(panel).toBeVisible();
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let step = 0; step < 10; step += 1) {
        await owner.page.keyboard.press(key);
        expect(await panel.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      }
    }
  });

  test("signing out with an order open leaves no customer data on screen", async ({ browser }) => {
    const owner = await newPage(browser);
    await signIn(owner.page, OWNER);
    const order = (await stateOf(owner.page)).orders.find((item) => item.storeId === ESENCIA_STORE);
    if (order === undefined) throw new Error("no order of this store in the seed");
    await openOrders(owner.page, `?order=${order.id}`);
    await expect(owner.page.getByRole("complementary", { name: order.number })).toBeVisible();

    await owner.page.getByRole("button", { name: "Account" }).click();
    await owner.page.getByRole("button", { name: "Sign out" }).click();
    await expect(owner.page.getByRole("complementary", { name: order.number })).toHaveCount(0);
    await expect(owner.page.getByText(order.customer.name, { exact: true })).toHaveCount(0);
  });
});

async function newPage(browser: Browser, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  return { context, page };
}
