import { describe, expect, it } from "vitest";
import type { PublicProduct } from "@/contract";
import { selectProducts, toCataloguePublic } from "./products";

function product(id: string): PublicProduct {
  return { id, storeId: "store-1", title: `Product ${id}`, category: "Shirts", price: 1000, assetId: "fashion-linen-01" };
}

const CATALOGUE = ["a", "b", "c", "d"].map(product);

function grid(filter: "all" | "featured", featuredProductIds: string[]) {
  return { title: "Products", columns: 3, showPrice: true, filter, featuredProductIds } as const;
}

describe("selectProducts", () => {
  it("featured shows the featured products in their stored order", () => {
    const ids = selectProducts(grid("featured", ["c", "a"]), CATALOGUE).map((item) => item.id);
    expect(ids).toEqual(["c", "a"]);
  });

  it("featured ignores products that no longer exist", () => {
    const ids = selectProducts(grid("featured", ["gone", "d", "also-gone"]), CATALOGUE).map((item) => item.id);
    expect(ids).toEqual(["d"]);
  });

  it("featured falls back to every product when none of the featured ones is left", () => {
    const ids = selectProducts(grid("featured", ["gone"]), CATALOGUE).map((item) => item.id);
    expect(ids).toEqual(["a", "b", "c", "d"]);
  });

  it("featured with no featured ids at all also shows every product", () => {
    expect(selectProducts(grid("featured", []), CATALOGUE)).toHaveLength(4);
  });

  it("all puts the featured products first, then the rest, without duplicates", () => {
    const ids = selectProducts(grid("all", ["c", "gone"]), CATALOGUE).map((item) => item.id);
    expect(ids).toEqual(["c", "a", "b", "d"]);
  });

  it("returns an empty list for an empty catalogue", () => {
    expect(selectProducts(grid("all", []), [])).toEqual([]);
    expect(selectProducts(grid("featured", ["a"]), [])).toEqual([]);
  });
});

describe("toCataloguePublic", () => {
  it("copies only the public fields, so cost, margin and supplier data never reach the output", () => {
    const leaky = { ...product("a"), cost: 987654321, supplierRef: "SUP-SECRET-1", margin: 123456 };
    const copy = toCataloguePublic(leaky);
    expect(Object.keys(copy).sort()).toEqual(["assetId", "category", "id", "price", "storeId", "title"]);
    expect(JSON.stringify(copy)).not.toContain("SUP-SECRET-1");
  });
});
