import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("UI sample page", () => {
  test("has no serious or critical accessibility violations", async ({ page }) => {
    await page.goto("/dev/ui");

    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter(
      (violation) => violation.impact === "serious" || violation.impact === "critical",
    );

    expect(blocking.map((violation) => violation.id)).toEqual([]);
  });

  test("opens the dialog from the keyboard, closes it with Escape and returns focus", async ({ page }) => {
    await page.goto("/dev/ui");

    const trigger = page.getByRole("button", { name: "Open dialog" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Rename store" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Store name" })).toBeFocused();

    await page.keyboard.press("Escape");

    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("moves between tabs with the arrow keys", async ({ page }) => {
    await page.goto("/dev/ui");

    const products = page.getByRole("tab", { name: "Products" });
    await products.focus();
    await page.keyboard.press("ArrowRight");

    await expect(page.getByRole("tab", { name: "Orders" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Orders" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel", { name: "Orders" })).toBeVisible();
  });

  test("has no horizontal overflow at 320px wide", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto("/dev/ui");

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});

// jsdom applies no CSS, so what the visitor actually sees is checked here.
test.describe("UI sample page visuals", () => {
  const switches = [
    { use: "uncontrolled", name: "Send order alerts", initial: true },
    { use: "controlled", name: "Accept new orders", initial: false },
  ];

  for (const { use, name, initial } of switches) {
    test(`keeps the ${use} switch text, knob, colour and state in agreement`, async ({ page }) => {
      await page.goto("/dev/ui");

      const input = page.getByRole("switch", { name });
      const label = page.locator("label").filter({ has: input });
      const track = input.locator("xpath=following-sibling::span[last()]");
      const knob = track.locator("span");

      const expectState = async (on: boolean) => {
        await expect(input).toBeChecked({ checked: on });
        await expect(label.getByText("On", { exact: true })).toBeVisible({ visible: on });
        await expect(label.getByText("Off", { exact: true })).toBeVisible({ visible: !on });
        // The knob rests 2px from the left edge when off and 2px from the right edge when on.
        await expect
          .poll(async () => {
            const [outer, inner] = [await track.boundingBox(), await knob.boundingBox()];
            return outer && inner ? Math.round(inner.x - outer.x) : null;
          })
          .toBe(on ? 22 : 2);
        await expect(track).toHaveCSS("background-color", on ? "rgb(20, 32, 28)" : "rgb(154, 168, 162)");
      };

      await expectState(initial);
      await label.click();
      await expectState(!initial);
      await input.press("Space");
      await expectState(initial);
    });
  }

  test("keeps the logo readable on light and dark surfaces", async ({ page }) => {
    await page.goto("/dev/ui");

    const logos = await page.locator("span:has(> svg > rect)").evaluateAll((elements) => {
      const luminance = (colour: string) => {
        const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map((value) => {
          const channel = Number(value) / 255;
          return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const ratio = (a: string, b: string) => {
        const [light = 0, dark = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (light + 0.05) / (dark + 0.05);
      };
      return elements.map((logo) => {
        let surface: Element | null = logo;
        while (surface && getComputedStyle(surface).backgroundColor === "rgba(0, 0, 0, 0)") {
          surface = surface.parentElement;
        }
        const background = surface ? getComputedStyle(surface).backgroundColor : "rgb(255, 255, 255)";
        const [first, , third] = [...logo.querySelectorAll("rect")].map((rect) =>
          ratio(getComputedStyle(rect).fill, background),
        );
        return {
          dark: luminance(background) < 0.2,
          blocks: Math.min(first ?? 0, third ?? 0),
          name: ratio(getComputedStyle(logo).color, background),
        };
      });
    });

    expect(logos.map((logo) => logo.dark)).toEqual([false, true]);
    for (const logo of logos) {
      expect(logo.blocks).toBeGreaterThanOrEqual(3);
      expect(logo.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("lists the smartphone icon", async ({ page }) => {
    await page.goto("/dev/ui");

    await expect(page.getByRole("listitem").filter({ hasText: "Smartphone" }).locator("svg")).toBeVisible();
  });

  for (const width of [375, 1280]) {
    test(`lays out short and long toasts at ${width}px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/dev/ui");

      for (const name of ["Show success", "Show error", "Show long message"]) {
        await page.getByRole("button", { name }).click();
      }
      const region = page.getByRole("region", { name: "Notifications" });
      const toasts = region.locator(":scope > div");
      await expect(toasts).toHaveCount(3);

      for (const toast of await toasts.all()) {
        // Nothing spills out of the card or off the screen, even a file name with no break points.
        const spill = await toast.evaluate((element) =>
          Math.max(...[element, ...element.querySelectorAll("p")].map((node) => node.scrollWidth - node.clientWidth)),
        );
        expect(spill).toBeLessThanOrEqual(0);
        const card = await toast.boundingBox();
        expect(card!.x).toBeGreaterThanOrEqual(0);
        expect(card!.x + card!.width).toBeLessThanOrEqual(width);

        // The dismiss button lines up with the first line of the title.
        await expect
          .poll(async () => {
            const title = await toast.locator("p").first().boundingBox();
            const button = await toast.getByRole("button", { name: "Dismiss notification" }).boundingBox();
            return title && button ? Math.abs(button.y + button.height / 2 - (title.y + 12)) : null;
          })
          .toBeLessThanOrEqual(1);
      }
    });
  }
});
