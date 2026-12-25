import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "./fixtures";

const demoButton = (page: Page) => page.getByRole("main").getByRole("button", { name: "Try the demo" });
const preview = (page: Page) => page.getByRole("region", { name: /Store preview/ });
const canvas = (page: Page) => page.locator("[data-store-canvas]");
const hero = (page: Page) => canvas(page).locator("[data-block=HeroBanner] :is(h1, h2)").first();
const saveButton = (page: Page) => page.getByRole("button", { name: "Save version", exact: true }).first();
const discardButton = (page: Page) => page.getByRole("button", { name: "Discard changes", exact: true });
const headlineField = (page: Page) => page.getByLabel("Headline", { exact: true });
const backToList = (page: Page) => page.getByRole("button", { name: "Back to sections" });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });
// The one switch of a narrow screen.
const nav = (page: Page, name: string) => page.getByRole("group", { name: "Show" }).getByRole("button", { name, exact: true });
const leaveDialog = (page: Page) => page.getByRole("dialog", { name: "Leave with unsaved changes?" });
const recoveryDialog = (page: Page) => page.getByRole("dialog", { name: "Recover your unsaved changes?" });
const saveDialog = (page: Page) => page.getByRole("dialog", { name: "Save version" });

// The demo runs in this browser: the builder opens with a store and its catalogue.
async function openDemo(page: Page) {
  await page.goto("/");
  await demoButton(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await expect(preview(page).or(page.getByLabel(/^Describe (your store|the change you want)$/)).first()).toBeAttached();
}

async function openEditor(page: Page) {
  await openDemo(page);
  await tab(page, "Sections").click();
}

const blockRow = (page: Page, label: string) => page.getByRole("button", { name: new RegExp(`^${label}`) }).first();

async function openForm(page: Page, label: string) {
  if (await backToList(page).isVisible()) await backToList(page).click();
  await blockRow(page, label).click();
  await expect(page.getByRole("heading", { name: `Edit ${label}` })).toBeVisible();
}

const openHeroForm = (page: Page) => openForm(page, "Main banner");

async function editHeadline(page: Page, text: string) {
  await openHeroForm(page);
  await headlineField(page).fill(text);
  await expect(hero(page)).toHaveText(text);
}

// The browser buttons, without waiting for a page to load: a held move never loads one.
const back = (page: Page) => page.evaluate(() => window.history.back());
const forward = (page: Page) => page.evaluate(() => window.history.forward());
const holdsBack = (page: Page) => page.evaluate(() => "navigation" in window && !navigator.vendor.startsWith("Apple"));

async function save(page: Page) {
  await saveButton(page).click();
  await saveDialog(page).getByRole("button", { name: "Save version" }).click();
  await expect(saveDialog(page)).toHaveCount(0);
}

async function secondTab(context: BrowserContext): Promise<Page> {
  const other = await context.newPage();
  await other.goto("/builder");
  await expect(other.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
  await tab(other, "Sections").click();
  return other;
}

const order = (page: Page) =>
  canvas(page)
    .locator("[data-block]")
    .evaluateAll((items) => items.map((item) => item.getAttribute("data-block")));

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

test.describe("manual editing", () => {
  test("editing the headline shows in the preview at once and is saved as a Manual version", async ({ page }) => {
    const errors = collectErrors(page);
    await openEditor(page);
    // Nothing to save yet, so there is nothing to press.
    await expect(saveButton(page)).toHaveCount(0);
    await editHeadline(page, "Shoes for every day");
    await expect(page.getByText("Unsaved changes", { exact: true }).first()).toBeVisible();
    await save(page);
    await expect(saveButton(page)).toHaveCount(0);

    await tab(page, "Versions").click();
    await expect(page.getByText("Manual").first()).toBeVisible();
    await expect(page.getByText("Draft saved", { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("an invalid value keeps the text in the field and the preview keeps the last valid headline", async ({ page }) => {
    await openEditor(page);
    await openHeroForm(page);
    const before = await hero(page).textContent();

    await headlineField(page).fill("   ");
    await expect(page.getByText("Write something here.").first()).toBeVisible();
    await expect(headlineField(page)).toHaveValue("   ");
    await expect(hero(page)).toHaveText(before ?? "");
    await expect(saveButton(page)).toBeDisabled();

    // Moving to another block keeps the wrong text and says where the problem is.
    await openForm(page, "Header");
    await page.getByRole("button", { name: /Main banner: Headline/ }).click();
    await expect(headlineField(page)).toHaveValue("   ");

    // Discarding brings the stored text back into the open field.
    await discardButton(page).click();
    await page.getByRole("button", { name: "Discard changes" }).last().click();
    await expect(headlineField(page)).toHaveValue(before ?? "");
    await expect(page.getByText("Write something here.")).toHaveCount(0);
  });

  test("a text over the limit is reported and not stored", async ({ page }) => {
    await openEditor(page);
    await openHeroForm(page);
    const before = await hero(page).textContent();
    await headlineField(page).fill("x".repeat(81));
    await expect(page.getByText("Keep it to 80 characters or fewer.").first()).toBeVisible();
    await expect(hero(page)).toHaveText(before ?? "");
    await headlineField(page).fill("x".repeat(80));
    await expect(hero(page)).toHaveText("x".repeat(80));
  });

  // The text that runs furthest past the store, in pixels.
  const spill = (page: Page) =>
    canvas(page).evaluate((node) => {
      const right = node.getBoundingClientRect().right;
      const left = node.getBoundingClientRect().left;
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let worst = 0;
      while (walker.nextNode()) {
        range.selectNodeContents(walker.currentNode);
        for (const rect of range.getClientRects()) worst = Math.max(worst, rect.right - right, left - rect.left);
      }
      return Math.round(worst);
    });

  for (const device of ["Desktop", "Phone"] as const) {
    test(`the longest words stay inside the store: ${device} layout`, async ({ page }) => {
      await openEditor(page);
      await page.getByRole("button", { name: device, exact: true }).click();
      const fields: readonly (readonly [string, string, number])[] = [
        ["Header", "Store name", 60],
        ["Main banner", "Headline", 80],
        ["Main banner", "Subheadline", 160],
        ["Main banner", "Button text", 30],
        ["Product grid", "Title", 60],
        ["Trust badges", "Badge 1 text", 40],
        ["Footer", "Closing text", 200],
        ["Footer", "Contact", 120],
      ];
      for (const [block, label, max] of fields) {
        await openForm(page, block);
        await page.getByRole("textbox", { name: label, exact: true }).fill("W".repeat(max));
      }
      expect(await spill(page)).toBeLessThanOrEqual(0);
    });
  }

  test("moving a block keeps focus on the same button and announces the new place", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Move Product grid up" }).click();
    await expect(page.getByRole("button", { name: "Move Product grid up" })).toBeFocused();
    await expect(page.getByRole("status").filter({ hasText: "Product grid moved to position 2" })).toHaveCount(1);
    const moved = await order(page);
    expect(moved.indexOf("ProductGrid")).toBeLessThan(moved.indexOf("HeroBanner"));
  });

  test("arrows that can never act are left out, and one that cannot act now says why", async ({ page }) => {
    await openEditor(page);
    await expect(page.getByRole("button", { name: /Move (Header|Footer)/ })).toHaveCount(0);
    const blocked = page.getByRole("button", { name: "Move Main banner up" });
    await expect(blocked).toHaveAttribute("aria-disabled", "true");
    await expect(blocked).toHaveCSS("opacity", "0.35");
    await blocked.click({ force: true });
    await expect(page.getByText("The Header always stays first.", { exact: true }).first()).toBeVisible();
  });

  test("the form takes the place of the list and Back returns to the row", async ({ page }) => {
    await openEditor(page);
    await openHeroForm(page);
    await expect(page.getByRole("heading", { name: "Edit Main banner" })).toBeFocused();
    await expect(page.getByRole("heading", { name: "Sections in your store" })).toHaveCount(0);
    await expect(headlineField(page)).toBeInViewport();
    await backToList(page).click();
    await expect(blockRow(page, "Main banner")).toBeFocused();
  });

  test("pictures are small enough to compare, two to a row", async ({ page }) => {
    await openEditor(page);
    await openHeroForm(page);
    const options = page.getByRole("radiogroup", { name: "Picture" }).getByRole("radio");
    const first = (await options.nth(0).boundingBox())!;
    const second = (await options.nth(1).boundingBox())!;
    expect(second.y).toBe(first.y);
    expect(first.height).toBeLessThan(200);
  });

  test("removing a block offers Undo, and Undo brings it back", async ({ page }) => {
    await openEditor(page);
    const blocks = canvas(page).locator("[data-block=TrustBadges]");
    await expect(blocks).toHaveCount(1);
    await page.getByRole("button", { name: "Remove Trust badges" }).click();
    await expect(blocks).toHaveCount(0);
    await page.getByRole("region", { name: "Notifications" }).getByRole("button", { name: "Undo", exact: true }).click();
    await expect(blocks).toHaveCount(1);
  });

  test("everything can be removed down to one block, which then says it has to stay", async ({ page }) => {
    await openEditor(page);
    for (const label of ["Header", "Main banner", "Product grid", "Trust badges"]) {
      await page.getByRole("button", { name: `Remove ${label}` }).click();
    }
    await expect(canvas(page).locator("[data-block]")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Remove Footer" })).toBeDisabled();
    await expect(page.getByText("A store needs at least one section, so this one cannot be removed.")).toBeVisible();
    await save(page);
    await expect(canvas(page).locator("[data-block]")).toHaveCount(1);
  });

  test("a store takes ten blocks and no more", async ({ page }) => {
    await openEditor(page);
    for (let count = 5; count < 10; count += 1) {
      await page.getByRole("button", { name: "Add section" }).click();
      await page.getByRole("button", { name: /^Main banner Large/ }).click();
      await backToList(page).click();
    }
    await expect(canvas(page).locator("[data-block]")).toHaveCount(10);
    await expect(page.getByText("A store can have at most 10 sections. Remove one to add another.")).toBeVisible();
    await page.getByRole("button", { name: "Add section" }).click();
    await page.getByRole("button", { name: /^Main banner A store can have/ }).click({ force: true });
    await expect(canvas(page).locator("[data-block]")).toHaveCount(10);
    await save(page);
  });

  test("adding a block places it before the footer, and fast clicks do not break the order", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Add section" }).click();
    await page.getByRole("button", { name: /^Main banner Large/ }).dblclick();
    const after = await order(page);
    expect(after[0]).toBe("Navbar");
    expect(after.at(-1)).toBe("Footer");
    expect(after.filter((type) => type === "HeroBanner").length).toBeGreaterThan(1);
  });

  test("choosing a colour changes the preview and the choice is announced by the radio group", async ({ page }) => {
    await openEditor(page);
    await tab(page, "Design").click();
    const ember = page.getByRole("radio", { name: "Ember red" });
    await ember.click();
    await expect(ember).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("radio", { name: "Ivory ink" })).toHaveAttribute("aria-checked", "false");
    const background = await canvas(page).locator(".store-theme").first().evaluate((node) => getComputedStyle(node).backgroundColor);
    expect(background).toBe("rgb(15, 15, 16)");
  });

  test("the editor passes axe without serious or critical violations", async ({ page }) => {
    await openEditor(page);
    for (const step of [async () => {}, () => openHeroForm(page), () => headlineField(page).fill(" ")]) {
      await step();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
      expect(serious.map((violation) => violation.id)).toEqual([]);
    }
  });
});

// Real mouse positions over the preview: the right block is chosen, its form opens and the outline is on it.
async function clickBlock(page: Page, type: string, touch = false) {
  const block = canvas(page).locator(`[data-block=${type}]`);
  await block.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const frame = (await preview(page).boundingBox())!;
  const box = (await block.boundingBox())!;
  const x = Math.max(box.x, frame.x) + Math.min(box.width, frame.width) / 2;
  const y = (Math.max(box.y, frame.y) + Math.min(box.y + box.height, frame.y + frame.height)) / 2;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function expectOutlined(page: Page, type: string) {
  const outlined = await canvas(page)
    .locator("[data-block]")
    .evaluateAll((items) =>
      items
        .filter((item) => getComputedStyle(item, "::after").boxShadow !== "none")
        .map((item) => {
          const after = getComputedStyle(item, "::after");
          return { type: item.getAttribute("data-block"), width: parseFloat(after.width), block: (item as HTMLElement).offsetWidth };
        }),
    );
  expect(outlined.map((item) => item.type)).toEqual([type]);
  expect(Math.abs(outlined[0]!.width - outlined[0]!.block)).toBeLessThanOrEqual(1);
}

const BLOCKS = [
  ["Navbar", "Header"],
  ["HeroBanner", "Main banner"],
  ["ProductGrid", "Product grid"],
  ["TrustBadges", "Trust badges"],
  ["Footer", "Footer"],
] as const;

test.describe("choosing a block in the preview", () => {
  for (const device of ["Desktop", "Phone"] as const) {
    for (const palette of ["Ivory ink", "Ember red"]) {
      test(`selects the block under the pointer: ${device} frame, ${palette}`, async ({ page }) => {
        await openDemo(page);
        await tab(page, "Design").click();
        await page.getByRole("radio", { name: palette }).click();
        await page.getByRole("button", { name: device, exact: true }).click();
        for (const [type, label] of BLOCKS) {
          await clickBlock(page, type);
          await expect(page.getByRole("heading", { name: `Edit ${label}` })).toBeVisible();
          await expectOutlined(page, type);
        }
      });
    }
  }

  test("choosing from the list scrolls the preview to the block", async ({ page }) => {
    await openEditor(page);
    await openForm(page, "Footer");
    await expect(canvas(page).locator("[data-block=Footer]")).toBeInViewport();
    await expectOutlined(page, "Footer");
  });

  test.describe("by touch", () => {
    test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

    test("a tap opens the form, and the preview shows the outline again", async ({ page }) => {
      await openDemo(page);
      for (const [type, label] of BLOCKS) {
        await nav(page, "Preview").click();
        await clickBlock(page, type, true);
        await expect(page.getByRole("heading", { name: `Edit ${label}` })).toBeVisible();
        await nav(page, "Preview").click();
        await expectOutlined(page, type);
        await expect(canvas(page).locator(`[data-block=${type}]`)).toBeInViewport();
      }
    });
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true });

  test("one switch, and saving appears only with changes without moving the content down", async ({ page }) => {
    await openDemo(page);
    await expect(page.getByRole("tab")).toHaveCount(0);
    await nav(page, "Sections").click();
    const panel = page.getByRole("tabpanel");
    const top = (await panel.boundingBox())!.y;
    await expect(saveButton(page)).toHaveCount(0);

    await openHeroForm(page);
    await headlineField(page).fill("On the phone");
    await expect(saveButton(page)).toBeVisible();
    await expect(discardButton(page)).toBeVisible();
    expect((await panel.boundingBox())!.y).toBe(top);
    expect(top).toBeLessThanOrEqual(150);

    await page.setViewportSize({ width: 320, height: 640 });
    for (const view of ["Assistant", "Sections", "Design", "Versions", "Preview"]) {
      await expect(nav(page, view)).toBeInViewport({ ratio: 1 });
    }
    await expect(saveButton(page)).toBeInViewport({ ratio: 1 });
    await expect(discardButton(page)).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await nav(page, "Preview").click();
    await expect(hero(page)).toHaveText("On the phone");
  });
});

test.describe("unsaved work", () => {
  // Where Back cannot be held safely (no Navigation API, or WebKit, whose history gets out of step after a held move)
  // it leaves at once, and the unsaved edits are offered back as soon as the editor is opened again.
  test("Back asks first where the browser allows it; the edits are kept either way", async ({ page }) => {
    await openEditor(page);
    await editHeadline(page, "Kept through Back");
    const canHoldBack = await holdsBack(page);

    await back(page);
    if (canHoldBack) {
      await expect(leaveDialog(page)).toBeVisible();
      await leaveDialog(page).getByRole("button", { name: "Stay" }).click();
      await expect(page).toHaveURL("/builder");
      await expect(hero(page)).toHaveText("Kept through Back");

      await back(page);
      await leaveDialog(page).getByRole("button", { name: "Leave" }).click();
      await expect(page).toHaveURL("/");
    } else {
      await expect(page).toHaveURL("/");
    }

    await forward(page);
    await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    await expect(hero(page)).toHaveText("Kept through Back");
  });

  test("Forward asks first too", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Products" }).click();
    await expect(page).toHaveURL("/products");
    await back(page);
    await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
    await tab(page, "Sections").click();
    await editHeadline(page, "Kept through Forward");

    const canHoldForward = await holdsBack(page);
    // Forward needs somewhere to go: the editor was reached by Back, so the products page is still ahead.
    await forward(page);
    if (canHoldForward) {
      await expect(leaveDialog(page)).toBeVisible();
      await leaveDialog(page).getByRole("button", { name: "Stay" }).click();
    } else {
      await expect(page).toHaveURL("/products");
      await back(page);
      await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    }
    await expect(page).toHaveURL("/builder");
    await expect(hero(page)).toHaveText("Kept through Forward");
  });

  test("links of the header and the demo notice ask first", async ({ page }) => {
    await openEditor(page);
    await editHeadline(page, "Not saved yet");
    for (const link of [
      page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Products" }),
      page.getByRole("link", { name: "Create an account" }),
    ]) {
      await link.click();
      await leaveDialog(page).getByRole("button", { name: "Stay" }).click();
      await expect(leaveDialog(page)).toHaveCount(0);
      await expect(hero(page)).toHaveText("Not saved yet");
    }
  });

  async function signIn(page: Page, email: string) {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("mock-password-1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
    await expect(preview(page)).toBeVisible();
  }

  async function signOut(page: Page) {
    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
  }

  test("signing out asks first, and the edits are offered back to that account only", async ({ page }) => {
    await signIn(page, "owner.esencia@example.test");
    await tab(page, "Sections").click();
    await editHeadline(page, "Before signing out");

    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await leaveDialog(page).getByRole("button", { name: "Stay" }).click();
    await expect(hero(page)).toHaveText("Before signing out");

    await signOut(page);
    await leaveDialog(page).getByRole("button", { name: "Leave" }).click();
    await expect(page).toHaveURL("/");

    await signIn(page, "owner.urbano@example.test");
    await expect(recoveryDialog(page)).toHaveCount(0);
    await expect(hero(page)).not.toHaveText("Before signing out");
    await signOut(page);
    await expect(page).toHaveURL("/");

    await signIn(page, "owner.esencia@example.test");
    await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    await expect(hero(page)).toHaveText("Before signing out");
  });

  test("the account menu asks before creating an account, and says what a demo loses on sign out", async ({ page }) => {
    await openEditor(page);
    await editHeadline(page, "Demo edit");
    await page.getByRole("button", { name: "Account" }).click();
    await page.getByRole("banner").getByRole("link", { name: "Create an account" }).click();
    await leaveDialog(page).getByRole("button", { name: "Stay" }).click();
    await signOut(page);
    if (!(await leaveDialog(page).isVisible())) await signOut(page);
    await expect(leaveDialog(page)).toContainText("A demo store cannot be opened again after signing out");
  });

  test("a reload warns, and the text that was wrong comes back with the rest", async ({ page }) => {
    await openEditor(page);
    await editHeadline(page, "Recovered headline");
    await page.getByLabel("Button text").fill("   ");
    const asked: string[] = [];
    page.on("dialog", (dialog) => {
      asked.push(dialog.type());
      void dialog.accept();
    });
    await page.reload();
    expect(asked).toEqual(["beforeunload"]);
    await expect(recoveryDialog(page)).toContainText("One field still needs a fix");
    // Escape does not answer for the user.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(recoveryDialog(page)).toBeVisible();
    await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    await tab(page, "Sections").click();
    await expect(hero(page)).toHaveText("Recovered headline");
    await openHeroForm(page);
    await expect(page.getByLabel("Button text")).toHaveValue("   ");
  });

  test("closing the tab keeps the edits, and Discard them removes them for good", async ({ page, context }) => {
    await openEditor(page);
    await editHeadline(page, "Closed with the tab");
    const other = await context.newPage();
    await page.close();
    await other.goto("/builder");
    await recoveryDialog(other).getByRole("button", { name: "Discard them" }).click();
    await expect(recoveryDialog(other)).toHaveCount(0);
    await expect(hero(other)).not.toHaveText("Closed with the tab");
    await other.reload();
    await expect(other.getByRole("heading", { level: 1, name: "Builder" })).toBeVisible();
    await expect(recoveryDialog(other)).toHaveCount(0);
  });

  test("an open tab keeps its edits to itself, and another tab cannot remove them", async ({ page, context }) => {
    await openEditor(page);
    await editHeadline(page, "Only in the first tab");
    const other = await secondTab(context);
    await expect(recoveryDialog(other)).toHaveCount(0);
    await openHeroForm(other);
    await headlineField(other).fill("Only in the second tab");
    await discardButton(other).click();
    await other.getByRole("button", { name: "Discard changes" }).last().click();

    await page.reload();
    await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    await expect(hero(page)).toHaveText("Only in the first tab");
  });
});

test.describe("versions, publishing and a second tab", () => {
  test("publishing with unsaved edits saves them first, publishes what is on screen and says so", async ({ page, context }) => {
    await openEditor(page);
    await editHeadline(page, "Published straight from the editor");
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("dialog", { name: "Publish your store" }).getByRole("button", { name: "Publish store" }).click();
    const live = page.getByRole("dialog", { name: "Your store is live" });
    await expect(live).toContainText("Your unsaved changes were saved as a new version first");
    const address = await live.getByLabel("Store address").inputValue();
    await live.getByRole("button", { name: "Done" }).click();
    await expect(saveButton(page)).toHaveCount(0);

    const visitor = await context.newPage();
    await visitor.goto(new URL(address).pathname);
    await expect(visitor.getByRole("heading", { name: "Published straight from the editor" })).toBeVisible();
  });

  test("a wrong field stops publishing", async ({ page }) => {
    await openEditor(page);
    await openHeroForm(page);
    await headlineField(page).fill(" ");
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    const first = page.getByRole("dialog", { name: "Publish your store" });
    await first.getByRole("button", { name: "Publish store" }).click();
    await expect(first.getByRole("alert")).toContainText("Fix the highlighted fields first");
  });

  test("viewing, restoring and building with unsaved edits ask first", async ({ page }) => {
    await openEditor(page);
    await editHeadline(page, "Second version");
    await save(page);
    await openHeroForm(page);
    await headlineField(page).fill("Not saved");

    await tab(page, "Versions").click();
    await page.locator("[data-version-row]").last().click();
    const view = page.getByRole("dialog", { name: "View another version?" });
    await view.getByRole("button", { name: "View version" }).click();
    const bar = page.getByRole("region", { name: "Viewing an earlier version" });
    await bar.getByRole("button", { name: "Restore this version" }).click();
    const replace = page.getByRole("dialog", { name: "Replace your unsaved changes?" });
    await replace.getByRole("button", { name: "Keep editing" }).click();
    await bar.getByRole("button", { name: "Back to the draft" }).click();
    await expect(hero(page)).toHaveText("Not saved");

    await tab(page, "Assistant").click();
    await page.getByLabel(/^Describe (your store|the change you want)$/).fill("a dark perfume shop");
    await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
    await replace.getByRole("button", { name: "Keep editing" }).click();
    await expect(hero(page)).toHaveText("Not saved");
    await page.getByRole("button", { name: /^(Build my store|Rebuild store)$/ }).click();
    await replace.getByRole("button", { name: "Build and replace" }).click();
    // The assistant works after manual edits, and nothing of the old edit stays behind.
    await expect(page.getByRole("heading", { level: 2, name: "Last change" })).toBeVisible();
    await expect(hero(page)).not.toHaveText("Not saved");
    await expect(saveButton(page)).toHaveCount(0);
    await tab(page, "Sections").click();
    await openHeroForm(page);
    await expect(headlineField(page)).toHaveValue((await hero(page).textContent()) ?? "");
  });

  test("a renamed store offers its name to the header", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Store settings" }).click();
    const settings = page.getByRole("dialog", { name: "Store settings" });
    await settings.getByLabel("Store name").fill("Casa Clara");
    await settings.getByRole("button", { name: "Save settings" }).click();
    await page.getByRole("button", { name: "Use in the Header" }).click();
    await expect(canvas(page).locator("[data-block=Navbar]")).toContainText("Casa Clara");
    await expect(saveButton(page)).toBeVisible();
    await openForm(page, "Header");
    await expect(page.getByRole("textbox", { name: "Store name" })).toHaveValue("Casa Clara");
  });

  async function conflict(page: Page, context: BrowserContext) {
    await openEditor(page);
    await editHeadline(page, "Edited here");
    const other = await secondTab(context);
    await openHeroForm(other);
    await headlineField(other).fill("Edited elsewhere");
    await save(other);
    // One more edit after the other tab saved: it is still based on the version it started from.
    await headlineField(page).fill("Edited here again");
    await saveButton(page).click();
    await saveDialog(page).getByRole("button", { name: "Save version" }).click();
    await expect(saveDialog(page).getByText("A newer version was saved elsewhere")).toBeVisible();
    // Only the two ways out that can work are offered.
    await expect(saveDialog(page).getByRole("button", { name: "Save version" })).toHaveCount(0);
  }

  test("a save from another tab is a conflict: mine can be saved on top", async ({ page, context }) => {
    await conflict(page, context);
    await saveDialog(page).getByRole("button", { name: "Save my edits on top" }).click();
    await expect(saveDialog(page)).toHaveCount(0);
    await expect(hero(page)).toHaveText("Edited here again");
    await expect(page.getByText("Draft saved", { exact: true }).first()).toBeVisible();
  });

  test("a save from another tab is a conflict: the latest can be loaded, and mine brought back", async ({ page, context }) => {
    await conflict(page, context);
    await saveDialog(page).getByRole("button", { name: "Load latest version" }).click();
    await expect(hero(page)).toHaveText("Edited elsewhere");
    await expect(recoveryDialog(page)).toContainText("saved again after these edits");
    await recoveryDialog(page).getByRole("button", { name: "Recover changes" }).click();
    await expect(hero(page)).toHaveText("Edited here again");
    // Recovered edits still ask before writing over the other tab's version.
    await saveButton(page).click();
    await saveDialog(page).getByRole("button", { name: "Save version" }).click();
    await expect(saveDialog(page).getByText("A newer version was saved elsewhere")).toBeVisible();
  });

  test("publishing over another tab's save publishes nothing", async ({ page, context }) => {
    await openEditor(page);
    await editHeadline(page, "Mine");
    const other = await secondTab(context);
    await openHeroForm(other);
    await headlineField(other).fill("Theirs");
    await save(other);
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    const first = page.getByRole("dialog", { name: "Publish your store" });
    await first.getByRole("button", { name: "Publish store" }).click();
    await expect(first.getByRole("alert")).toContainText("nothing was published");
    await expect(hero(page)).toHaveText("Mine");
  });
});

test.describe("stores with something missing", () => {
  test("a wrong text stays with its badge when another badge is removed", async ({ page }) => {
    await openEditor(page);
    await openForm(page, "Trust badges");
    await page.getByLabel("Badge 3 text").fill("y".repeat(41));
    await page.getByRole("button", { name: "Remove badge 1" }).click();
    await expect(page.getByLabel("Badge 2 text")).toHaveValue("y".repeat(41));
    await expect(canvas(page).locator("[data-block=TrustBadges]")).not.toContainText("Cash on delivery");
  });

  test("without a hero the other blocks are still edited and previewed", async ({ page }) => {
    await openEditor(page);
    await page.getByRole("button", { name: "Remove Main banner" }).click();
    await expect(canvas(page).locator("[data-block=HeroBanner]")).toHaveCount(0);
    await openForm(page, "Product grid");
    await page.getByRole("textbox", { name: "Title" }).fill("Everything we sell");
    await expect(canvas(page).locator("[data-block=ProductGrid]")).toContainText("Everything we sell");
    await clickBlock(page, "Footer");
    await expect(page.getByRole("heading", { name: "Edit Footer" })).toBeVisible();
  });

  test("showing only featured products follows the ones ticked", async ({ page }) => {
    await openEditor(page);
    await openForm(page, "Product grid");
    await page.getByRole("radio", { name: "Featured only" }).click();
    const grid = canvas(page).locator("[data-block=ProductGrid] li");
    await page.getByRole("checkbox").first().check();
    await expect(grid).toHaveCount(1);
    await page.getByRole("checkbox").first().uncheck();
    await expect(grid).not.toHaveCount(1);
    await save(page);
  });

  test("a newly created store can be edited and saved", async ({ page }) => {
    await page.goto("/signup");
    await page.getByLabel("Email").fill("new.owner@example.test");
    await page.getByLabel("Password").fill("mock-password-1");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByLabel("Store name").fill("Empty Shelves");
    await page.getByRole("button", { name: "Create store" }).click();
    await expect(preview(page)).toBeVisible();
    await tab(page, "Sections").click();
    await openForm(page, "Product grid");
    await page.getByRole("textbox", { name: "Title" }).fill("Coming soon");
    await expect(canvas(page).locator("[data-block=ProductGrid]")).toContainText("Coming soon");
    await save(page);
    await expect(saveButton(page)).toHaveCount(0);
  });
});
