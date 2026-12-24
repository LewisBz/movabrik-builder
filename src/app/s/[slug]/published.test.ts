import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type PublishedStore } from "@/contract";
import { fingerprintOf, verifyPublished } from "./published";

const PRODUCT_ID = "prod-1";

function publishedStore(overrides: Partial<PublishedStore> = {}): PublishedStore {
  return {
    store: { slug: "casa-prueba", name: "Casa Prueba", currency: "COP", whatsappPhone: null },
    snapshot: createDefaultSnapshot("Casa Prueba"),
    products: [{ id: PRODUCT_ID, storeId: "store-1", title: "Shirt", category: "Shirts", price: 89000, assetId: "fashion-linen-01" }],
    ...overrides,
  };
}

describe("verifyPublished", () => {
  it("accepts a valid published store and returns it with a fingerprint", () => {
    const verified = verifyPublished(publishedStore());
    expect(verified).not.toBeNull();
    expect(verified?.published.store.name).toBe("Casa Prueba");
    expect(verified?.fingerprint).toMatch(/^[0-9a-f]+$/);
  });

  it("rejects a snapshot that does not pass the contract", () => {
    const broken = publishedStore({ snapshot: { ...createDefaultSnapshot("X"), schemaVersion: "9.9" } as never });
    expect(verifyPublished(broken)).toBeNull();
  });

  it("gives the same fingerprint to the same content and a different one to a change", () => {
    const a = verifyPublished(publishedStore());
    const b = verifyPublished(publishedStore());
    const c = verifyPublished(publishedStore({ store: { slug: "casa-prueba", name: "Otra", currency: "COP", whatsappPhone: null } }));
    expect(a?.fingerprint).toBe(b?.fingerprint);
    expect(a?.fingerprint).not.toBe(c?.fingerprint);
  });
});

describe("fingerprintOf", () => {
  it("is stable for equal values", () => {
    expect(fingerprintOf({ a: 1 })).toBe(fingerprintOf({ a: 1 }));
  });
});

function withSections(change: (sections: unknown[]) => unknown[], featuredProductIds: string[] = [PRODUCT_ID]): PublishedStore {
  const base = createDefaultSnapshot("Casa Prueba");
  const sections = base.sections.map((section) =>
    section.type === "ProductGrid" ? { ...section, props: { ...section.props, filter: "featured" as const, featuredProductIds } } : section,
  );
  return publishedStore({ snapshot: { ...base, sections: change(sections) } as never });
}

const typesOf = (published: PublishedStore) => verifyPublished(published)?.published.snapshot.sections.map((section) => section.type);
const ALL_TYPES = ["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"];

describe("verifyPublished reads tolerantly", () => {
  it("keeps the store when a featured product no longer resolves", () => {
    expect(typesOf(withSections((sections) => sections, [PRODUCT_ID, "gone-1"]))).toEqual(ALL_TYPES);
  });

  it("keeps the store when none of its products is on sale", () => {
    expect(typesOf({ ...withSections((sections) => sections, ["gone-1", "gone-2"]), products: [] })).toEqual(ALL_TYPES);
  });

  it("leaves out only the sections whose shape is invalid", () => {
    const broken = withSections((sections) => [null, ...sections.slice(0, 1), { id: "hero", type: "HeroBanner" }, ...sections.slice(2), "junk"]);
    expect(typesOf(broken)).toEqual(["Navbar", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("falls back to English when only the language is unknown", () => {
    const published = publishedStore({ snapshot: { ...createDefaultSnapshot("X"), language: "fr" } as never });
    expect(verifyPublished(published)?.published.snapshot.language).toBe("en");
  });

  it("is unavailable without a valid theme or without a single valid section", () => {
    const base = createDefaultSnapshot("X");
    expect(verifyPublished(publishedStore({ snapshot: { ...base, theme: { ...base.theme, paletteId: "nope" } } as never }))).toBeNull();
    expect(verifyPublished(publishedStore({ snapshot: { ...base, sections: [{ type: "HeroBanner" }] } as never }))).toBeNull();
    expect(verifyPublished(publishedStore({ snapshot: null as never }))).toBeNull();
  });
});
