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
    await page.getByRole("button", { name: "Build my store" }).click();
    await expect(page.getByLabel("Describe the change you want")).toBeEmpty();
    await page.reload();
    await expect(canvas(page)).toBeVisible();
  });

  await test.step("ask the assistant for one change, and undo it", async () => {
    await page.getByLabel("Describe the change you want").fill("Make the title bigger");
    await page.getByRole("button", { name: "Apply change" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Change made" })).toBeVisible();
    await page.getByRole("region", { name: "Assistant" }).getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(0);
  });

  await test.step("add a product with a photo from the computer, and use the photo in the banner", async () => {
    await page.goto("/products");
    await page.getByRole("button", { name: "Add product" }).click();
    const form = page.getByRole("dialog", { name: "Add a product of your own" });
    await form.getByLabel("Name").fill("Vela de soya");
    await form.getByLabel("Category").fill("Hogar");
    await form.getByLabel("Cost in COP").fill("12.000");
    await form.getByLabel("Price in COP").fill("30.000");
    await form.locator("input[type=file]").setInputFiles("public/assets/fashion-denim-02.webp");
    await expect(form.getByRole("radio", { name: "Photo 1" })).toBeChecked();
    await expect.poll(() => form.getByRole("radio", { name: "Photo 1" }).locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await form.getByRole("button", { name: "Add product" }).click();
    await expect(page.locator("table").getByText("Vela de soya")).toBeVisible();

    await page.goto("/builder");
    await page.getByRole("tab", { name: "Sections" }).click();
    await page.getByRole("button", { name: /^Main banner/ }).click();
    await page.getByRole("radio", { name: "Photo 1" }).click();
    await expect(canvas(page).locator("img")).toHaveAttribute("src", /photo-/);
    await page.getByRole("button", { name: "Save version" }).click();
    await page.getByRole("dialog", { name: "Save version" }).getByRole("button", { name: "Save version" }).click();
    await expect(page.getByText("Draft saved").first()).toBeVisible();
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
    const banner = visitor.locator("[data-block=HeroBanner] img").first();
    await expect(banner).toHaveAttribute("src", /photo-/);
    await expect.poll(() => banner.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const photo = await visitor.request.get(`/media/${(await banner.getAttribute("src"))!.match(/photo-[0-9a-f]{32}/)![0]}`);
    expect(photo.headers()["content-type"]).toBe("image/webp");
    expect(photo.headers()["cache-control"]).toContain("immutable");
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

  await test.step("a change reaches the public page within seconds", async () => {
    await ask(page, "updateStoreSettings", { storeId: store.id, name: "Casa Renombrada" });
    // The edge of Amplify takes up to two seconds to drop its copy.
    await expect(async () => {
      await visitor.reload();
      await expect(visitor).toHaveTitle(/Casa Renombrada/, { timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
  });

  await test.step("ask for a new password", async () => {
    // Fails on a deployment that does not know its own address, because the link would lead to another site.
    expect((await ask(visitor, "requestPasswordReset", { email: EMAIL })).ok).toBe(true);
    expect((await ask(visitor, "resetPassword", { token: "made-up", newPassword: PASSWORD })).error?.code).toBe("NOT_FOUND");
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
