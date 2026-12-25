import { expect, test, type Page } from "./fixtures";

// The main path with the keyboard only: demo, build, edit, save, publish, buy and see the order. After each step the
// focus has to be somewhere useful, never back at the top of the page, and what happened has to be said.

// Presses Tab until the wanted element has the focus, as a person without a pointer would.
async function tabTo(page: Page, name: RegExp) {
  // Safari's Tab skips links and buttons by default; Option with Tab is its key for reaching everything.
  const key = page.context().browser()?.browserType().name() === "webkit" ? "Alt+Tab" : "Tab";
  for (let step = 0; step < 80; step++) {
    await page.keyboard.press(key);
    const current = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element.getAttribute("role") === "tabpanel" || element === document.body) return "";
      const label = element.id ? document.querySelector(`label[for="${CSS.escape(element.id)}"]`) : null;
      // What is hidden from assistive technology, such as the room kept for another label, is not part of the name.
      const spoken = element.cloneNode(true) as Element;
      for (const hidden of spoken.querySelectorAll("[aria-hidden=true]")) hidden.remove();
      return (element.getAttribute("aria-label") ?? label?.textContent ?? spoken.textContent ?? "").trim();
    });
    if (name.test(current)) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

async function press(page: Page, name: RegExp) {
  await tabTo(page, name);
  await page.keyboard.press("Enter");
}

async function write(page: Page, label: RegExp, text: string) {
  await tabTo(page, label);
  await page.keyboard.type(text);
}

test("from the landing to an order with the keyboard only", async ({ page, browserName }) => {
  test.slow();
  await page.goto("/");
  await press(page, /^Try the demo$/);
  await expect(page.getByLabel(/^Describe (your store|the change you want)$/)).toBeVisible();

  await write(page, /^Describe your store/, "quiero vender perfumes elegantes, estilo oscuro");
  await press(page, /^Build my store$/);
  const result = page.getByRole("heading", { name: "Last change" });
  await expect(result).toBeFocused();
  await expect(page.getByText(/New store ready in the preview/).first()).toBeAttached();

  await tabTo(page, /^Assistant$/);
  await page.keyboard.press("ArrowRight");
  await press(page, /^Main banner/);
  await expect(page.getByRole("heading", { name: "Edit Main banner" })).toBeFocused();
  await tabTo(page, /^Headline/);
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Written without a mouse");

  await press(page, /^Save version$/);
  await expect(page.getByRole("dialog", { name: "Save version" })).toBeVisible();
  await press(page, /^Save version$/);
  const title = page.getByRole("heading", { level: 1, name: "Builder" });
  await expect(title).toBeFocused();
  await expect(page.getByText("Version saved", { exact: true })).toBeVisible();

  await press(page, /^Publish$/);
  await write(page, /WhatsApp number/, "301 555 0199");
  await press(page, /^Publish store$/);
  const live = page.getByRole("dialog", { name: "Your store is live" });
  await expect(live).toBeVisible();
  const address = new URL(await live.getByLabel("Store address").inputValue()).pathname;
  await press(page, /^Done$/);
  await expect(title).toBeFocused();

  await page.goto(address);
  // This store lives only in the browser, so it appears after the check, with its own name as the title.
  await expect(page.getByRole("button", { name: "Agregar al carrito" }).first()).toBeVisible();
  await expect(page).not.toHaveTitle(/not available/);
  await press(page, /^Agregar al carrito$/);
  await expect(page.getByRole("button", { name: /^Aumentar la cantidad de/ }).first()).toBeFocused();
  // Taking the last one out brings the first button back, with the focus on it.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Agregar al carrito" }).first()).toBeFocused();
  await page.keyboard.press("Enter");

  await page.goto(address);
  await expect(page.getByRole("button", { name: /^Carrito, 1 / })).toBeVisible();
  await press(page, /^Carrito, 1 /);
  // Its code arrives with the first press. The test could go around the whole page with Tab before that.
  await expect(page.getByRole("dialog", { name: "Tu carrito" })).toBeVisible();
  await write(page, /^Nombre completo/, "Lucía Torres");
  await write(page, /^Número de teléfono/, "300 123 4567");
  await write(page, /^Dirección/, "Carrera 7 # 12-30");
  await write(page, /^Ciudad/, "Medellín");
  await press(page, /^Hacer pedido$/);
  await expect(page.getByRole("heading", { name: "Pedido recibido" })).toBeFocused();
  await page.keyboard.press("Escape");

  await page.goto("/orders");
  await expect(page.getByRole("button", { name: /ORD-/ }).first()).toBeVisible();
  await press(page, /ORD-/);
  await expect(page.getByRole("complementary").getByRole("heading", { name: /^ORD-/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /ORD-/ }).first()).toBeFocused();
});
