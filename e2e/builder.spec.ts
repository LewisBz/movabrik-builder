import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const PERFUME = "quiero vender perfumes elegantes, estilo oscuro";
const HOME = "tienda de hogar con lámparas y platos de cerámica, estilo claro";
const MOCK_STATE_KEY = "storefront-builder.mock-state";

const demoButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Try the demo" });
const request = (page: Page) => page.getByLabel(/^Describe (your store|the change you want)$/);
const build = (page: Page) => page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ });
const preview = (page: Page) => page.getByRole("region", { name: /Store preview/ });
const lastChange = (page: Page) => page.getByRole("heading", { level: 2, name: "Last change" });
const assistantAlert = (page: Page) => page.getByRole("region", { name: "Assistant" }).getByRole("alert");
const previewNotice = (page: Page) => page.getByRole("region", { name: "Preview", exact: true }).getByText(/New store ready in the preview/);

// The demo runs in this browser: the builder opens with a store and its full catalogue.
async function openDemoBuilder(page: Page) {
  await page.goto("/");
  await demoButton(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await expect(request(page)).toBeVisible();
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

// Edits the mock store kept in this browser, to produce failures the real gateway would answer with.
async function editStoredState(page: Page, edit: "rate-limit" | "sign-out" | "stale-draft") {
  await page.evaluate(
    ([key, kind]) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      const owner = state.session.userId as string;
      if (kind === "rate-limit") {
        const at = new Date().toISOString();
        for (let index = 0; index < 30; index += 1) state.promptLog.push({ userId: owner, at });
      } else if (kind === "sign-out") {
        state.session = null;
      } else {
        const record = state.stores.find((item: { ownerId: string }) => item.ownerId === owner);
        const oldest = state.revisions.find((revision: { storeId: string }) => revision.storeId === record.store.id);
        record.store.draftRevId = oldest.id;
      }
      window.localStorage.setItem(key, JSON.stringify(state));
    },
    [MOCK_STATE_KEY, edit] as const,
  );
}

async function backgroundOf(page: Page): Promise<string> {
  return page.locator("[data-store-canvas] [data-block]").first().evaluate((block) => {
    const canvas = block.closest("[data-store-canvas]") as HTMLElement;
    let node: HTMLElement | null = block as HTMLElement;
    while (node && node !== canvas) {
      const color = getComputedStyle(node).backgroundColor;
      if (color !== "rgba(0, 0, 0, 0)" && color !== "transparent") return color;
      node = node.parentElement;
    }
    return "none";
  });
}

function luminance(color: string): number {
  const [red, green, blue] = (color.match(/\d+(\.\d+)?/g) ?? [0, 0, 0]).slice(0, 3).map((part) => {
    const value = Number(part) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

test.describe("builder", () => {
  test("a Spanish request builds a dark store with products and margins", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await openDemoBuilder(page);
    await expect(page.getByText("Draft saved")).toBeVisible();

    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(lastChange(page)).toBeVisible();
    await expect(page.getByText(`“${PERFUME}”`)).toBeVisible();

    const table = page.getByRole("table", { name: /Profit in view/ });
    await expect(table.getByRole("rowheader", { name: "Average margin" })).toBeVisible();
    await expect(table.getByText("37.5%").first()).toBeVisible();
    expect(luminance(await backgroundOf(page))).toBeLessThan(0.05);
    expect(errors).toEqual([]);
  });

  test("a second request changes the look of the store", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(lastChange(page)).toBeVisible();
    const dark = await backgroundOf(page);

    await request(page).fill(HOME);
    await build(page).click();
    await expect(page.getByText(`“${HOME}”`)).toBeVisible();
    await expect(page.getByRole("button", { name: "Apply change" })).toBeVisible();
    const light = await backgroundOf(page);

    expect(dark).not.toBe(light);
    expect(luminance(light)).toBeGreaterThan(0.7);
  });

  test("phone and desktop previews switch, and the phone sits in a frame", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await page.getByRole("button", { name: "Phone", exact: true }).click();
    await expect(page.getByRole("button", { name: "Phone", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('[data-store-canvas][data-device="phone"]')).toBeAttached();
    const phoneWidth = (await preview(page).boundingBox())!.width;
    expect(phoneWidth).toBeLessThan(440);

    await page.getByRole("button", { name: "Desktop", exact: true }).click();
    await expect(page.locator('[data-store-canvas][data-device="desktop"]')).toBeAttached();
    expect((await preview(page).boundingBox())!.width).toBeGreaterThan(phoneWidth);
  });

  test("the page does not scroll on a wide screen and the panels scroll on their own", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openDemoBuilder(page);
    const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(pageHeight).toBeLessThanOrEqual(0);
    await expect(request(page)).toBeVisible();
    await expect(preview(page)).toBeVisible();
  });

  test("keyboard users reach the preview and can scroll it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openDemoBuilder(page);
    await request(page).focus();
    let reached = false;
    for (let step = 0; step < 80 && !reached; step += 1) {
      await page.keyboard.press("Tab");
      reached = await preview(page).evaluate((node) => node === document.activeElement);
    }
    expect(reached).toBe(true);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("PageDown");
    // Keyboard scrolling is animated, so the position is polled rather than read once.
    await expect
      .poll(() => preview(page).evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
  });

  test("keyboard only: type a request, send it with Ctrl + Enter, then read the result", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await openDemoBuilder(page);
    await request(page).focus();
    await page.keyboard.type(PERFUME);
    await page.keyboard.press("Control+Enter");
    await expect(lastChange(page)).toBeVisible();
    await expect(page.getByRole("table", { name: /Profit in view/ })).toBeVisible();
  });

  test("the narrow layout shows one pane at a time and moves to the preview when a store arrives", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = collectErrors(page);
    await openDemoBuilder(page);

    await expect(page.getByRole("button", { name: "Assistant", pressed: true })).toBeVisible();
    await expect(request(page)).toBeVisible();
    await expect(preview(page)).toBeHidden();

    await page.getByRole("button", { name: "Preview" }).click();
    await expect(preview(page)).toBeVisible();
    await expect(request(page)).toBeHidden();

    await page.getByRole("button", { name: "Assistant" }).click();
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(preview(page)).toBeVisible();
    await expect(previewNotice(page)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("nothing runs wider than a 320 px screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openDemoBuilder(page);
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(previewNotice(page)).toBeVisible();
    const previewOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(previewOverflow).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Assistant" }).click();
    await expect(lastChange(page)).toBeVisible();
    const assistantOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(assistantOverflow).toBeLessThanOrEqual(0);
    await expect(page.getByRole("table", { name: /Profit in view/ })).toBeVisible();
  });

  test("a request that is too short is refused in words", async ({ page }) => {
    await openDemoBuilder(page);
    await request(page).fill("ab");
    await build(page).click();
    await expect(page.getByText("Write at least 3 characters so the assistant has something to build from.")).toBeVisible();
    await expect(request(page)).toHaveValue("ab");
  });

  test("the request limit shows the time to wait and keeps the text", async ({ page }) => {
    await openDemoBuilder(page);
    await editStoredState(page, "rate-limit");
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(assistantAlert(page)).toContainText("You have reached the request limit");
    await expect(assistantAlert(page)).toContainText(/\d+:\d{2}/);
    await expect(build(page)).toBeDisabled();
    await expect(request(page)).toHaveValue(PERFUME);
  });

  test("a session that has ended offers sign-in and keeps the text", async ({ page }) => {
    await openDemoBuilder(page);
    await editStoredState(page, "sign-out");
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(assistantAlert(page)).toContainText("Your session has ended");
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Fbuilder");
    await expect(request(page)).toHaveValue(PERFUME);
  });

  test("a store changed in another tab offers the latest version without losing the text", async ({ page }) => {
    await openDemoBuilder(page);
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(lastChange(page)).toBeVisible();

    await editStoredState(page, "stale-draft");
    await request(page).fill(HOME);
    await build(page).click();
    await expect(assistantAlert(page)).toContainText("The store changed in another tab");
    await page.getByRole("button", { name: "Load the latest version" }).click();
    await expect(assistantAlert(page)).toHaveCount(0);
    await expect(request(page)).toHaveValue(HOME);
    await expect(page.getByText("Draft saved")).toBeVisible();
  });

  test("the builder has no serious or critical accessibility violations", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await request(page).fill(PERFUME);
    await build(page).click();
    await expect(lastChange(page)).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id)).toEqual([]);
  });
});

test("the demo notice says what creating an account does", async ({ page }) => {
  await openDemoBuilder(page);
  await page.getByRole("button", { name: "Account" }).click();
  await expect(page.getByText("Creating an account starts a new store; this one stays here.")).toBeVisible();
});

// What the store in the preview says, so two stores can be told apart.
const shownStore = (page: Page) => page.locator("[data-store-canvas]").innerText();

async function buildStore(page: Page, text: string) {
  const before = await shownStore(page);
  await request(page).fill(text);
  await build(page).click();
  await expect(page.getByText(`“${text}”`)).toBeVisible();
  await expect.poll(() => shownStore(page)).not.toBe(before);
}

async function visitProductsAndReturn(page: Page) {
  const nav = page.getByRole("navigation", { name: "Main" });
  await nav.getByRole("link", { name: "Products" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();
  await nav.getByRole("link", { name: "Builder" }).click();
  await expect(request(page)).toBeVisible();
}

async function openAccountBuilder(page: Page, email = "ana@example.com", storeName = "Casa Luna") {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/create-store");
  await page.getByLabel("Store name").fill(storeName);
  await page.getByRole("button", { name: "Create store" }).click();
  await expect(page).toHaveURL("/builder");
  await expect(request(page)).toBeVisible();
}

// Keeps a tab from hearing about other tabs, so its next request meets a real conflict.
async function deafToOtherTabs(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("storage", (event) => event.stopImmediatePropagation(), true);
  });
}

for (const [account, open] of [
  ["demo", openDemoBuilder],
  ["signed-up", openAccountBuilder],
] as const) {
  test.describe(`the latest draft, ${account} account`, () => {
    test("a built store is still there after leaving, and the next request works", async ({ page }) => {
      await open(page);
      await buildStore(page, PERFUME);
      const built = await shownStore(page);

      await visitProductsAndReturn(page);
      await expect.poll(() => shownStore(page)).toBe(built);
      await buildStore(page, HOME);
      await expect(assistantAlert(page)).toHaveCount(0);
      const second = await shownStore(page);

      await visitProductsAndReturn(page);
      await page.reload();
      await expect(request(page)).toBeVisible();
      await expect.poll(() => shownStore(page)).toBe(second);
      await buildStore(page, PERFUME);
      await expect(assistantAlert(page)).toHaveCount(0);
    });

    test("an editor with nothing unsaved follows a change made in another tab", async ({ page, context }) => {
      await open(page);
      await request(page).fill("half a thought");
      const other = await context.newPage();
      await other.goto("/builder");
      await buildStore(other, PERFUME);

      await expect.poll(() => shownStore(page)).toBe(await shownStore(other));
      await expect(request(page)).toHaveValue("half a thought");
      await buildStore(page, HOME);
      await expect(assistantAlert(page)).toHaveCount(0);
    });

    test("a real conflict offers the other tab's store, and the next request works", async ({ page, context }) => {
      await deafToOtherTabs(page);
      await open(page);
      const other = await context.newPage();
      await other.goto("/builder");
      await buildStore(other, PERFUME);

      await request(page).fill(HOME);
      await build(page).click();
      await expect(assistantAlert(page)).toContainText("The store changed in another tab");
      await page.getByRole("button", { name: "Load the latest version" }).click();
      await expect(assistantAlert(page)).toHaveCount(0);
      await expect.poll(() => shownStore(page)).toBe(await shownStore(other));
      await expect(request(page)).toHaveValue(HOME);
      await buildStore(page, HOME);
      await expect(assistantAlert(page)).toHaveCount(0);
    });
  });
}

test("another account signing in from a second tab never sees the first one's store or request", async ({ page, context }) => {
  await openAccountBuilder(page);
  await request(page).fill("secret plans for Casa Luna");

  const other = await context.newPage();
  await other.goto("/builder");
  await other.getByRole("button", { name: "Account" }).click();
  await other.getByRole("button", { name: "Sign out" }).click();
  await expect(other).toHaveURL("/");
  await openAccountBuilder(other, "luis@example.com", "Taller Norte");

  // The first tab was signed out on the way; opening the builder there shows the second account only.
  await page.goto("/builder");
  await expect(request(page)).toHaveValue("");
  await expect(page.getByText("Casa Luna")).toHaveCount(0);
  await expect(page.getByText("Taller Norte").first()).toBeAttached();
});

test("on a wide screen the result and the margins are on screen without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openDemoBuilder(page);
  await buildStore(page, PERFUME);
  await expect(lastChange(page)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("rowheader", { name: "Average margin" })).toBeInViewport({ ratio: 1 });
  await expect(request(page)).toBeInViewport({ ratio: 1 });
  await expect(build(page)).toBeInViewport({ ratio: 1 });
  await expect(page.locator("[data-store-canvas] [data-block=ProductGrid] li").first()).toBeInViewport();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test("the content starts within 150 px of the top", async ({ page }) => {
    await openDemoBuilder(page);
    const top = (await page.getByRole("region", { name: "Assistant" }).boundingBox())!.y;
    expect(top).toBeLessThanOrEqual(150);
    await expect(page.getByRole("button", { name: "Desktop", exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByRole("button", { name: "Desktop", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveCount(0);
    await page.getByRole("button", { name: "Account" }).click();
    await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  });
});
