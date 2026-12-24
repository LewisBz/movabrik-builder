import { expect, test, type Page } from "./fixtures";

async function canvas(page: Page) {
  return page.locator("[data-store-canvas]").first().evaluate((node: HTMLElement) => ({
    design: node.offsetWidth,
    shown: node.getBoundingClientRect().width,
    frame: node.parentElement!.clientWidth,
  }));
}

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? "with JavaScript" : "before JavaScript runs", () => {
    test.use({ javaScriptEnabled, hydrationWait: javaScriptEnabled });

    test("the example store is a whole desktop or phone layout scaled to its frame", async ({ page }) => {
      for (const [width, height, design] of [
        [1280, 720, 1200],
        [375, 667, 390],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.goto("/");
        const measured = await canvas(page);
        expect(measured.design).toBe(design);
        expect(Math.abs(measured.shown - measured.frame)).toBeLessThan(1);
      }
    });
  });
}

test("the first screen at 1280x720 shows the store down to its first row of products and prices", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");

  const preview = page.locator("[data-store-canvas]");
  await expect(preview.locator("[data-block=Navbar]")).toBeInViewport();
  await expect(preview.getByRole("heading", { level: 2, name: "The collection", includeHidden: true })).toBeInViewport();
  const firstCard = preview.locator("[data-block=ProductGrid] li").first();
  // Scaled layouts leave sub-pixel rounding in the ratio.
  await expect(firstCard).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByRole("group", { name: "Example requests" })).toBeInViewport({ ratio: 1 });
});

test("the headers keep one row on phones and put the account last on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/");
  const header = page.getByRole("banner").first();
  expect((await header.boundingBox())!.height).toBeLessThan(72);
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL("/builder");

  await expect(page.getByRole("banner").first().getByText("Demo store")).toBeHidden();
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByRole("banner").first().getByText("Demo store").last()).toBeVisible();
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 1280, height: 720 });
  const left = async (name: "nav" | "account") =>
    (await (name === "nav" ? page.getByRole("navigation", { name: "Main" }) : page.getByRole("button", { name: "Account" })).boundingBox())!.x;
  expect(await left("account")).toBeGreaterThan(await left("nav"));
});
