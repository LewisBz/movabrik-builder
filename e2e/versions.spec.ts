import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const PERFUME = "quiero vender perfumes elegantes, estilo oscuro";
const HOME = "tienda de hogar con lámparas y platos de cerámica, estilo claro";
const FIRST_CONTACT = "300 123 4567";

const demoButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Try the demo" });
const request = (page: Page) => page.getByLabel(/^Describe (your store|the change you want)$/);
const build = (page: Page) => page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ });
const versionsTab = (page: Page) => page.getByRole("tab", { name: "Versions" });
// Phones have one switch for the three views; wider screens have tabs.
const show = (page: Page, view: string) => page.getByRole("group", { name: "Show" }).getByRole("button", { name: view });
const versionRows = (page: Page) => page.locator("[data-version-row]");
const viewingBar = (page: Page) => page.getByRole("region", { name: "Viewing an earlier version" });
const publishButton = (page: Page) => page.getByRole("button", { name: "Publish", exact: true });

async function openDemoBuilder(page: Page) {
  await page.goto("/");
  await demoButton(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await expect(request(page)).toBeVisible();
}

// Counts the versions the simulated store keeps in this browser. A build is done when one more is there.
async function versionCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const state = JSON.parse(window.localStorage.getItem("storefront-builder.mock-state") ?? "null");
    return state === null ? 0 : (state.revisions as unknown[]).length;
  });
}

async function buildStore(page: Page, text: string) {
  const before = await versionCount(page);
  await request(page).fill(text);
  await build(page).click();
  await expect.poll(() => versionCount(page)).toBe(before + 1);
  await expect(request(page)).toBeEnabled();
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("versions and publishing", () => {
  test("build twice, see three versions, preview the first, go back, restore it, undo", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);
    await buildStore(page, HOME);

    await versionsTab(page).click();
    await expect(versionRows(page)).toHaveCount(3);
    await expect(versionRows(page).first()).toHaveAttribute("aria-current", "true");
    await expect(versionRows(page).first()).toContainText("Draft");

    // Preview the oldest version without changing anything.
    await versionRows(page).last().click();
    await expect(viewingBar(page)).toBeVisible();
    await expect(viewingBar(page)).toContainText("Restoring changes the design, not the product prices.");

    // Back to the draft.
    await viewingBar(page).getByRole("button", { name: "Back to the draft" }).click();
    await expect(viewingBar(page)).toHaveCount(0);

    // Restore the oldest version, then undo.
    await versionRows(page).last().click();
    await viewingBar(page).getByRole("button", { name: "Restore this version" }).click();
    const toast = page.getByRole("region", { name: "Notifications" });
    await expect(toast).toContainText("Restored the version from");
    await expect(versionRows(page).first()).not.toHaveAttribute("aria-current", "true");
    await expect(versionRows(page).last()).toHaveAttribute("aria-current", "true");
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(versionRows(page).first()).toHaveAttribute("aria-current", "true");
    expect(errors).toEqual([]);
  });

  test("publish, open the public store in a second page, build again and publish again", async ({ page, context }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);

    await page.getByRole("button", { name: "Publish", exact: true }).click();
    const first = page.getByRole("dialog", { name: "Publish your store" });
    await first.getByRole("button", { name: "Publish store" }).click();
    const live = page.getByRole("dialog", { name: "Your store is live" });
    await expect(live).toBeVisible();
    const address = await live.getByLabel("Store address").inputValue();
    await live.getByRole("button", { name: "Done" }).click();

    const publicPage = await context.newPage();
    await publicPage.goto(new URL(address).pathname);
    await expect(publicPage.getByRole("main")).toBeVisible();
    const before = await publicPage.getByRole("main").innerText();

    await buildStore(page, HOME);
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Your store is live" })).toBeVisible();
    await page.getByRole("dialog", { name: "Your store is live" }).getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-slot=publish]").getByText("Published", { exact: true })).toBeVisible();

    await expect.poll(() => publicPage.getByRole("main").innerText()).not.toBe(before);
    expect(errors).toEqual([]);
  });

  test("first publication with a WhatsApp number: an invalid one is refused in words, a valid one is saved", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);

    await publishButton(page).click();
    const dialog = page.getByRole("dialog", { name: "Publish your store" });
    await dialog.getByLabel(/WhatsApp number for orders/).fill("12 ab");
    await dialog.getByRole("button", { name: "Publish store" }).click();
    await expect(dialog.getByText("Use digits only, for example 300 123 4567.")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Your store is live" })).toHaveCount(0);

    await dialog.getByLabel(/WhatsApp number for orders/).fill("3001234");
    await dialog.getByRole("button", { name: "Publish store" }).click();
    await expect(dialog.getByText("Enter the 10-digit number without the country code.")).toBeVisible();

    await dialog.getByLabel(/WhatsApp number for orders/).fill(FIRST_CONTACT);
    await dialog.getByRole("button", { name: "Publish store" }).click();
    await expect(page.getByRole("dialog", { name: "Your store is live" })).toBeVisible();
    await page.getByRole("dialog", { name: "Your store is live" }).getByRole("button", { name: "Done" }).click();

    await page.getByRole("button", { name: "Store settings" }).click();
    const settings = page.getByRole("dialog", { name: "Store settings" });
    await expect(settings.getByLabel(/WhatsApp number for orders/)).toHaveValue("3001234567");
  });

  test("keyboard only: the Versions tab opens with the arrow keys and the list moves with them", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);
    await page.getByRole("tab", { name: "Assistant" }).focus();
    // Sections and Design sit between Assistant and Versions, so three steps reach Versions.
    for (let step = 0; step < 3; step += 1) await page.keyboard.press("ArrowRight");
    await expect(versionsTab(page)).toHaveAttribute("aria-selected", "true");
    // The panel itself is a tab stop (WAI-ARIA tabpanel), so Tab may land on it before the list.
    await page.keyboard.press("Tab");
    if (!(await versionRows(page).first().evaluate((element) => element === document.activeElement))) {
      await page.keyboard.press("Tab");
    }
    await expect(versionRows(page).first()).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(versionRows(page).nth(1)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(viewingBar(page)).toBeVisible();
  });

  test("the Versions tab works on a phone, and nothing runs wider than 320 pixels", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);
    // A phone shows one pane at a time: the result moved to the preview, so the assistant side comes back first.
    await show(page, "Versions").click();
    await expect(versionRows(page)).toHaveCount(2);
    await versionRows(page).last().click();
    await expect(viewingBar(page)).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 320, height: 640 });
    const narrow = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(narrow).toBeLessThanOrEqual(320);
  });

  test("the builder with versions and dialogs open has no serious or critical accessibility violations", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemoBuilder(page);
    await buildStore(page, PERFUME);
    await versionsTab(page).click();
    await versionRows(page).last().click();
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(blocking.map((violation) => violation.id)).toEqual([]);
  });

  test("a signed-up account publishes its store the same way", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/signup");
    await page.getByLabel("Email").fill("versions@example.com");
    await page.getByLabel("Password").fill("correct-horse-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL("/create-store");
    await page.getByLabel("Store name").fill("Casa Versiones");
    await page.getByRole("button", { name: "Create store" }).click();
    await expect(page).toHaveURL("/builder");
    await buildStore(page, PERFUME);
    await publishButton(page).click();
    await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
    await expect(page.getByRole("dialog", { name: "Your store is live" })).toBeVisible();
  });
});
