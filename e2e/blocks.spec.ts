import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";

const PALETTES = ["ivory-ink", "midnight-gold", "ember-red"] as const;
const ALIGNMENTS = ["left", "center"] as const;

test.describe("store blocks sample", () => {
  for (const palette of PALETTES) {
    for (const alignment of ALIGNMENTS) {
      test(`has no serious or critical accessibility violations: ${palette}, ${alignment}`, async ({ page }) => {
        await page.goto(`/dev/blocks?palette=${palette}&alignment=${alignment}`);

        const results = await new AxeBuilder({ page }).analyze();
        const blocking = results.violations.filter(
          (violation) => violation.impact === "serious" || violation.impact === "critical",
        );

        expect(blocking.map((violation) => violation.id)).toEqual([]);
      });
    }
  }

  test("the menu opens, moves with the keyboard, and closes on a choice", async ({ page, browserName }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/dev/blocks");

    const summary = page.locator("summary", { hasText: "Menu" });
    await summary.focus();
    await page.keyboard.press("Enter");

    const details = page.locator("details", { has: summary });
    await expect(details).toHaveAttribute("open", "");
    // Reaching links with Tab is a setting in Safari, off by default, and no key combination turns it on in every
    // WebKit build. There the link is focused directly, which still proves that it takes focus and Enter follows it.
    if (browserName === "webkit") await page.getByRole("link", { name: "Products" }).first().focus();
    else await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Products" }).first()).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(details).not.toHaveAttribute("open", "");
  });

  test("the menu closes on Escape and returns focus to its summary", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/dev/blocks");

    const summary = page.locator("summary", { hasText: "Menu" });
    await summary.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect(page.locator("details", { has: summary })).not.toHaveAttribute("open", "");
    await expect(summary).toBeFocused();
  });

  test("the same 375 frame in a 1280 window lays out like a 375 window", async ({ page, browser }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dev/blocks?width=375");
    const wide = await layoutOf(page);

    const narrowPage = await browser.newPage({ viewport: { width: 375, height: 900 } });
    await narrowPage.goto("/dev/blocks?width=375");
    const narrow = await layoutOf(narrowPage);
    await narrowPage.close();

    expect(wide.frameWidth).toBe(375);
    expect(narrow.frameWidth).toBe(375);
    expect(wide.blocks).toEqual(narrow.blocks);
  });

  for (const alignment of ALIGNMENTS) {
    test(`has no horizontal overflow at 320px with the longest texts: ${alignment}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`/dev/blocks?case=max&alignment=${alignment}`);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("a broken section leaves the rest of the store visible in preview", async ({ page }) => {
    await page.goto("/dev/blocks?case=broken");

    await expect(page.getByText("The Trust badges block could not be shown.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /Welcome|Fragrances|Fragrancias|Bienvenido/ }).first()).toBeVisible();
    await expect(page.getByText("Made with Movabrik Builder")).toBeVisible();
  });

  test("a broken section leaves the rest of the store visible with JavaScript disabled", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/dev/blocks?case=broken");

    await expect(page.getByText("The Trust badges block could not be shown.")).toBeVisible();
    await expect(page.getByText("Made with Movabrik Builder")).toBeVisible();
    await expect(page.locator("[data-block='ProductGrid']")).toBeAttached();
    await context.close();
  });
});

for (const javaScriptEnabled of [true, false]) {
  const script = javaScriptEnabled ? "with JavaScript" : "without JavaScript";

  test.describe(`store blocks on the server, ${script}`, () => {
    test.use({ javaScriptEnabled });

    for (const mode of ["live", "preview"] as const) {
      test(`shows every section in place: ${mode}`, async ({ page }) => {
        await page.goto(`/dev/blocks?mode=${mode}`);

        for (const block of ["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]) {
          await expect(page.locator(`[data-block='${block}']`)).toBeVisible();
        }
      });

      test(`a section that throws takes nothing else with it: ${mode}`, async ({ page }) => {
        const response = await page.goto(`/dev/blocks?case=throws&mode=${mode}`);

        expect(response?.status()).toBe(200);
        for (const block of ["Navbar", "HeroBanner", "TrustBadges", "Footer"]) {
          await expect(page.locator(`[data-block='${block}']`)).toBeVisible();
        }
        await expect(page.locator("[data-block='ProductGrid']")).toHaveCount(0);
        await expect(page.getByText("The Product grid block could not be shown.")).toHaveCount(mode === "preview" ? 1 : 0);
        await expect(page.locator("[data-store-renderer] a[href='#products']")).toHaveCount(0);
      });

      // The element sits inside the product grid, so the block function itself does not throw.
      for (const nested of ["server-client", "server-only"]) {
        test(`an element inside a block that fails on the server takes only its block: ${nested}, ${mode}`, async ({ page }) => {
          const errors: string[] = [];
          page.on("pageerror", (error) => errors.push(error.message));
          page.on("console", (message) => {
            if (message.type() === "error") errors.push(message.text());
          });

          const response = await page.goto(`/dev/blocks?case=${nested}&mode=${mode}`);

          expect(response?.status()).toBe(200);
          for (const block of ["Navbar", "HeroBanner", "TrustBadges", "Footer"]) {
            await expect(page.locator(`[data-block='${block}']`)).toBeVisible();
          }
          await expect(page.locator("[data-block='ProductGrid']")).toHaveCount(0);
          await expect(page.getByText("The Product grid block could not be shown.")).toHaveCount(mode === "preview" ? 1 : 0);
          // No link of a live store may lead nowhere, whether the block was dropped before or after links were built.
          if (mode === "live") {
            const dead = await page
              .locator("[data-store-renderer] a[href^='#']")
              .evaluateAll((links) => links.filter((link) => !document.getElementById(link.getAttribute("href")?.slice(1) ?? "")).length);
            expect(dead).toBe(0);
          }
          expect(errors).toEqual([]);
        });
      }
    }
  });
}

// A published store is cached, and there an error on the server must not turn the page into a 500.
for (const javaScriptEnabled of [true, false]) {
  test.describe(`cached store pages, ${javaScriptEnabled ? "with" : "without"} JavaScript`, () => {
    test.use({ javaScriptEnabled, hydrationWait: javaScriptEnabled });

    for (const nested of ["server-client", "server-only"]) {
      test(`answers 200 with every other block: ${nested}`, async ({ page }) => {
        const response = await page.goto(`/dev/cached-blocks/${nested}`);

        expect(response?.status()).toBe(200);
        for (const block of ["Navbar", "HeroBanner", "TrustBadges", "Footer"]) {
          await expect(page.locator(`[data-block='${block}']`)).toBeVisible();
        }
        await expect(page.locator("[data-block='ProductGrid']")).toHaveCount(0);
      });
    }
  });
}

test.describe("store blocks headings and links", () => {
  for (const sampleCase of ["default", "nohero", "bare", "empty", "throws"]) {
    test(`a live store has exactly one h1: ${sampleCase}`, async ({ page }) => {
      await page.goto(`/dev/blocks?mode=live&case=${sampleCase}`);

      await expect(page.locator("[data-block='Footer']")).toBeVisible();
      await expect(page.locator("h1")).toHaveCount(1);
    });

    test(`a preview emits no h1 of its own: ${sampleCase}`, async ({ page }) => {
      await page.goto(`/dev/blocks?case=${sampleCase}`);

      await expect(page.locator("[data-block='Footer']")).toBeVisible();
      await expect(page.locator("[data-store-renderer] h1")).toHaveCount(0);
    });
  }

  test("a live store with no products links to no catalogue", async ({ page }) => {
    await page.goto("/dev/blocks?mode=live&case=empty");

    await expect(page.locator("[data-block='Footer']")).toBeVisible();
    await expect(page.locator("a[href='#products']")).toHaveCount(0);
  });
});

async function layoutOf(page: Page) {
  // Sections stream in behind their Suspense boundaries, so wait for the last one before measuring.
  await page.locator("[data-block='Footer']").waitFor();
  return page.evaluate(() => {
    const root = document.querySelector<HTMLElement>("[data-store-renderer]");
    const frame = root?.getBoundingClientRect();
    if (!root || !frame) throw new Error("store renderer missing");
    const blocks = Array.from(root.querySelectorAll<HTMLElement>("[data-block]")).map((element) => {
      const box = element.getBoundingClientRect();
      return {
        block: element.dataset.block,
        x: Math.round(box.left - frame.left),
        y: Math.round(box.top - frame.top),
        width: Math.round(box.width),
        height: Math.round(box.height),
      };
    });
    return { frameWidth: Math.round(frame.width), blocks };
  });
}
