import { describe, expect, it } from "vitest";
import {
  LIMITS,
  PublicProductSchema,
  PublicStoreSchema,
  ProductSchema,
  toPublicProduct,
  validateSnapshot,
} from "@/contract";
import { LANGUAGES } from "@/i18n/language";
import { exampleStores, profitExample } from "./examples";
import { formatPercent, profitRows } from "./profit";

// Every example store, in each language of the page.
const CASES = LANGUAGES.flatMap((language) => exampleStores(language).map((example) => [`${language} ${example.key}`, language, example] as const));

describe("example stores", () => {
  it.each(CASES)("%s: the snapshot is valid against the contract, in the language of the page", (_name, language, example) => {
    const productIds = example.products.map((item) => item.id);
    const result = validateSnapshot(example.snapshot, productIds);
    expect(result.ok).toBe(true);
    expect(example.snapshot.language).toBe(language);
  });

  it.each(CASES)("%s: the store and products are valid public data", (_name, _language, example) => {
    expect(PublicStoreSchema.safeParse(example.store).success).toBe(true);
    for (const item of example.products) {
      expect(ProductSchema.safeParse(item).success).toBe(true);
      const publicCopy = toPublicProduct(item);
      expect(PublicProductSchema.safeParse(publicCopy).success).toBe(true);
      expect(publicCopy).not.toHaveProperty("cost");
    }
  });

  it.each(CASES)("%s: the request is within the prompt limits", (_name, _language, example) => {
    expect(example.request.length).toBeGreaterThanOrEqual(LIMITS.prompt.min);
    expect(example.request.length).toBeLessThanOrEqual(LIMITS.prompt.max);
  });

  it("keeps the same stores, assets, themes and prices in both languages", () => {
    const [english, spanish] = LANGUAGES.map((language) => exampleStores(language));
    expect(spanish?.map((example) => example.store)).toEqual(english?.map((example) => example.store));
    expect(spanish?.map((example) => example.snapshot.theme)).toEqual(english?.map((example) => example.snapshot.theme));
    expect(spanish?.map((example) => example.products.map((item) => [item.id, item.assetId, item.cost, item.price]))).toEqual(
      english?.map((example) => example.products.map((item) => [item.id, item.assetId, item.cost, item.price])),
    );
  });

  it.each(LANGUAGES)("%s: the perfume example feeds the profit table", (language) => {
    expect(profitExample(language)).toEqual(exampleStores(language)[0]?.products);
  });
});

describe("profit rows", () => {
  it("computes profit and margin with the contract's rules", () => {
    const [first] = profitRows(profitExample("en"));
    expect(first).toMatchObject({ title: "Night oud 50 ml", cost: 92000, price: 147200, profit: 55200 });
    expect(first?.margin).toBeCloseTo(55200 / 147200);
  });

  it("shows a margin with one decimal, in the decimal mark of the language", () => {
    expect(formatPercent(0.375)).toBe("37.5%");
    expect(formatPercent(0)).toBe("0.0%");
    expect(formatPercent(0.375, "es")).toMatch(/^37,5\s?%$/);
  });

  it("names the products in Spanish on the Spanish page", () => {
    const [first] = profitRows(profitExample("es"));
    expect(first).toMatchObject({ title: "Oud nocturno 50 ml", cost: 92000, price: 147200 });
  });
});
