import { expect, test, type Page } from "./fixtures";

// The preview of the editor is the store at the width of a computer or a tablet, made smaller. Safari made some of its
// letters smaller twice.

// The height of the first title and of the banner for each 1000 px of store.
async function proportions(page: Page, within: string) {
  const title = page.locator(`${within} [data-block=HeroBanner] :is(h1, h2)`).first();
  await expect(title).toBeVisible();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return title.evaluate((element, selector) => {
    const width = document.querySelector(selector)?.getBoundingClientRect().width ?? 0;
    const range = document.createRange();
    range.selectNodeContents(element);
    const line = range.getClientRects()[0]?.height ?? 0;
    return Math.round((1000 * line) / width);
  }, within);
}

test("the preview draws the letters in the proportion of the real store", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/s/casa-esencia");
  const real = await proportions(page, "main");

  await page.goto("/login");
  await page.getByLabel("Email").fill("owner.esencia@example.test");
  await page.getByLabel("Password").fill("mock-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/builder");
  for (const width of [1200, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(async () => Math.abs((await proportions(page, "[data-store-canvas]")) - real)).toBeLessThanOrEqual(2);
  }
  // The end of the store can be reached, and there is nothing after it.
  const rest = await page.locator("[data-store-frame]").evaluate((frame) => {
    frame.scrollTo({ top: frame.scrollHeight, behavior: "instant" });
    const canvas = frame.querySelector("[data-store-canvas]");
    return Math.abs((canvas?.getBoundingClientRect().bottom ?? 0) - frame.getBoundingClientRect().bottom);
  });
  expect(rest).toBeLessThanOrEqual(2);
});
