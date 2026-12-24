import { expect, test, type Page } from "@playwright/test";

const builderHeading = (page: Page) => page.getByRole("heading", { level: 1, name: "Builder" });
const demoButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Try the demo" });

// Storage that throws on every access, as with cookies and site data blocked.
async function blockStorage(page: Page) {
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException("Blocked", "SecurityError");
        },
      });
    }
  });
}

test("the demo stays on the builder, also after a reload and when the address is opened directly", async ({ page }) => {
  await page.goto("/");
  await demoButton(page).click();
  await expect(builderHeading(page)).toBeVisible();

  await page.reload();
  await expect(builderHeading(page)).toBeVisible();

  await page.goto("/builder");
  await expect(builderHeading(page)).toBeVisible();
  await expect(page).toHaveURL("/builder");
});

test("the demo stays on the builder when the browser blocks storage", async ({ page }) => {
  await blockStorage(page);
  await page.goto("/");
  await demoButton(page).click();

  await expect(builderHeading(page)).toBeVisible();
  await expect(page).toHaveURL("/builder");
});

test("a visitor who opens the builder without a session can start the demo from the sign-in page", async ({ page }) => {
  await page.goto("/builder");
  await expect(page).toHaveURL("/login?next=%2Fbuilder");

  await demoButton(page).click();
  await expect(builderHeading(page)).toBeVisible();
});
