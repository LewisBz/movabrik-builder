import { expect, test } from "./fixtures";

// A visitor who comes back to the store tab after a few minutes gets the store checked again, and nothing they did
// is lost: the page is not reloaded, and the cart still holds the product they chose.
test("returning to a store after a few minutes keeps the page, the cart and the scroll position", async ({ page }) => {
  await page.clock.install();
  await page.goto("/s/casa-esencia");
  await page.evaluate(() => {
    (window as unknown as { marker: string }).marker = "still-here";
  });
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await expect(page.getByRole("button", { name: "Cart, 1 item" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 240));

  const leave = (state: "hidden" | "visible") =>
    page.evaluate((next) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => next });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);

  await leave("hidden");
  await page.clock.fastForward("03:00");
  await leave("visible");

  await expect(page.getByRole("button", { name: "Cart, 1 item" })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { marker: string }).marker)).toBe("still-here");
  expect(await page.evaluate(() => window.scrollY)).toBe(240);
});
