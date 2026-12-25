import { expect, test, type Page } from "./fixtures";

// The preview, the badges, the status and the stored state have to tell the same story at every moment.

const PERFUME = "quiero vender perfumes elegantes, estilo oscuro";
const CLOTHES = "ropa casual";

const request = (page: Page) => page.getByLabel(/^Describe (your store|the change you want)$/);
const versionRows = (page: Page) => page.locator("[data-version-row]");
const viewingBar = (page: Page) => page.getByRole("region", { name: "Viewing an earlier version" });
const restoreButton = (page: Page) => page.getByRole("button", { name: "Restore this version" });
const notifications = (page: Page) => page.getByRole("region", { name: "Notifications" });
const undoButton = (page: Page) => notifications(page).getByRole("button", { name: "Undo" });
const hero = (page: Page) => page.getByRole("region", { name: "Preview" }).locator("[data-block=HeroBanner] :is(h1, h2)");

interface Stored {
  readonly versions: number;
  readonly draft: string;
  readonly published: string | null;
}

// The headlines of the draft and of the published version, as the simulated store holds them.
async function stored(page: Page): Promise<Stored> {
  return page.evaluate(() => {
    type Section = { type: string; props: { headline?: string } };
    const state = JSON.parse(window.localStorage.getItem("storefront-builder.mock-state") ?? "null");
    const store = state.stores[state.stores.length - 1].store;
    const headline = (id: string | null) =>
      (state.revisions.find((revision: { id: string }) => revision.id === id)?.snapshot.sections as Section[] | undefined)?.find(
        (section) => section.type === "HeroBanner",
      )?.props.headline ?? null;
    return { versions: state.revisions.length, draft: headline(store.draftRevId)!, published: headline(store.publishedRevId) };
  });
}

async function openDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("main").getByRole("button", { name: "Try the demo" }).click();
  await expect(request(page)).toBeVisible();
}

async function build(page: Page, text: string): Promise<string> {
  const before = await page.evaluate(() => JSON.parse(window.localStorage.getItem("storefront-builder.mock-state")!).revisions.length);
  await request(page).fill(text);
  await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
  await expect.poll(async () => (await stored(page)).versions).toBe(before + 1);
  await expect(request(page)).toBeEnabled();
  const { draft } = await stored(page);
  await expect(hero(page)).toHaveText(draft);
  return draft;
}

// Two builds: perfumes, then clothes. The Versions tab is open.
async function twoStores(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDemo(page);
  const perfume = await build(page, PERFUME);
  const clothes = await build(page, CLOTHES);
  expect(clothes).not.toBe(perfume);
  await page.getByRole("tab", { name: "Versions" }).click();
  return { perfume, clothes };
}

const row = (page: Page, text: string) => versionRows(page).filter({ hasText: text });

async function openVersion(page: Page, text: string) {
  await row(page, text).click();
  await expect(viewingBar(page)).toBeVisible();
}

// Everything on screen agrees with the store.
async function expectDraft(page: Page, headline: string, message: string) {
  await expect(row(page, message)).toContainText("Draft");
  await expect(hero(page)).toHaveText(headline);
  await expect(viewingBar(page)).toHaveCount(0);
  expect((await stored(page)).draft).toBe(headline);
}

// Writes down every state the screen passes through, so a wrong frame cannot slip between two checks.
async function watch(page: Page) {
  await page.evaluate(() => {
    const seen: { hero: string; draft: string }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    const read = () =>
      seen.push({
        hero: document.querySelector("[data-block=HeroBanner] :is(h1, h2)")?.textContent ?? "",
        draft: Array.from(document.querySelectorAll<HTMLElement>("[data-version-row]")).find((item) => /\bDraft\b/.test(item.innerText))?.innerText ?? "",
      });
    read();
    new MutationObserver(read).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}

const seenFrames = (page: Page) => page.evaluate(() => (window as unknown as { seen: { hero: string; draft: string }[] }).seen);

// The simulated server answers in less than half a second, which a slow computer needs for a single click. Its answers
// wait until the test lets them go, so what the page does meanwhile can be seen.
async function holdAnswers(page: Page) {
  await page.evaluate(() => {
    const real = window.setTimeout;
    const held: (() => void)[] = [];
    window.setTimeout = ((run: () => void, ms = 0) => (ms >= 300 ? held.push(run) : real(run, ms))) as typeof window.setTimeout;
    (window as unknown as { letGo: () => void }).letGo = () => {
      window.setTimeout = real;
      for (const run of held) run();
    };
  });
}

const letAnswersGo = (page: Page) => page.evaluate(() => (window as unknown as { letGo: () => void }).letGo());

test.describe("restoring shows the restored store", () => {
  test("restore: the preview never falls back to the replaced store, and moves together with the badges", async ({ page }) => {
    const { perfume } = await twoStores(page);
    await openVersion(page, PERFUME);
    await watch(page);
    await restoreButton(page).click();
    await expect(undoButton(page)).toBeVisible();
    const frames = await seenFrames(page);
    expect([...new Set(frames.map((frame) => frame.hero))]).toEqual([perfume]);
    await expectDraft(page, perfume, PERFUME);
  });

  test("undo, restore again, then build on the restored version", async ({ page }) => {
    const { perfume, clothes } = await twoStores(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);

    await watch(page);
    await undoButton(page).click();
    await expectDraft(page, clothes, CLOTHES);
    for (const frame of await seenFrames(page)) expect(frame.hero).toBe(frame.draft.includes(CLOTHES) ? clothes : perfume);

    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);

    await page.getByRole("tab", { name: "Assistant" }).click();
    await build(page, "tienda de tecnología oscura");
    await expect(page.getByRole("heading", { name: "Last change" })).toBeVisible();
  });

  test("restore the published version: the status and the publish control follow", async ({ page }) => {
    const { perfume, clothes } = await twoStores(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
    await page.getByRole("dialog", { name: "Your store is live" }).getByRole("button", { name: "Done" }).click();

    await openVersion(page, CLOTHES);
    await restoreButton(page).click();
    await expectDraft(page, clothes, CLOTHES);
    await expect(page.getByText("Unpublished changes")).toBeVisible();

    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);
    await expect(page.getByText("Draft saved")).toBeVisible();
    await expect(page.locator("[data-slot=publish]").getByText("Published", { exact: true })).toBeVisible();
    expect((await stored(page)).published).toBe(perfume);
  });

  test("restore then reload, and restore then leave and come back", async ({ page }) => {
    const { perfume, clothes } = await twoStores(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);
    await page.reload();
    await page.getByRole("tab", { name: "Versions" }).click();
    await expectDraft(page, perfume, PERFUME);

    await openVersion(page, CLOTHES);
    await restoreButton(page).click();
    await expectDraft(page, clothes, CLOTHES);
    await page.getByRole("link", { name: "Products", exact: true }).click();
    await expect(page).toHaveURL("/products");
    // An Undo that belongs to the page just left would do nothing, so it goes with it.
    await expect(undoButton(page)).toHaveCount(0);
    await page.goBack();
    await page.getByRole("tab", { name: "Versions" }).click();
    await expectDraft(page, clothes, CLOTHES);
  });

  test("a second tab follows a restore and an undo, and its own restore wins over an old Undo", async ({ page, context }) => {
    const { perfume, clothes } = await twoStores(page);
    const other = await context.newPage();
    await other.setViewportSize({ width: 1440, height: 900 });
    await other.goto("/builder");
    await other.getByRole("tab", { name: "Versions" }).click();
    await expectDraft(other, clothes, CLOTHES);

    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expectDraft(page, perfume, PERFUME);
    await expectDraft(other, perfume, PERFUME);

    await openVersion(other, "Initial draft");
    await restoreButton(other).click();
    await expect(row(page, "Initial draft")).toContainText("Draft");
    await undoButton(page).click();
    await expect(notifications(page)).toContainText("Undo is not available");
    await expect(hero(page)).toHaveText((await stored(page)).draft);
    await expect(hero(other)).toHaveText((await stored(page)).draft);
  });
});

test.describe("publication dialogs", () => {
  test("a double click on Publish leaves the dialog open and publishes nothing", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openDemo(page);
    await build(page, PERFUME);
    await page.getByRole("button", { name: "Publish", exact: true }).dblclick();
    await expect(page.getByRole("dialog", { name: "Publish your store" })).toBeVisible();
    await page.waitForTimeout(600);
    await expect(page.getByRole("dialog", { name: "Publish your store" })).toBeVisible();
    expect((await stored(page)).published).toBeNull();
  });
});

test.describe("hostile use", () => {
  async function published(page: Page) {
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
    await page.getByRole("dialog", { name: "Your store is live" }).getByRole("button", { name: "Done" }).click();
  }

  test("a build cannot be started over a restore, and a restore cannot be started over a build", async ({ page }) => {
    const { perfume } = await twoStores(page);
    await openVersion(page, PERFUME);
    await holdAnswers(page);
    await restoreButton(page).click();
    await page.getByRole("tab", { name: "Assistant" }).click();
    await expect(page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ })).toBeDisabled();
    await letAnswersGo(page);
    await page.getByRole("tab", { name: "Versions" }).click();
    await expectDraft(page, perfume, PERFUME);

    await page.getByRole("tab", { name: "Assistant" }).click();
    await request(page).fill("tienda de tecnología oscura");
    await holdAnswers(page);
    await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
    await page.getByRole("tab", { name: "Versions" }).click();
    await row(page, CLOTHES).click();
    await expect(restoreButton(page)).toBeDisabled();
  });

  test("while publishing, restore and build wait instead of ignoring the click", async ({ page }) => {
    await twoStores(page);
    await published(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expect(notifications(page)).toContainText("Restored");
    await openVersion(page, CLOTHES);
    await page.getByRole("button", { name: /^Publish/ }).click();
    await expect(restoreButton(page)).toBeDisabled({ timeout: 300 });
    await page.getByRole("tab", { name: "Assistant" }).click();
    await expect(page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ })).toBeDisabled({ timeout: 300 });
  });

  test("signing out during a publication leaves no message from the page that was left", async ({ page }) => {
    await twoStores(page);
    await published(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await expect(notifications(page)).toContainText("Restored");
    await page.getByRole("button", { name: "Account" }).click();
    // Both requests are in flight together: the sign out is answered first.
    await page.evaluate(() => {
      const click = (name: RegExp) => Array.from(document.querySelectorAll("button")).find((button) => name.test(button.textContent ?? ""))!.click();
      click(/^Sign out$/);
      click(/^Publish$/);
    });
    await expect(page).toHaveURL("/");
    await page.waitForTimeout(1500);
    await expect(page.getByText("Not published")).toHaveCount(0);
    await expect(undoButton(page)).toHaveCount(0);
  });

  test("leaving in the middle of a build or a restore and coming back shows what the store holds", async ({ page }) => {
    const { perfume } = await twoStores(page);
    await openVersion(page, PERFUME);
    await restoreButton(page).click();
    await page.getByRole("link", { name: "Products", exact: true }).click();
    await expect(page).toHaveURL("/products");
    await page.goBack();
    await page.getByRole("tab", { name: "Versions" }).click();
    await expectDraft(page, perfume, PERFUME);

    await page.getByRole("tab", { name: "Assistant" }).click();
    const before = (await stored(page)).versions;
    await request(page).fill("tienda de tecnología oscura");
    await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
    await page.getByRole("link", { name: "Products", exact: true }).click();
    await expect(page).toHaveURL("/products");
    await page.goBack();
    await expect(page).toHaveURL("/builder");
    await page.goForward();
    await expect(page).toHaveURL("/products");
    await page.goBack();
    await expect.poll(async () => (await stored(page)).versions).toBe(before + 1);
    await expect.poll(async () => hero(page).innerText()).toBe((await stored(page)).draft);
    await expect(page.getByText("Draft saved")).toBeVisible();
  });

  test("a build in one tab and a restore in the other end with both showing the stored draft", async ({ page, context }) => {
    await twoStores(page);
    const other = await context.newPage();
    await other.setViewportSize({ width: 1440, height: 900 });
    await other.goto("/builder");
    await other.getByRole("tab", { name: "Versions" }).click();
    await openVersion(other, PERFUME);
    await page.getByRole("tab", { name: "Assistant" }).click();
    await request(page).fill("tienda de tecnología oscura");
    await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
    await restoreButton(other).click();
    await expect(notifications(other)).toContainText("Restored");
    await page.waitForTimeout(1500);
    const { draft } = await stored(page);
    await expect(hero(page)).toHaveText(draft);
    await expect(hero(other)).toHaveText(draft);
    await expect(viewingBar(other)).toHaveCount(0);
  });
});
