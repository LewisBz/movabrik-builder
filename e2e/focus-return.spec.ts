import { expect, test } from "./fixtures";

// Safari does not focus a button that is clicked, so what opened a dialog has to be remembered in another way.
test("closing a dialog that was opened with a click gives the focus back to its button", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.getByLabel("Describe your store")).toBeVisible();
  const settings = page.getByRole("button", { name: "Store settings" });
  await settings.click();
  await expect(page.getByRole("dialog", { name: "Store settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(settings).toBeFocused();
});

test("closing the cart that was opened with a click gives the focus back to its button", async ({ page }) => {
  await page.goto("/s/casa-esencia");
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  const cart = page.getByRole("button", { name: /^Cart, 1 item/ });
  await cart.click();
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(cart).toBeFocused();
});
