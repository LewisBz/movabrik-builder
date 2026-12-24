import { expect, test, type Page } from "@playwright/test";

// The whole product on the real server: account, store, publication and order. It leaves one account with one
// store and one order behind, so it never runs against production.
const EMAIL = `test-${Date.now()}@example.com`;
const PASSWORD = "correct-horse-1";

const canvas = (page: Page) => page.locator("[data-store-canvas] [data-block=HeroBanner]").first();

function collectErrors(page: Page, errors: string[]): void {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    // The page of a store that is not published yet answers 404 on purpose.
    if (message.type() === "error" && !message.text().includes("404")) errors.push(message.text());
  });
}

async function ask(page: Page, operation: string, input?: unknown) {
  const answer = await page.request.post(`/api/gateway/${operation}`, { data: { input } });
  return (await answer.json()) as { ok: boolean; data?: never; error?: { code: string } };
}

test("a merchant opens a store and a customer buys in it", async ({ page, browser }) => {
  const errors: string[] = [];
  collectErrors(page, errors);

  await test.step("create an account", async () => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/create-store$/);
    const session = (await page.context().cookies()).find((cookie) => cookie.name.includes("session_token"));
    expect(session?.httpOnly).toBe(true);
  });

  await test.step("create a store and fill it with a prompt", async () => {
    await page.getByLabel("Store name").fill("Casa Prueba");
    await page.getByRole("button", { name: "Create store" }).click();
    await expect(page).toHaveURL(/\/builder$/);
    await page.getByLabel("Describe your store").fill("quiero vender perfumes elegantes, estilo oscuro");
    await page.getByRole("button", { name: /^(Build my store|Apply changes)$/ }).click();
    await expect(page.getByLabel("Describe your store")).toBeEmpty();
    await page.reload();
    await expect(canvas(page)).toBeVisible();
  });

  const store = (await ask(page, "getMyStore")).data as unknown as { id: string; slug: string };

  await test.step("publish it", async () => {
    expect((await page.request.get(`/s/${store.slug}`)).status()).toBe(404);
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Publish your store" });
    await dialog.getByRole("button", { name: "Publish store" }).click();
    await expect(page.getByRole("dialog", { name: "Your store is live" })).toBeVisible();
  });

  const visitor = await (await browser.newContext()).newPage();
  collectErrors(visitor, errors);

  await test.step("buy as a visitor", async () => {
    expect((await visitor.goto(`/s/${store.slug}`))?.status()).toBe(200);
    expect(await visitor.content()).not.toContain('"cost"');
    await visitor.getByRole("button", { name: /Add to cart|Agregar al carrito/ }).first().click();
    await visitor.getByRole("button", { name: /^(Cart|Carrito)/ }).first().click();
    await visitor.getByLabel(/Full name|Nombre completo/).fill("María Pérez");
    await visitor.getByLabel(/Phone number|Número de teléfono/).fill("300 123 4567");
    await visitor.getByLabel(/^(Address|Dirección)/).fill("Calle 10 # 5-20");
    await visitor.getByLabel(/^(City|Ciudad)/).fill("Medellín");
    await visitor.getByRole("dialog").locator("button[type=submit]").click();
    await expect(visitor.getByText("ORD-000001").first()).toBeVisible();
  });

  await test.step("only the merchant sees the order and who bought", async () => {
    const orders = (await ask(page, "listOrders", store.id)).data as unknown as { number: string }[];
    expect(orders.map((order) => order.number)).toEqual(["ORD-000001"]);
    const customers = (await ask(page, "listCustomers", store.id)).data as unknown as { name: string; orderCount: number }[];
    expect(customers).toEqual([expect.objectContaining({ name: "María Pérez", orderCount: 1 })]);
    for (const operation of ["listOrders", "listCustomers"]) {
      expect((await ask(visitor, operation, store.id)).error?.code).toBe("UNAUTHENTICATED");
    }
  });

  await test.step("a change reaches the public page at once", async () => {
    await ask(page, "updateStoreSettings", { storeId: store.id, name: "Casa Renombrada" });
    await visitor.reload();
    await expect(visitor).toHaveTitle(/Casa Renombrada/);
  });

  await test.step("sign out and back in", async () => {
    await ask(page, "signOut");
    expect((await ask(page, "getMyStore")).error?.code).toBe("UNAUTHENTICATED");
    expect((await ask(page, "signIn", { email: EMAIL, password: "not-the-password" })).error?.code).toBe("UNAUTHENTICATED");
    expect((await ask(page, "signIn", { email: EMAIL, password: PASSWORD })).ok).toBe(true);
    expect((await ask(page, "getMyStore")).ok).toBe(true);
  });

  expect(errors).toEqual([]);
});
