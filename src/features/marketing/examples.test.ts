import { describe, expect, it } from "vitest";
import {
  LIMITS,
  PublicProductSchema,
  PublicStoreSchema,
  ProductSchema,
  toPublicProduct,
  validateSnapshot,
} from "@/contract";
import { EXAMPLE_STORES, PROFIT_EXAMPLE } from "./examples";
import { formatPercent, profitRows } from "./profit";

describe("example stores", () => {
  it.each(EXAMPLE_STORES.map((example) => [example.key, example] as const))("%s: the snapshot is valid against the contract", (_key, example) => {
    const productIds = example.products.map((item) => item.id);
    const result = validateSnapshot(example.snapshot, productIds);
    expect(result.ok).toBe(true);
  });

  it.each(EXAMPLE_STORES.map((example) => [example.key, example] as const))("%s: the store and products are valid public data", (_key, example) => {
    expect(PublicStoreSchema.safeParse(example.store).success).toBe(true);
    for (const item of example.products) {
      expect(ProductSchema.safeParse(item).success).toBe(true);
      const publicCopy = toPublicProduct(item);
      expect(PublicProductSchema.safeParse(publicCopy).success).toBe(true);
      expect(publicCopy).not.toHaveProperty("cost");
    }
  });

  it.each(EXAMPLE_STORES.map((example) => [example.key, example] as const))("%s: the request is within the prompt limits", (_key, example) => {
    expect(example.request.length).toBeGreaterThanOrEqual(LIMITS.prompt.min);
    expect(example.request.length).toBeLessThanOrEqual(LIMITS.prompt.max);
  });

  it("uses the perfume example for the profit table", () => {
    expect(PROFIT_EXAMPLE).toEqual(EXAMPLE_STORES[0]?.products);
  });
});

describe("profit rows", () => {
  it("computes profit and margin with the contract's rules", () => {
    const [first] = profitRows(PROFIT_EXAMPLE);
    expect(first).toMatchObject({ title: "Night oud 50 ml", cost: 92000, price: 147200, profit: 55200 });
    expect(first?.margin).toBeCloseTo(55200 / 147200);
  });

  it("shows a margin with one decimal", () => {
    expect(formatPercent(0.375)).toBe("37.5%");
    expect(formatPercent(0)).toBe("0.0%");
  });
});
