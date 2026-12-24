import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type Product, type StoreSnapshot } from "@/contract";
import { chosenProducts } from "@/features/profit/chosen-products";
import { formatMinor, formatPercent, profitSummary } from "@/features/profit/profit-summary";

function product(id: string, cost: number, price: number): Product {
  return {
    id,
    storeId: "store-1",
    title: `Product ${id}`,
    category: "Perfume",
    price,
    cost,
    assetId: "perfume-dark-01",
    supplierRef: `SUP-${id}`,
  };
}

function withGrid(filter: "all" | "featured", featuredProductIds: string[]): StoreSnapshot {
  const snapshot = createDefaultSnapshot("Casa Luna");
  return {
    ...snapshot,
    sections: snapshot.sections.map((section) =>
      section.type === "ProductGrid"
        ? { ...section, props: { ...section.props, filter, featuredProductIds } }
        : section,
    ),
  };
}

describe("chosenProducts", () => {
  const catalogue = [product("a", 100, 160), product("b", 200, 0), product("c", 50, 90)];

  it("returns the featured products in the order the store lists them, without unpriced ones", () => {
    const snapshot = withGrid("featured", ["c", "b", "a"]);
    expect(chosenProducts(snapshot, catalogue).map((item) => item.id)).toEqual(["c", "a"]);
  });

  it("returns every priced product when the grid shows all of them", () => {
    expect(chosenProducts(withGrid("all", []), catalogue).map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("returns nothing when the store has no product grid", () => {
    const snapshot = createDefaultSnapshot("Casa Luna");
    const withoutGrid = { ...snapshot, sections: snapshot.sections.filter((section) => section.type !== "ProductGrid") };
    expect(chosenProducts(withoutGrid, catalogue)).toEqual([]);
  });
});

describe("profitSummary", () => {
  it("computes profit and margin per product through the contract's helpers", () => {
    const summary = profitSummary([product("a", 100, 160)]);
    expect(summary.lines).toEqual([{ id: "a", title: "Product a", cost: 100, price: 160, profit: 60, margin: 0.375 }]);
    expect(summary.averageMargin).toBe(0.375);
  });

  it("averages the margins of the products, leaving out unpriced ones", () => {
    const summary = profitSummary([product("a", 100, 200), product("b", 50, 100), product("c", 10, 0)]);
    expect(summary.lines.map((line) => line.id)).toEqual(["a", "b"]);
    expect(summary.averageMargin).toBeCloseTo(0.5);
  });

  it("reports a negative margin as a loss instead of hiding it", () => {
    const summary = profitSummary([product("a", 120, 100)]);
    expect(summary.lines[0]?.profit).toBe(-20);
    expect(summary.averageMargin).toBeCloseTo(-0.2);
  });

  it("has no average when no product is priced", () => {
    expect(profitSummary([product("a", 100, 0)])).toEqual({ lines: [], averageMargin: null });
  });
});

describe("formatting", () => {
  it("shows whole amounts with grouping and percentages with one decimal", () => {
    expect(formatMinor(118_000, "COP")).toBe("118,000");
    expect(formatMinor(123_456, "USD")).toBe("1,234.56");
    expect(formatPercent(0.375)).toBe("37.5%");
    expect(formatPercent(-0.2)).toBe("-20.0%");
  });
});

describe("average margin weighs by price", () => {
  it("is total profit over total price, so a near-zero price does not dominate", () => {
    const summary = profitSummary([product("a", 100, 200), product("b", 1_000, 1)]);
    // Profit 100 + (1 - 1000) = -899 over a price of 201. The mean of the margins would be about -499.
    expect(summary.averageMargin).toBeCloseTo(-899 / 201, 10);
    expect(formatPercent(summary.averageMargin ?? 0)).toBe("-447.3%");
  });
});
