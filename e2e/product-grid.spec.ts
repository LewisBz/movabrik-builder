import { expect, test, type Page } from "./fixtures";

// The product grid shares its left and right edges with its title: cards fill the row and keep one size, and a short
// last row starts at the left. Checked on the sample page from a phone to a large screen.
const WIDTHS = [320, 375, 768, 1280, 1920] as const;
const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 12] as const;
const COLUMNS = [2, 3, 4] as const;

// The merchant's columns are the most a wide store shows. Fewer products than columns, or three products in two
// columns, take as many columns as there are products.
function expectedColumns(count: number, columns: number, width: number): number {
  const most = count < columns || (count === 3 && columns === 2) ? Math.min(count, 4) : columns;
  if (width >= 1280 || most <= 2) return most;
  if (width >= 768) return most === 4 && count === 4 ? 2 : 3;
  return 2;
}

async function measure(page: Page) {
  return page.evaluate(() => {
    const block = document.querySelector("[data-block=ProductGrid]");
    const list = block?.querySelector("ul");
    const title = block?.querySelector("h2");
    if (!list || !title) throw new Error("No product grid on the page");
    const edges = (element: Element) => {
      const box = element.getBoundingClientRect();
      return { left: Math.round(box.left), right: Math.round(box.right), top: Math.round(box.top), width: Math.round(box.width) };
    };
    const cards = Array.from(list.children).map((card) => {
      const image = card.firstElementChild;
      const price = card.querySelector(".tabular-nums");
      if (!image || !price) throw new Error("A card has no picture or no price");
      return { ...edges(card), image: edges(image).width, price: edges(price).top };
    });
    return {
      title: edges(title),
      list: edges(list),
      cards,
      overflows: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
}

for (const width of WIDTHS) {
  test(`title and cards share their edges at ${width}px, for any number of products and columns`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const columns of COLUMNS) {
      for (const count of COUNTS) {
        const label = `${count} products, ${columns} columns`;
        await page.goto(`/dev/blocks?mode=live&count=${count}&columns=${columns}`);
        const { title, list, cards, overflows } = await measure(page);
        const perRow = expectedColumns(count, columns, width);
        const first = cards.slice(0, perRow);

        expect(overflows, label).toBe(false);
        expect(cards, label).toHaveLength(count);
        expect(title.left, label).toBe(list.left);
        expect(title.right, label).toBe(list.right);
        expect(first.filter((card) => card.top === first[0]?.top), label).toHaveLength(perRow);
        expect(cards[perRow]?.top ?? Infinity, label).toBeGreaterThan(first[0]?.top ?? 0);
        expect(Math.abs((first.at(-1)?.right ?? 0) - list.right), label).toBeLessThanOrEqual(1);
        for (const [index, card] of cards.entries()) {
          // Equal size, and each row, the short one included, starts at the left edge.
          expect(Math.abs(card.width - (cards[0]?.width ?? 0)), label).toBeLessThanOrEqual(1);
          expect(card.left, label).toBe(cards[index % perRow]?.left);
          if (index % perRow === 0) expect(Math.abs(card.left - list.left), label).toBeLessThanOrEqual(1);
          // Prices line up across a row whatever the length of the titles.
          expect(card.price, label).toBe(cards[index - (index % perRow)]?.price);
          // Cards never grow without limit, on any screen.
          expect(card.image, label).toBeLessThanOrEqual(580);
        }
      }
    }
  });
}

test("every block keeps its content inside the same edges on a large screen", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/dev/blocks?mode=live&case=max");

  const edges = await page.evaluate(() => {
    const left = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Nothing matches ${selector}`);
      return Math.round(element.getBoundingClientRect().left);
    };
    return {
      navbar: left("[data-block=Navbar] h1, [data-block=Navbar] p"),
      hero: left("[data-block=HeroBanner] h1, [data-block=HeroBanner] h2"),
      grid: left("[data-block=ProductGrid] h2"),
      trust: left("[data-block=TrustBadges] li"),
      footer: left("[data-block=Footer] p"),
    };
  });

  expect(Object.values(edges)).toEqual(Array(5).fill(edges.grid));

  const right = await page.evaluate(() => {
    const edge = (selector: string) => Math.round(document.querySelector(selector)?.getBoundingClientRect().right ?? 0);
    return { grid: edge("[data-block=ProductGrid] ul"), picture: edge("[data-block=HeroBanner] img") };
  });
  expect(right.picture).toBe(right.grid);
});

test("the hero headline does not shrink on a larger screen", async ({ page }) => {
  const sizeAt = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/s/casa-esencia");
    return page.locator("[data-block=HeroBanner] h1").evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
  };

  const laptop = await sizeAt(1280);
  expect(await sizeAt(1920)).toBeGreaterThanOrEqual(laptop);
});

test("buttons of a published store line up across a row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/s/casa-esencia");
  await expect(page.getByRole("button", { name: "Add to cart" }).first()).toBeVisible();

  const rows = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll("[data-block=ProductGrid] li"));
    const byRow = new Map<number, Set<number>>();
    for (const card of cards) {
      const top = Math.round(card.getBoundingClientRect().top);
      const button = card.querySelector("button");
      if (!button) throw new Error("A card has no button");
      byRow.set(top, (byRow.get(top) ?? new Set()).add(Math.round(button.getBoundingClientRect().top)));
    }
    return Array.from(byRow.values(), (tops) => tops.size);
  });

  expect(rows.length).toBeGreaterThan(0);
  expect(rows.every((size) => size === 1)).toBe(true);
});
