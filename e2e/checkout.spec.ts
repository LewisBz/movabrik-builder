import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { PALETTES } from "../src/contract/catalogs";

const ESENCIA = "/s/casa-esencia";
const URBANO = "/s/hilo-urbano";
const NIDO = "/s/nido-hogar";
const STATE_KEY = "storefront-builder.mock-state";
const ESENCIA_PHONE = "573001112233";

// Changes the browser copy of the mock state, then reloads, so the store shows the change.
async function editState(page: Page, body: string) {
  await editStateSilently(page, body);
  await page.reload();
}

// The same change, which the open page does not hear of.
async function editStateSilently(page: Page, body: string) {
  await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key), STATE_KEY)).not.toBeNull();
  await page.evaluate(
    ([key, source]) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      new Function("state", source)(state);
      window.localStorage.setItem(key, JSON.stringify(state));
    },
    [STATE_KEY, body] as const,
  );
}

// The orders of the person that fillDetails types. The sample orders are only written with the first change, so counting
// all of them before it gives none.
async function orderCount(page: Page): Promise<number> {
  return page.evaluate((key) => {
    const orders: { customer: { name: string } }[] = JSON.parse(window.localStorage.getItem(key) ?? "{}").orders ?? [];
    return orders.filter(({ customer }) => customer.name === "María Pérez").length;
  }, STATE_KEY);
}

function consoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

const LABELS = {
  en: { name: /Full name/, phone: /Phone number/, address: /^Address/, city: /^City/ },
  es: { name: /Nombre completo/, phone: /Número de teléfono/, address: /^Dirección/, city: /^Ciudad/ },
} as const;

async function fillDetails(page: Page, language: keyof typeof LABELS = "en") {
  const labels = LABELS[language];
  await page.getByLabel(labels.name).fill("María Pérez");
  await page.getByLabel(labels.phone).fill("300 123 4567");
  await page.getByLabel(labels.address).fill("Calle 10 # 5-20 & apto 301");
  await page.getByLabel(labels.city).fill("Medellín");
}

test.describe("cart and cash-on-delivery order", () => {
  test("buys two products in English on a desktop, with the keyboard only", async ({ page }) => {
    const errors = consoleErrors(page);
    await page.goto(ESENCIA);
    const cards = page.getByRole("button", { name: "Add to cart" });
    await expect(cards.first()).toBeVisible();

    await cards.nth(0).focus();
    await page.keyboard.press("Enter");
    await cards.nth(1).focus();
    await page.keyboard.press("Enter");

    const cartButton = page.getByRole("button", { name: "Cart, 2 items" });
    await cartButton.focus();
    await page.keyboard.press("Enter");
    const panel = page.getByRole("dialog", { name: "Your cart" });
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Pay in cash when you receive your order")).toBeVisible();

    await page.getByLabel(/Full name/).focus();
    await fillDetails(page);
    await page.getByRole("button", { name: "Place order" }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("heading", { name: "Order received" })).toBeVisible();
    await expect(page.getByText(/Order number: ORD-/)).toBeVisible();
    const link = page.getByRole("link", { name: "Confirm on WhatsApp" });
    const href = (await link.getAttribute("href")) ?? "";
    expect(href.startsWith(`https://wa.me/${ESENCIA_PHONE}?text=`)).toBe(true);
    const message = decodeURIComponent(href.split("?text=")[1] ?? "");
    expect(message).toContain("ORD-");
    expect(message).toContain("Cash on delivery");
    expect(message).toContain("María Pérez");
    expect(message).toContain("Calle 10 # 5-20 & apto 301");

    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: "Cart", exact: true })).toBeVisible();
    expect(errors).toEqual([]);

    // Escape closes the panel and gives the focus back to the control that opened it.
    await page.getByRole("button", { name: "Cart", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page.getByRole("button", { name: "Cart", exact: true })).toBeFocused();
  });

  test("buys in Spanish on a phone, and the back button closes the cart instead of leaving the store", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto(URBANO);
    await editState(page, `state.revisions.find((rev) => rev.id === "rev-urbano-1").snapshot.language = "es";`);
    await page.getByRole("button", { name: "Agregar al carrito" }).first().click();
    await page.getByRole("button", { name: /Carrito, 1 producto/ }).click();
    const panel = page.getByRole("dialog", { name: "Tu carrito" });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("button", { name: /^Quitar ./ })).toHaveText("Quitar");

    await page.goBack();
    await expect(panel).toBeHidden();
    expect(page.url()).toContain(URBANO);

    await page.getByRole("button", { name: /Carrito, 1 producto/ }).click();
    await fillDetails(page, "es");
    await page.getByRole("button", { name: "Hacer pedido" }).click();
    await expect(page.getByRole("heading", { name: "Pedido recibido" })).toBeVisible();
    const href = (await page.getByRole("link", { name: "Confirmar por WhatsApp" }).getAttribute("href")) ?? "";
    expect(decodeURIComponent(href)).toContain("Pago contra entrega");
  });

  test("a double click on submit creates exactly one order", async ({ page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /Cart, 1 item/ }).click();
    await fillDetails(page);
    const before = await orderCount(page);
    await page.getByRole("button", { name: "Place order" }).dblclick();
    await expect(page.getByRole("heading", { name: "Order received" })).toBeVisible();
    expect(await orderCount(page)).toBe(before + 1);
  });

  test("validation keeps what was typed, focuses the first error and explains the phone", async ({ page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /Cart, 1 item/ }).click();
    await page.getByLabel(/Full name/).fill("María");
    await page.getByLabel(/Phone number/).fill("abc");
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByLabel(/Address/)).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Use digits only")).toBeVisible();
    await expect(page.getByLabel(/Full name/)).toHaveValue("María");
    await expect(page.getByLabel(/Phone number/)).toHaveValue("abc");
    await expect(page.getByLabel(/Phone number/)).toBeFocused();
  });

  test("a store without a number confirms without a WhatsApp link", async ({ page }) => {
    await page.goto(ESENCIA);
    await editState(page, `state.stores.find((item) => item.store.slug === "casa-esencia").store.whatsappPhone = null;`);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /Cart, 1 item/ }).click();
    await fillDetails(page);
    await page.getByRole("button", { name: "Place order" }).click();
    await expect(page.getByText("Your order is saved with the store.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Confirm on WhatsApp" })).toHaveCount(0);
  });

  test("a store whose Navbar hides the cart gets a floating cart button", async ({ page }) => {
    await page.goto(ESENCIA);
    await editState(page, `state.revisions.find((rev) => rev.id === "rev-esencia-2").snapshot.sections.find((s) => s.type === "Navbar").props.showCart = false;`);
    await expect(page.getByRole("button", { name: /^Cart/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await expect(page.getByRole("button", { name: "Cart, 1 item" })).toBeVisible();
  });

  test("the cart survives a reload and two stores keep separate carts", async ({ page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("button", { name: "Add to cart" }).nth(0).click();
    await page.getByRole("button", { name: "Add to cart" }).nth(1).click();
    await page.reload();
    await expect(page.getByRole("button", { name: "Cart, 2 items" })).toBeVisible();
    await page.goto(URBANO);
    await expect(page.getByRole("button", { name: "Cart", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.goto(ESENCIA);
    await expect(page.getByRole("button", { name: "Cart, 2 items" })).toBeVisible();
  });

  // The price changes without this page hearing of it (no reload, no storage event), so the order is refused with
  // VALIDATION, the cart is refreshed and the line leaves.
  test("a product removed by the merchant is taken out of the cart when the order is refused", async ({ page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("listitem").filter({ hasText: "Citrus veil 50 ml" }).getByRole("button", { name: "Add to cart" }).click();
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.reload();
    await page.getByRole("button", { name: /^Cart, / }).click();
    await fillDetails(page);
    await editStateSilently(page, `state.products.find((product) => product.title === "Citrus veil 50 ml").price = 0;`);
    const before = await orderCount(page);
    await page.getByRole("button", { name: "Place order" }).click();
    const panel = page.getByRole("dialog", { name: "Your cart" });
    await expect(panel.getByRole("alert")).toContainText("no longer available");
    await expect(panel.getByText("Citrus veil 50 ml")).toHaveCount(0);
    await expect(panel.getByRole("status").filter({ hasText: "removed from your cart" })).toBeVisible();
    await expect(panel.getByLabel(/Full name/)).toHaveValue("María Pérez");
    expect(await orderCount(page)).toBe(before);
  });

  test("a price the merchant changed in another tab shows the new price and says so", async ({ context, page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    const other = await context.newPage();
    await other.goto(NIDO);
    await expect.poll(() => other.evaluate((key) => window.localStorage.getItem(key), STATE_KEY)).not.toBeNull();
    await other.evaluate(
      ([key]) => {
        const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
        for (const product of state.products) product.price = 999000;
        window.localStorage.setItem(key, JSON.stringify(state));
      },
      [STATE_KEY] as const,
    );
    await page.getByRole("button", { name: /Cart, 1 item/ }).click();
    await expect(page.getByRole("dialog").getByText(/999[.,]000/).first()).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "The store changed prices" })).toBeVisible();
    await other.close();
  });

  test("the cart opens without a connection once it has a product", async ({ context, page }) => {
    await page.goto(ESENCIA);
    const arrived = page.waitForResponse((response) => response.url().endsWith(".js"));
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await arrived;
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await page.getByRole("button", { name: /^Cart, 1 item/ }).click();
    await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  });

  test("a cart that could not be downloaded says so, and opens by itself when the connection is back", async ({ context, page }) => {
    await page.goto(ESENCIA);
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /^Cart, 1 item/ }).click();
    await expect(page.getByText("Your cart did not open. Check your connection.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByText("Your cart did not open. Check your connection.")).toBeVisible();

    await context.setOffline(false);
    await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
    await expect(page.getByRole("dialog").getByText("Amber oud 50 ml")).toBeVisible();
  });

  test("the store is still a catalogue without JavaScript, with no dead cart buttons", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(ESENCIA);
    await expect(page.getByRole("heading", { level: 1, name: "Fragrances that define you" })).toBeVisible();
    await expect(page.getByText("Amber oud 50 ml")).toBeVisible();
    await expect(page.getByRole("button", { name: "Add to cart" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Cart/ })).toHaveCount(0);
    await context.close();
  });

  test("says so when the store's total differs from the one shown", async ({ page }) => {
    await page.goto(ESENCIA);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: /Cart, 1 item/ }).click();
    await fillDetails(page);
    await editStateSilently(page, `for (const product of state.products) product.price = 999000;`);
    await page.getByRole("button", { name: "Place order" }).click();
    const panel = page.getByRole("dialog");
    await expect(panel.getByRole("heading", { name: "Order received" })).toBeVisible();
    await expect(panel.getByText(/This total differs from the .+ you saw/)).toBeVisible();
    await expect(panel.getByText("Total recorded by the store").locator("..")).toContainText(/999[.,]000/);
  });

  for (const { id: palette } of PALETTES) {
    test(`the open cart passes axe on the ${palette} palette and fits at 320px`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(ESENCIA);
      await editState(page, `state.revisions.find((rev) => rev.id === "rev-esencia-2").snapshot.theme.paletteId = "${palette}";`);
      await page.getByRole("button", { name: "Add to cart" }).first().click();
      await page.getByRole("button", { name: /Cart, 1 item/ }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      // Colours read while the dialog fades in are not the colours of the cart.
      await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
      await page.getByRole("dialog").evaluate((dialog) => Promise.all(dialog.getAnimations({ subtree: true }).map((animation) => animation.finished)));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(blocking).toEqual([]);
    });
  }
});
