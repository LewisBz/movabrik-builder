import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreSnapshot } from "@/contract";
import { dropMissingProducts, featuredProblems } from "./stored-snapshot";

function featuring(ids: string[]): StoreSnapshot {
  const base = createDefaultSnapshot("Casa Luna");
  return {
    ...base,
    sections: base.sections.map((section) =>
      section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ids } } : section,
    ),
  };
}

const PRODUCTS = [
  { id: "sold", price: 1000 },
  { id: "unpriced", price: 0 },
];

describe("featuredProblems", () => {
  it("counts the featured products that are gone and those without a price", () => {
    expect(featuredProblems(featuring(["sold", "unpriced", "gone"]), PRODUCTS)).toEqual({ missing: 1, unpriced: 1 });
    expect(featuredProblems(featuring(["sold"]), PRODUCTS)).toEqual({ missing: 0, unpriced: 0 });
  });

  it("does not throw on a product grid with an invalid shape", () => {
    const broken = { ...featuring([]), sections: [{ id: "products", type: "ProductGrid" }] } as never;
    expect(featuredProblems(broken, PRODUCTS)).toEqual({ missing: 0, unpriced: 0 });
  });
});

describe("dropMissingProducts", () => {
  it("leaves out only the products that are gone, so the version can be saved", () => {
    expect(dropMissingProducts(featuring(["sold", "gone", "unpriced"]), ["sold", "unpriced"])).toEqual(featuring(["sold", "unpriced"]));
  });
});
