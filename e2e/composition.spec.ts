import AxeBuilder from "@axe-core/playwright";
import { BODY_FONTS, HEADING_FONTS, PALETTE_IDS } from "@/contract";
import { BODY_GLYPHS, BOLD_BODY_GLYPHS, HEADING_GLYPHS, type GlyphWidths } from "@/features/blocks/composition/glyph-widths";
import { expect, test, type Page } from "./fixtures";

const CASES = ["layers", "layers-collage", "layers-longest"] as const;
const WIDTHS = [320, 390, 768, 1200] as const;
const SMALLEST_SIZE = 13;

interface LayerBox {
  readonly id: string;
  readonly text: string;
  readonly fontSize: number;
  // Words written on more than one line.
  readonly cut: readonly string[];
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

// The visible layers of the first composition of the page, and the width of the window.
async function readLayers(page: Page): Promise<{ readonly layers: LayerBox[]; readonly overflow: number; readonly width: number }> {
  return page.evaluate(() => {
    const cutWords = (element: HTMLElement): string[] => {
      const node = document.createTreeWalker(element, NodeFilter.SHOW_TEXT).nextNode();
      return Array.from(node?.textContent?.matchAll(/[^\s-]+/g) ?? []).flatMap((word) => {
        const range = document.createRange();
        if (node === null) return [];
        range.setStart(node, word.index);
        range.setEnd(node, word.index + word[0].length);
        return range.getClientRects().length > 1 ? [word[0]] : [];
      });
    };
    const block = document.querySelector("[data-block='Composition']");
    const layers = Array.from(block?.querySelectorAll<HTMLElement>("[data-layer]") ?? [])
      .filter((element) => element.checkVisibility())
      .map((element) => {
        const { left, right, top, bottom } = element.getBoundingClientRect();
        const fontSize = parseFloat(getComputedStyle(element).fontSize);
        return { id: element.dataset.layer ?? "", text: element.textContent, fontSize, cut: cutWords(element), left, right, top, bottom };
      });
    const { scrollWidth, clientWidth } = document.documentElement;
    return { layers, overflow: scrollWidth - clientWidth, width: clientWidth };
  });
}

test.describe("blocks made of layers", () => {
  for (const width of WIDTHS) {
    test(`fit in ${width} px with every text large enough to read and every word whole`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const sample of CASES) {
        await page.goto(`/dev/blocks?mode=live&case=${sample}`);
        const { layers, overflow, width: available } = await readLayers(page);
        expect(layers.length, sample).toBeGreaterThan(3);
        expect(overflow, sample).toBeLessThanOrEqual(0);
        for (const layer of layers) {
          expect(layer.left, `${sample} ${layer.id}`).toBeGreaterThanOrEqual(0);
          expect(layer.right, `${sample} ${layer.id}`).toBeLessThanOrEqual(available);
          if (layer.text === "") continue;
          expect(layer.fontSize, `${sample} ${layer.id}`).toBeGreaterThanOrEqual(SMALLEST_SIZE);
          // A word is cut only when it does not fit in the smallest size.
          if (layer.fontSize > SMALLEST_SIZE) expect(layer.cut, `${sample} ${layer.id}`).toEqual([]);
        }
      }
    });
  }

  test("no text covers another one on a phone, even when they are side by side on a computer", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    for (const sample of CASES) {
      await page.goto(`/dev/blocks?mode=live&case=${sample}`);
      const texts = (await readLayers(page)).layers.filter((layer) => layer.text !== "").sort((a, b) => a.top - b.top);
      texts.slice(1).forEach((layer, index) => {
        expect(layer.top, `${sample}: ${texts[index]?.id} and ${layer.id}`).toBeGreaterThanOrEqual(texts[index]?.bottom ?? 0);
      });
    }
  });

  test("follow the width of the block, not of the window", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/dev/blocks?mode=live&case=layers&width=375");
    const framed = (await readLayers(page)).layers;
    await page.setViewportSize({ width: 375, height: 900 });
    const alone = (await readLayers(page)).layers;
    const sizes = (layers: readonly LayerBox[]) => layers.map(({ id, left, right, top, bottom }) => [id, Math.round(right - left), Math.round(bottom - top)]);
    expect(sizes(framed)).toEqual(sizes(alone));
  });

  for (const palette of PALETTE_IDS) {
    test(`can be read on every ground: ${palette}`, async ({ page }) => {
      for (const width of [390, 1200]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/dev/blocks?mode=live&case=layers-collage&palette=${palette}`);
        const { violations } = await new AxeBuilder({ page }).include("[data-block='Composition']").analyze();
        const blocking = violations.filter(({ impact }) => impact === "serious" || impact === "critical");
        expect(blocking.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]), `${width} px`).toEqual([]);
      }
    });
  }

  test("do not need JavaScript", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
    const page = await context.newPage();
    await page.goto("/dev/blocks?mode=live&case=layers");
    await expect(page.locator("[data-layer='title']")).toBeVisible();
    await expect(page.locator("[data-layer='button']")).toHaveAttribute("href", "#products");
    await context.close();
  });
});

// The size of a text is limited with a table of letter widths, so the table must not say that a letter is narrower than
// the browser draws it.
test.describe("the table of letter widths matches the fonts", () => {
  HEADING_FONTS.forEach((heading, index) => {
    const body = BODY_FONTS[index % BODY_FONTS.length] ?? BODY_FONTS[0];
    test(`${heading} and ${body}`, async ({ page }) => {
      await page.goto(`/dev/blocks?mode=live&case=layers&heading=${heading}&body=${body}`);
      const narrower = async (layer: string, weight: number, glyphs: GlyphWidths) =>
        page.locator(`[data-layer='${layer}']`).evaluate(
          async (element, table) => {
            // Only the font itself: the one that stands in while it loads is not on every computer.
            const [family = ""] = getComputedStyle(element).fontFamily.split(",");
            // Large, so that a browser that draws letters on whole pixels does not change the result.
            const font = `${table.weight} 1000px ${family}`;
            const loaded = await document.fonts.load(font);
            const context = document.createElement("canvas").getContext("2d");
            if (!context || loaded.length === 0) return ["The font did not load"];
            context.font = font;
            // Half a hundredth of the font size of room for that rounding.
            return table.glyphs.flatMap((width, code) => {
              const letter = String.fromCharCode(32 + code);
              return context.measureText(letter).width / 10 > width + 0.5 ? [letter] : [];
            });
          },
          { weight, glyphs },
        );
      expect(await narrower("title", 400, HEADING_GLYPHS[heading])).toEqual([]);
      expect(await narrower("lead", 400, BODY_GLYPHS[body])).toEqual([]);
      expect(await narrower("button", 700, BOLD_BODY_GLYPHS[body])).toEqual([]);
    });
  });
});
