import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ASSET_MANIFEST } from "../src/contract/catalogs";

test.describe("store themes sample page", () => {
  test("has no serious or critical accessibility violations", async ({ page }) => {
    await page.goto("/dev/themes");

    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );

    expect(blocking.map((violation) => violation.id)).toEqual([]);
  });

  test("decodes every picture of the image bank", async ({ page }) => {
    await page.goto("/dev/themes");
    const frames = page.locator("main figure, .store-theme");
    const count = await frames.count();
    expect(await page.locator("main figure").count()).toBe(ASSET_MANIFEST.length);

    // Images are lazy, so each frame is scrolled into view. A missing file swaps the img for the fallback.
    for (let index = 0; index < count; index++) {
      const frame = frames.nth(index);
      await frame.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          frame.evaluate((element) => {
            const image = element.querySelector("img");
            if (element.querySelector("[data-asset-fallback]")) return "fallback shown";
            return image?.complete && image.naturalWidth > 0 ? "decoded" : "pending";
          }),
          { message: await frame.innerText() },
        )
        .toBe("decoded");
    }

    await expect(page.locator("[data-asset-fallback]")).toHaveCount(0);
  });

  test("has no horizontal overflow at 320px wide", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/dev/themes");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
