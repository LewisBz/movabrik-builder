import type { Product, PublicStore, Result, Store, StoreSnapshot, StorefrontGateway } from "@/contract";

export interface Workspace {
  // The draft revision the store points at, and its snapshot. Null when that revision cannot be found.
  readonly revisionId: string;
  readonly snapshot: StoreSnapshot | null;
  // Full product records, cost included: this screen is the merchant's, never the visitor's.
  readonly products: Product[];
}

export function toPublicStore(store: Store): PublicStore {
  return {
    slug: store.slug,
    name: store.name,
    currency: store.currency,
    whatsappPhone: store.whatsappPhone,
  };
}

// The draft pointer is read from the gateway here, never taken from what a screen loaded earlier.
export async function loadWorkspace(gateway: StorefrontGateway): Promise<Result<Workspace>> {
  const mine = await gateway.getMyStore();
  if (!mine.ok) return mine;
  const store = mine.data;
  if (store === null) return { ok: false, error: { code: "NOT_FOUND" } };
  const [revisions, products] = await Promise.all([gateway.listRevisions(store.id), gateway.listProducts(store.id)]);
  if (!revisions.ok) return revisions;
  if (!products.ok) return products;
  const draft = revisions.data.find((revision) => revision.id === store.draftRevId);
  return {
    ok: true,
    data: { revisionId: store.draftRevId, snapshot: draft?.snapshot ?? null, products: products.data },
  };
}
