import { expect, test, type Page } from "@playwright/test";

const ESENCIA = "/s/casa-esencia";
const STATE_KEY = "storefront-builder.mock-state";
const HEADLINE = "Fragrances that define you";
const FIRST = "Amber oud 50 ml";
const FEATURED = `state.revisions.find((rev) => rev.id === "rev-esencia-2").snapshot.sections.find((s) => s.type === "ProductGrid").props.featuredProductIds`;

const CASES = [
  { name: "one featured product unpriced", id: "unpriced", gone: [FIRST], edit: `for (const p of state.products) if (p.id === ${FEATURED}[0]) p.price = 0;` },
  { name: "one featured product removed", id: "removed", gone: [FIRST], edit: `state.products = state.products.filter((p) => p.id !== ${FEATURED}[0]);` },
  { name: "every featured product unpriced", id: "all-unpriced", gone: [FIRST], edit: `for (const p of state.products) if (${FEATURED}.includes(p.id)) p.price = 0;` },
] as const;

// Changes the stored state from another tab, as the merchant would.
async function editElsewhere(page: Page, body: string) {
  const other = await page.context().newPage();
  await other.goto("/s/nido-hogar");
  await expect.poll(() => other.evaluate((key) => window.localStorage.getItem(key), STATE_KEY)).not.toBeNull();
  await other.evaluate(
    ([key, source]) => {
      const state = JSON.parse(window.localStorage.getItem(key) ?? "null");
      new Function("state", source)(state);
      window.localStorage.setItem(key, JSON.stringify(state));
    },
    [STATE_KEY, body] as const,
  );
  await other.close();
}

async function expectStore(page: Page, gone: readonly string[], heading = HEADLINE) {
  await expect(page.getByRole("heading", { name: "This store is not available" })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.locator('[data-block="Footer"]')).toBeVisible();
  for (const title of gone) await expect(page.getByRole("heading", { name: title })).toHaveCount(0);
}

test.describe("a published store never disappears", () => {
  for (const { name, id, gone, edit } of CASES) {
    test(`server path, ${name}`, async ({ browser }) => {
      const context = await browser.newContext({ javaScriptEnabled: false });
      const page = await context.newPage();
      await page.goto(`/dev/store?case=${id}&path=server`);
      await expectStore(page, gone);
      // The store has three products, so with all of them unpriced there is no grid to show.
      await expect(page.locator('[data-block="ProductGrid"] h3')).toHaveCount(id === "all-unpriced" ? 0 : 2);
      await context.close();
    });

    test(`browser path, ${name}: an open tab updates and the cart explains`, async ({ page }) => {
      await page.goto(ESENCIA);
      await page.getByRole("listitem").filter({ hasText: FIRST }).getByRole("button", { name: "Add to cart" }).click();
      await expect(page.getByRole("button", { name: "Cart, 1 item" })).toBeVisible();
      await editElsewhere(page, edit);
      await expectStore(page, gone);
      await expect(page.getByRole("status").filter({ hasText: "removed from your cart" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Cart", exact: true })).toBeVisible();
      await page.reload();
      await expectStore(page, gone);
    });
  }

  for (const path of ["server", "browser"]) {
    test(`${path} path, one invalid section: the others still show`, async ({ page }) => {
      await page.goto(`/dev/store?case=invalid-section&path=${path}`);
      // Without the hero, the store name in the Navbar is the page heading.
      await expectStore(page, [], "Casa Esencia");
      await expect(page.getByRole("heading", { name: FIRST })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Our perfumes" })).toBeVisible();
      await expect(page.locator('[data-block="HeroBanner"]')).toHaveCount(0);
    });
  }
});
