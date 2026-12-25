import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const change = (page: Page) => page.getByLabel("Describe the change you want");
const apply = (page: Page) => page.getByRole("button", { name: "Apply change" });
const preview = (page: Page) => page.getByRole("region", { name: /Store preview/ });
// A banner turns into a design of layers with the first change to one of its parts.
const banner = (page: Page) => preview(page).locator('[data-block="HeroBanner"], [data-block="Composition"]');
const others = (page: Page) =>
  preview(page)
    .locator('[data-block]:not([data-block="HeroBanner"], [data-block="Composition"])')
    .evaluateAll((blocks) => blocks.map((block) => block.outerHTML));
const showAssistant = (page: Page) => page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Assistant" }).click();

// A demo store that the assistant has built, ready for changes.
async function openBuiltStore(page: Page) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await page.getByLabel("Describe your store").fill("quiero vender perfumes elegantes, estilo oscuro");
  await page.getByRole("button", { name: "Build my store" }).click();
}

// The size of a text of the banner as the browser draws it, in pixels.
const sizeOf = (page: Page, text: string) =>
  banner(page)
    .getByText(text, { exact: true })
    .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));

test.describe("one change at a time", () => {
  test("makes the title bigger and nothing else, and undoes it", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBuiltStore(page);
    await expect(page.getByRole("heading", { level: 2, name: "Last change" })).toBeVisible();
    const title = (await banner(page).locator("h1, h2").first().innerText()).trim();
    const rest = await others(page);
    const before = await sizeOf(page, title);

    await change(page).fill("Make the title bigger");
    await apply(page).click();
    await expect(page.getByRole("heading", { level: 2, name: "Change made" })).toBeFocused();
    await expect(page.getByRole("region", { name: "Assistant" }).getByText("I made the title bigger.")).toBeVisible();
    expect(await sizeOf(page, title)).toBeGreaterThan(before);
    expect(await others(page)).toEqual(rest);
    await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();

    await page.getByRole("region", { name: "Assistant" }).getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => sizeOf(page, title)).toBe(before);
    await expect(page.getByText("Unsaved changes", { exact: true })).toHaveCount(0);
  });

  test("on a phone, shows the store with what changed, and the panel fits", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openBuiltStore(page);
    // The end of a build brings the preview to a narrow screen: a click before that would be undone.
    await expect(page.getByRole("region", { name: "Preview", exact: true }).getByText(/^New store ready/)).toBeVisible();
    await showAssistant(page);
    await change(page).fill("Hide the picture on phones");
    await apply(page).click();
    await expect(page.getByRole("region", { name: "Preview", exact: true }).getByText(/I hid the picture on phones/)).toBeVisible();
    await expect(banner(page).locator("img:visible")).toHaveCount(0);
    await showAssistant(page);
    await expect(page.getByRole("heading", { level: 2, name: "Change made" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const results = await new AxeBuilder({ page }).include('section[aria-label="Assistant"]').analyze();
    expect(results.violations).toEqual([]);
  });
});
