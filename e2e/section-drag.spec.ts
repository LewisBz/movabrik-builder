import { expect, test, type Page } from "./fixtures";

async function openSections(page: Page, narrow = false) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.getByLabel(/^Describe (your store|the change you want)$/)).toBeVisible();
  if (narrow) await page.getByRole("button", { name: "Sections", exact: true }).click();
  else await page.getByRole("tab", { name: "Sections" }).click();
}

const grip = (page: Page, label: string) =>
  page.getByRole("listitem").filter({ has: page.getByRole("button", { name: new RegExp(`^${label}`) }) }).getByTitle("Drag to change the order");

const order = (page: Page) =>
  page.locator("[data-store-canvas] [data-block]").evaluateAll((blocks) => blocks.map((block) => block.getAttribute("data-block")));

async function centre(page: Page, label: string) {
  const box = await grip(page, label).boundingBox();
  if (box === null) throw new Error(`no grip for ${label}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("a section dragged with the mouse takes its new place in the list and in the store", async ({ page }) => {
  await openSections(page);
  const from = await centre(page, "Main banner");
  const to = await centre(page, "Trust badges");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x, to.y + 4, { steps: 6 });
  // The store waits for the drop.
  expect(await order(page)).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(["Navbar", "ProductGrid", "TrustBadges", "HeroBanner", "Footer"]);
  await expect(page.getByText("Main banner moved to position 4 of 5.")).toBeAttached();
  await expect(page.getByText("Unsaved changes", { exact: true }).first()).toBeVisible();

  // The arrows still do it, one place at a time.
  await page.getByRole("button", { name: "Move Main banner up" }).click();
  await expect.poll(() => order(page)).toEqual(["Navbar", "ProductGrid", "HeroBanner", "TrustBadges", "Footer"]);
});

test("Escape puts a dragged section back", async ({ page }) => {
  await openSections(page);
  const from = await centre(page, "Main banner");
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 120, { steps: 8 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(300);
  expect(await order(page)).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
  const back = await centre(page, "Main banner");
  expect(Math.abs(back.y - from.y)).toBeLessThan(2);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 560 }, hasTouch: true, isMobile: true });

  test("a finger on the grip moves the section and does not scroll the list", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Only Chromium lets a test move a real finger.");
    await openSections(page, true);
    const from = await centre(page, "Main banner");
    const to = await centre(page, "Product grid");
    const finger = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
      finger.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x: from.x, y }] });
    await touch("touchStart", from.y);
    for (let step = 1; step <= 8; step++) await touch("touchMove", from.y + ((to.y + 6 - from.y) * step) / 8);
    await touch("touchEnd");
    await expect.poll(() => order(page)).toEqual(["Navbar", "ProductGrid", "HeroBanner", "TrustBadges", "Footer"]);
  });
});
