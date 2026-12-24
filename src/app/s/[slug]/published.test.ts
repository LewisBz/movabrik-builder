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
