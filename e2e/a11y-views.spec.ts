import type { Locator } from "@playwright/test";
import { expect, test, type Page } from "./fixtures";

// Ways of seeing the screen that automatic checks do not cover: zoomed to 200%, looser text spacing, forced colours
// and reduced motion.
const PROMPT = "quiero vender perfumes elegantes, estilo oscuro";

async function build(page: Page) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await page.getByLabel(/^Describe (your store|the change you want)$/).fill(PROMPT);
  await page.getByRole("button", { name: "Build my store" }).click();
  await expect(page.getByText(/New store ready in the preview/).first()).toBeAttached();
}

// 1280 by 720 at 200% zoom.
test.describe("at 200% zoom", () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test("the result of a build is not squeezed behind the request box", async ({ page }) => {
    await build(page);
    await page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Assistant", exact: true }).click();

    await expect(page.getByText(`“${PROMPT}”`)).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Apply change" }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Apply change" })).toBeInViewport({ ratio: 1 });
  });
});

// The text spacing of WCAG 1.4.12: what a reader may force onto any page.
const SPACING =
  "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-bottom: 2em !important }";

// Names of choices that no longer fit where they are, and so are cut off.
const cutOff = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((elements) =>
    elements
      .filter((element) => element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1)
      .map((element) => element.textContent),
  );

test("with looser text spacing the names of fonts, shapes and pictures stay whole", async ({ page }) => {
  await build(page);
  await page.addStyleTag({ content: SPACING });
  await page.getByRole("tab", { name: "Design", exact: true }).click();
  expect(await cutOff(page, "[role=radio] span")).toEqual([]);

  await page.getByRole("tab", { name: "Sections", exact: true }).click();
  await page.getByRole("button", { name: /^Main banner/ }).click();
  await expect(page.getByRole("radiogroup").first()).toBeVisible();
  expect(await cutOff(page, "[role=radio] span")).toEqual([]);
});

test.describe("with forced colours", () => {
  test.use({ forcedColors: "active" });

  // The backgrounds are taken away, so a control has to show its edge and a chosen one has to differ in another way.
  const edged = (element: Element) => {
    const style = getComputedStyle(element);
    return parseFloat(style.borderTopWidth) > 0 || (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0);
  };
  const lines = (element: Element) => {
    const style = getComputedStyle(element);
    return `${style.borderBottomWidth} ${style.borderBottomColor} ${style.outlineStyle} ${style.outlineColor}`;
  };

  test("filled buttons keep an edge and the current choice still shows", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
    await page.getByLabel(/^Describe (your store|the change you want)$/).fill(PROMPT);
    const build = page.getByRole("button", { name: "Build my store" });
    expect(await build.evaluate(edged)).toBe(true);
    await build.click();
    await expect(page.getByRole("heading", { name: "Last change" })).toBeVisible();
    expect(await page.getByRole("button", { name: "Publish", exact: true }).evaluate(edged)).toBe(true);

    const pairs: ReadonlyArray<readonly [Locator, Locator]> = [
      [page.getByRole("tab", { name: "Assistant", exact: true }), page.getByRole("tab", { name: "Design", exact: true })],
      [page.getByRole("button", { name: "Desktop", exact: true }), page.getByRole("button", { name: "Phone", exact: true })],
      [
        page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Builder" }),
        page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Orders" }),
      ],
    ];
    for (const [chosen, other] of pairs) {
      expect(await chosen.evaluate(lines)).not.toBe(await other.evaluate(lines));
    }

    await page.getByRole("tab", { name: "Design", exact: true }).click();
    const radios = page.getByRole("radiogroup").first().getByRole("radio");
    expect(await radios.and(page.locator("[aria-checked=true]")).evaluate(lines)).not.toBe(
      await radios.and(page.locator("[aria-checked=false]")).first().evaluate(lines),
    );
  });

  test("the store's own buttons keep an edge", async ({ page }) => {
    await page.goto("/s/casa-esencia");
    await expect(page.getByRole("button", { name: "Add to cart" }).first()).toBeVisible();
    expect(await page.getByRole("button", { name: "Add to cart" }).first().evaluate(edged)).toBe(true);
    expect(await page.getByRole("link", { name: "Shop now" }).evaluate(edged)).toBe(true);
    await page.getByRole("button", { name: "Add to cart" }).first().click();
    await page.getByRole("button", { name: "Cart, 1 item" }).click();
    expect(await page.getByRole("button", { name: "Place order" }).evaluate(edged)).toBe(true);
  });
});
