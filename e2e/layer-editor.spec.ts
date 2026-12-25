import AxeBuilder from "@axe-core/playwright";
import type { Locator } from "@playwright/test";
import { expect, test, type Page } from "./fixtures";

// The editor of a section made of layers, with a real mouse, a real finger and real sizes.

async function openLayers(page: Page, { narrow = false } = {}) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.getByLabel(/^Describe (your store|the change you want)$/)).toBeVisible();
  if (narrow) await page.getByRole("button", { name: "Sections", exact: true }).click();
  else await page.getByRole("tab", { name: "Sections" }).click();
  await page.getByRole("button", { name: /^Main banner/ }).click();
  await page.getByRole("button", { name: "Customize this section" }).click();
  await expect(frame(page, "Title")).toBeVisible();
}

const frame = (page: Page, kind: string) => page.locator("[data-layer-canvas]").getByRole("button", { name: new RegExp(`^${kind}`) });
const layer = (page: Page, id: string) => page.locator(`[data-store-canvas] [data-layer="${id}"]`);

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("not on screen");
  return box;
}

const centre = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({ x: x + width / 2, y: y + height / 2 });

// The size of a cell on screen, from the picture of the demo banner: it takes 6 columns and 12 rows.
async function cell(page: Page) {
  const { width, height } = await boxOf(frame(page, "Picture"));
  return { width: width / 6, height: height / 12 };
}

async function drag(page: Page, from: { x: number; y: number }, by: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by.x / 2, from.y + by.y / 2, { steps: 5 });
  await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 5 });
}

// Saves, publishes and opens the public store.
async function publish(page: Page) {
  await page.getByRole("button", { name: "Save version" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Save/ }).click();
  await expect(page.getByText("Draft saved", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
  const address = await page.getByRole("dialog", { name: "Your store is live" }).getByLabel("Store address").inputValue();
  await page.goto(new URL(address).pathname);
}

// Every frame takes the cells of the layer that it stands for: a picture fills them, and nothing else goes out of them.
// A layer that was let go glides to its cells, so this waits for it.
async function expectFramesOnLayers(page: Page) {
  await expect(async () => {
    const [picture, over] = [await boxOf(layer(page, "image")), await boxOf(page.locator('[data-layer-frame="image"]'))];
    for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(over[side] - picture[side]), side).toBeLessThan(1.5);
    for (const id of ["title", "lead", "button"]) {
      const [cells, inside] = [await boxOf(page.locator(`[data-layer-frame="${id}"]`)), await boxOf(layer(page, id))];
      expect(inside.x, `${id} left`).toBeGreaterThan(cells.x - 1.5);
      expect(inside.y, `${id} top`).toBeGreaterThan(cells.y - 1.5);
      expect(inside.x + inside.width, `${id} right`).toBeLessThan(cells.x + cells.width + 1.5);
      expect(inside.y + inside.height, `${id} bottom`).toBeLessThan(cells.y + cells.height + 1.5);
    }
  }).toPass({ timeout: 3000 });
}

test("a layer dragged with the mouse lands on the grid, and the store shows it there", async ({ page }) => {
  await openLayers(page);
  await expectFramesOnLayers(page);
  const before = await boxOf(frame(page, "Title"));
  const step = await cell(page);
  // Almost one column and a bit more than three rows: it goes to the closest cell.
  await drag(page, centre(before), { x: step.width * 0.9, y: step.height * 3.2 });
  // It follows the pointer while it is held.
  const held = await boxOf(layer(page, "title"));
  expect(Math.abs(held.x - before.x - step.width * 0.9)).toBeLessThan(2);
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(frame(page, "Title"))).x - before.x - step.width)).toBeLessThan(1.5);
  const after = await boxOf(frame(page, "Title"));
  expect(Math.abs(after.y - before.y - step.height * 3)).toBeLessThan(1.5);
  await expectFramesOnLayers(page);
  await expect(page.getByText("Unsaved changes", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => Math.abs((await boxOf(frame(page, "Title"))).x - before.x)).toBeLessThan(1.5);
  await page.keyboard.press("Control+Shift+Z");
  await expect.poll(async () => Math.abs((await boxOf(frame(page, "Title"))).x - after.x)).toBeLessThan(1.5);
});

test("a corner changes the size of a picture, and a side the width of a text", async ({ page }) => {
  await openLayers(page);
  const step = await cell(page);
  const picture = await boxOf(frame(page, "Picture"));
  await frame(page, "Picture").click();
  const corner = await boxOf(page.locator('[data-handle="sw"]'));
  await drag(page, centre(corner), { x: step.width * 2, y: -step.height * 4 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(frame(page, "Picture"))).width - picture.width + step.width * 2)).toBeLessThan(1.5);
  const smaller = await boxOf(frame(page, "Picture"));
  expect(Math.abs(smaller.height - picture.height + step.height * 4)).toBeLessThan(1.5);
  expect(Math.abs(smaller.x + smaller.width - picture.x - picture.width)).toBeLessThan(1.5);

  // The height of a text comes from its words.
  await frame(page, "Text").click();
  await expect(page.locator("[data-handle]")).toHaveCount(2);
  const text = await boxOf(frame(page, "Text"));
  await drag(page, centre(await boxOf(page.locator('[data-handle="e"]'))), { x: -step.width * 3, y: 0 });
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(frame(page, "Text"))).width - text.width + step.width * 3)).toBeLessThan(1.5);
  expect((await boxOf(frame(page, "Text"))).height).toBeGreaterThan(text.height);
  await expectFramesOnLayers(page);
});

test("the block grows with a picture that is pulled below it, before it is let go", async ({ page }) => {
  await openLayers(page);
  const step = await cell(page);
  await frame(page, "Picture").click();
  const [picture, block] = [await boxOf(layer(page, "image")), await boxOf(page.locator("[data-layer-grid]"))];
  await drag(page, centre(await boxOf(page.locator('[data-handle="sw"]'))), { x: 0, y: step.height * 4 });
  await expect.poll(async () => Math.abs((await boxOf(layer(page, "image"))).height - picture.height - step.height * 4)).toBeLessThan(1.5);
  expect((await boxOf(page.locator("[data-layer-grid]"))).height).toBeGreaterThan(block.height + step.height);
  await expectFramesOnLayers(page);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(page.locator("[data-layer-grid]"))).height - block.height)).toBeLessThan(1.5);
  await expectFramesOnLayers(page);
});

test("a text that ends up on another one is marked, and the other one is named", async ({ page }) => {
  await openLayers(page);
  const notice = page.locator("[data-crossed-text]");
  await frame(page, "Title").click();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Title: Welcome to our store is now at column 1 and row 4.")).toBeAttached();
  await expect(notice).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(notice).toHaveText(/Overlaps Text: Carefully chosen/);
  // It is whole on screen, and out of the way of both texts.
  const [says, title, lead, shell] = [await boxOf(notice), await boxOf(layer(page, "title")), await boxOf(layer(page, "lead")), await boxOf(page.locator("[data-store-frame]"))];
  expect(says.y).toBeGreaterThanOrEqual(shell.y);
  expect(says.y + says.height).toBeLessThanOrEqual(Math.min(title.y, lead.y));
  await expectNoProblems(page);
  // Another layer is chosen: the mark on the frames stays.
  await frame(page, "Picture").click();
  await expect(notice).toHaveCount(0);
  await expect(page.locator("[data-crossed]")).toHaveCount(2);
  await page.keyboard.press("Control+z");
  await expect(page.locator("[data-crossed]")).toHaveCount(0);
});

test("layers that could not be downloaded say so, and come when the connection is back", async ({ context, page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).first().click();
  await expect(page.getByLabel("Describe your store")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("tab", { name: "Sections" }).click();
  await page.getByRole("button", { name: /^Main banner/ }).click();
  await page.getByRole("button", { name: "Customize this section" }).click();
  await expect(page.getByText("You appear to be offline")).toBeVisible();

  await context.setOffline(false);
  await expect(frame(page, "Title")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Title: / }).first()).toBeVisible();
});

test("Escape puts a dragged layer back", async ({ page }) => {
  await openLayers(page);
  const before = await boxOf(frame(page, "Picture"));
  await drag(page, centre(before), { x: -160, y: 90 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(layer(page, "image"))).x - before.x)).toBeLessThan(1.5);
  await expectFramesOnLayers(page);
});

test("a click on the store opens the layer that is in front there", async ({ page }) => {
  await openLayers(page);
  await page.getByRole("button", { name: "Back to sections" }).click();
  await expect(page.locator("[data-layer-canvas]")).toHaveCount(0);
  const text = centre(await boxOf(layer(page, "lead")));
  await page.mouse.click(text.x, text.y);
  await expect(frame(page, "Text")).toHaveAttribute("aria-pressed", "true");
  // The arrow keys move it right away.
  await expect(frame(page, "Text")).toBeFocused();
  const box = await boxOf(frame(page, "Text"));
  await page.keyboard.press("ArrowDown");
  await expect.poll(async () => (await boxOf(frame(page, "Text"))).y).toBeGreaterThan(box.y + 4);
  // The panel shows its settings.
  await expect(page.locator("[data-layer-settings] textarea")).toHaveValue("Carefully chosen products, delivered to your door");
});

test("the layers that were placed are the ones that a visitor sees", async ({ page }) => {
  await openLayers(page);
  const step = await cell(page);
  await drag(page, centre(await boxOf(frame(page, "Picture"))), { x: -step.width * 6, y: 0 });
  await page.mouse.up();
  await expect.poll(async () => (await boxOf(layer(page, "image"))).x).toBeLessThan((await boxOf(frame(page, "Picture"))).x + 1.5);
  await publish(page);
  const placed = page.locator('[data-block="Composition"] [data-layer="image"]');
  await expect(placed).toBeVisible();
  const grid = await boxOf(page.locator("[data-layer-grid]"));
  expect(Math.abs((await boxOf(placed)).x - grid.x)).toBeLessThan(1.5);
  // Nothing of the editor goes to the public store.
  await expect(page.locator("[data-layer-frame]")).toHaveCount(0);
});

const PHONE_ORDER = ["title", "lead", "button", "image"];

async function openPhone(page: Page, options = {}) {
  await openLayers(page, options);
  await page.getByRole("button", { name: "Phone" }).click();
  await expect(page.locator('[data-store-canvas][data-device="phone"]')).toBeVisible();
  await expectOrder(page, PHONE_ORDER);
}

// From top to bottom, on screen and for a screen reader, with every frame on its layer.
async function expectOrder(page: Page, ids: readonly string[]) {
  await expect(async () => {
    const drawn = await page.locator("[data-store-canvas] [data-layer]").evaluateAll((all) =>
      all.flatMap((element) => {
        const box = element.getBoundingClientRect();
        return box.height === 0 ? [] : [{ id: element.getAttribute("data-layer"), top: box.top, bottom: box.bottom }];
      }),
    );
    expect(drawn.map(({ id }) => id)).toEqual(ids);
    drawn.slice(1).forEach(({ top }, index) => expect(top).toBeGreaterThanOrEqual((drawn[index]?.bottom ?? 0) - 0.5));
    for (const { id, top, bottom } of drawn) {
      const over = await boxOf(page.locator(`[data-layer-frame="${id}"]`));
      expect(over.y, `${id} top`).toBeLessThan(top + 1.5);
      expect(over.y + over.height, `${id} bottom`).toBeGreaterThan(bottom - 1.5);
    }
  }).toPass({ timeout: 3000 });
}

test("on the phone design a layer that is dragged up changes the order there, and tablets stay as they were", async ({ page }) => {
  await openLayers(page);
  const wide = await boxOf(layer(page, "image"));
  await page.getByRole("button", { name: "Phone" }).click();
  await expectOrder(page, PHONE_ORDER);
  const [picture, title] = [await boxOf(frame(page, "Picture")), await boxOf(frame(page, "Title"))];
  const from = { x: centre(picture).x, y: picture.y + 30 };
  await drag(page, from, { x: 60, y: title.y - picture.y });
  // It goes up with the pointer and never sideways, and a line shows where it would land.
  const held = await boxOf(layer(page, "image"));
  expect(Math.abs(held.y - title.y)).toBeLessThan(2);
  expect(Math.abs(held.x - picture.x)).toBeLessThan(2);
  const line = await boxOf(page.locator("[data-landing]"));
  expect(line.y).toBeLessThan(title.y + 2);
  await page.mouse.up();
  await expect(page.locator("[data-landing]")).toHaveCount(0);
  await expectOrder(page, ["image", "title", "lead", "button"]);

  await page.getByRole("button", { name: "Desktop" }).click();
  await expect.poll(async () => Math.abs((await boxOf(layer(page, "image"))).x - wide.x)).toBeLessThan(1.5);
  expect(Math.abs((await boxOf(layer(page, "image"))).y - wide.y)).toBeLessThan(1.5);
  await page.getByRole("button", { name: "Phone" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expectOrder(page, PHONE_ORDER);
});

test("on the phone design a picture gets another height, and Escape puts a drag back", async ({ page }) => {
  await openPhone(page);
  await frame(page, "Picture").click();
  await expect(page.locator("[data-handle]")).toHaveCount(1);
  const before = await boxOf(layer(page, "image"));
  const handle = page.locator('[data-handle="s"]');
  await drag(page, centre(await boxOf(handle)), { x: 0, y: -before.width * 0.31 });
  // It changes while it is held: three tenths of its width.
  await expect.poll(async () => Math.abs((await boxOf(layer(page, "image"))).height - before.height + before.width * 0.3)).toBeLessThan(2);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(async () => Math.abs((await boxOf(layer(page, "image"))).height - before.height)).toBeLessThan(1.5);
  await drag(page, centre(await boxOf(handle)), { x: 0, y: -before.width * 0.31 });
  await page.mouse.up();
  await expect(page.locator("[data-phone-controls]")).toContainText("50% of the width");
  await expectOrder(page, PHONE_ORDER);

  const title = await boxOf(frame(page, "Title"));
  await drag(page, centre(title), { x: 0, y: 200 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expectOrder(page, PHONE_ORDER);
});

test("a visitor with a phone sees the order of the phone design, and one with a computer the other", async ({ page }) => {
  await openPhone(page);
  await frame(page, "Picture").click();
  for (let step = 0; step < 3; step++) await page.keyboard.press("ArrowUp");
  await expectOrder(page, ["image", "title", "lead", "button"]);
  await expect(frame(page, "Picture")).toBeFocused();
  await frame(page, "Text").focus();
  await page.keyboard.press("Delete");
  await expectOrder(page, ["image", "title", "button"]);
  await expectNoProblems(page);
  await publish(page);
  const shown = page.locator('[data-block="Composition"] [data-layer]:visible');
  const tops = () => shown.evaluateAll((all) => all.map((element) => [element.getAttribute("data-layer"), element.getBoundingClientRect().top] as const));
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(shown).toHaveCount(3);
  const phone = await tops();
  expect([...phone].sort((a, b) => a[1] - b[1]).map(([id]) => id)).toEqual(["image", "title", "button"]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(shown).toHaveCount(4);
  const [picture, title] = [await boxOf(shown.and(page.locator('[data-layer="image"]'))), await boxOf(shown.and(page.locator('[data-layer="title"]')))];
  expect(picture.x).toBeGreaterThan(title.x + title.width - 1);
});

for (const width of [1440, 1024]) {
  test(`has no accessibility problems at ${width}px with a layer open`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openLayers(page);
    await expectNoProblems(page);
    await frame(page, "Picture").click();
    await expectNoProblems(page);
  });
}

async function expectNoProblems(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ html }) => html.slice(0, 160)) }))).toEqual([]);
}

// Moves a real finger over the screen.
async function fingerOf(page: Page) {
  const finger = await page.context().newCDPSession(page);
  return async (from: { x: number; y: number }, by: { x: number; y: number }) => {
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 8; step++) {
      await finger.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x + (by.x * step) / 8, y: from.y + (by.y * step) / 8 }] });
    }
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
}

for (const width of [320, 390]) {
  test.describe(`on a ${width}px phone`, () => {
    test.use({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });

    test("the preview opens in tablet size, and the bar and the floating buttons work over the layers", async ({ page }) => {
      await openLayers(page, { narrow: true });
      await expect(page.getByRole("button", { name: "Tablet" })).toHaveAttribute("aria-pressed", "true");
      const bar = page.getByRole("group", { name: "Layers", exact: true });
      await expect(bar).toContainText("Tap a layer to move it");
      await frame(page, "Title").tap();
      await expect(bar).toContainText("Title: Welcome to our store");
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expectNoProblems(page);
      await bar.getByRole("button", { name: "Remove" }).tap();
      await expect(frame(page, "Title")).toHaveCount(0);
      await page.getByRole("button", { name: "Undo" }).tap();
      await expect(frame(page, "Title")).toBeVisible();
      await frame(page, "Title").tap();
      await bar.getByRole("button", { name: "Edit" }).tap();
      await expect(page.locator("[data-layer-settings] textarea")).toBeFocused();
      await page.getByRole("button", { name: "Preview", exact: true }).tap();
    });

    test("the bar changes the order on the phone design, and hides a layer only there", async ({ page }) => {
      await openPhone(page, { narrow: true });
      const bar = page.getByRole("group", { name: "Layers", exact: true });
      await frame(page, "Title").tap();
      await expect(bar.getByRole("button", { name: "Move up" })).toBeDisabled();
      await bar.getByRole("button", { name: "Move down" }).tap();
      await expectOrder(page, ["lead", "title", "button", "image"]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expectNoProblems(page);
      await bar.getByRole("button", { name: "Hide on phones" }).tap();
      await expectOrder(page, ["lead", "button", "image"]);
      await expect(bar.getByRole("button", { name: "Show on phones" })).toBeVisible();
      await page.getByRole("button", { name: "Tablet" }).tap();
      await expect(frame(page, "Title")).toBeVisible();
    });

    test("a finger finds every layer, also the ones that are drawn small", async ({ page }) => {
      await openLayers(page, { narrow: true });
      for (const id of ["title", "lead", "button", "image"]) {
        const box = await boxOf(page.locator(`[data-layer-frame="${id}"]`));
        const reach = await page.evaluate(
          ({ id, x, middle }) => {
            const answers = (y: number) => document.elementFromPoint(x, y)?.closest("[data-layer-frame]")?.getAttribute("data-layer-frame") === id;
            let [top, bottom] = [middle, middle];
            while (answers(top - 1)) top--;
            while (answers(bottom + 1)) bottom++;
            return bottom - top + 1;
          },
          { id, x: Math.round(box.x + box.width / 2), middle: Math.round(box.y + box.height / 2) },
        );
        expect(reach, id).toBeGreaterThanOrEqual(24);
      }
      // Nothing is on top of another text when a banner has just become layers.
      await expect(page.locator("[data-crossed]")).toHaveCount(0);
    });

    test("a finger drags a layer to another place on the phone design", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "Only Chromium lets a test move a real finger.");
      await openPhone(page, { narrow: true });
      const swipe = await fingerOf(page);
      await frame(page, "Title").tap();
      const [title, button] = [await boxOf(frame(page, "Title")), await boxOf(frame(page, "Button"))];
      await swipe(centre(title), { x: 0, y: button.y - title.y });
      await expectOrder(page, ["lead", "button", "title", "image"]);
    });

    test("a finger moves the layer that was tapped, and scrolls over the others", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "Only Chromium lets a test move a real finger.");
      await openLayers(page, { narrow: true });
      const swipe = await fingerOf(page);
      const scrolled = () => page.locator("[data-store-frame]").evaluate((element) => element.scrollTop);
      const before = await boxOf(frame(page, "Picture"));
      await frame(page, "Picture").tap();
      const step = await cell(page);
      await swipe(centre(before), { x: -step.width * 4, y: 0 });
      await expect.poll(async () => Math.abs((await boxOf(frame(page, "Picture"))).x - before.x + step.width * 4)).toBeLessThan(1.5);
      expect(await scrolled()).toBe(0);

      const title = await boxOf(frame(page, "Title"));
      await swipe(centre({ ...title, width: step.width }), { x: 0, y: -60 });
      await expect.poll(scrolled).toBeGreaterThan(10);
      await expect(frame(page, "Title")).toHaveAttribute("aria-pressed", "false");
    });
  });
}
