import { describe, expect, it } from "vitest";
import { validateSnapshot } from "@/contract";
import { FIXTURES } from "./fixtures";

describe("fixtures", () => {
  it("contains 12 products, each with a cost and a generic supplier reference", () => {
    expect(FIXTURES.products).toHaveLength(12);
    for (const product of FIXTURES.products) {
      expect(Number.isInteger(product.cost)).toBe(true);
      expect(product.cost).toBeGreaterThan(0);
      expect(product.supplierRef).toMatch(/^SUP-\d{4}$/);
    }
  });

  it("contains three stores in three different niches", () => {
    expect(FIXTURES.stores).toHaveLength(3);
    const niches = new Set(FIXTURES.stores.map((entry) => entry.niche));
    expect(niches.size).toBe(3);
  });

  it("validates every snapshot against its own store catalogue", () => {
    for (const entry of FIXTURES.stores) {
      const productIds = FIXTURES.products.filter((p) => p.storeId === entry.store.id).map((p) => p.id);
      const result = validateSnapshot(entry.draftSnapshot, productIds);
      expect(result.ok, `${entry.store.slug} draft`).toBe(true);
      for (const revision of FIXTURES.revisions.filter((r) => r.storeId === entry.store.id)) {
        expect(validateSnapshot(revision.snapshot, productIds).ok, revision.id).toBe(true);
      }
    }
  });

  it("points every store pointer at a revision of that store", () => {
    for (const entry of FIXTURES.stores) {
      const ids = FIXTURES.revisions.filter((r) => r.storeId === entry.store.id).map((r) => r.id);
      expect(ids).toContain(entry.store.draftRevId);
      if (entry.store.publishedRevId !== null) expect(ids).toContain(entry.store.publishedRevId);
    }
  });

  it("keeps at least one published store and one with unpublished changes", () => {
    expect(FIXTURES.stores.some((entry) => entry.store.publishedRevId !== null)).toBe(true);
    expect(
      FIXTURES.stores.some((entry) => entry.store.publishedRevId !== entry.store.draftRevId),
    ).toBe(true);
  });

  it("computes each order's total and margin from its items", () => {
    expect(FIXTURES.orders.length).toBeGreaterThanOrEqual(3);
    for (const order of FIXTURES.orders) {
      const total = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const margin = order.items.reduce((sum, item) => sum + (item.unitPrice - item.unitCost) * item.quantity, 0);
      expect(order.total).toBe(total);
      expect(order.margin).toBe(margin);
    }
  });

});
