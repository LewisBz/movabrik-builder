import type { PublishedStore, StorefrontGateway } from "@/contract";
import { MOCK_STORAGE_KEY } from "@/mocks/fixtures";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { createFixtureState } from "@/mocks/state";

// A published fixture store whose featured products or sections went wrong after publishing.
export const BROKEN_CASES = ["unpriced", "removed", "all-unpriced", "invalid-section"] as const;
export type BrokenCase = (typeof BROKEN_CASES)[number];

export const SAMPLE_SLUG = "casa-esencia";

export function isBrokenCase(value: unknown): value is BrokenCase {
  return BROKEN_CASES.some((item) => item === value);
}

export function brokenStoreGateway(broken: BrokenCase): StorefrontGateway {
  const state = createFixtureState();
  const record = state.stores.find((item) => item.store.slug === SAMPLE_SLUG);
  const published = state.revisions.find((revision) => revision.id === record?.store.publishedRevId);
  const grid = published?.snapshot.sections.find((section) => section.type === "ProductGrid");
  const featured = grid?.type === "ProductGrid" ? grid.props.featuredProductIds : [];

  if (broken === "removed") state.products = state.products.filter((product) => product.id !== featured[0]);
  for (const product of state.products) {
    if (broken === "unpriced" && product.id === featured[0]) product.price = 0;
    if (broken === "all-unpriced" && featured.includes(product.id)) product.price = 0;
  }

  const storage = createMemoryStorage();
  storage.setItem(MOCK_STORAGE_KEY, JSON.stringify(state));
  const gateway = createMockGateway({ storage });
  if (broken !== "invalid-section") return gateway;

  // The simulated source never stores an invalid shape, so the section is damaged on the way out.
  return {
    ...gateway,
    async getPublishedStore(slug) {
      const result = await gateway.getPublishedStore(slug);
      if (!result.ok) return result;
      const sections = result.data.snapshot.sections.map((section) =>
        section.type === "HeroBanner" ? { id: section.id, type: section.type } : section,
      );
      const data = { ...result.data, snapshot: { ...result.data.snapshot, sections } } as unknown as PublishedStore;
      return { ok: true, data };
    },
  };
}
