import type { Product, PublicStore, Result, Store, StoreRevision, StoreSnapshot, StorefrontGateway } from "@/contract";

export interface History {
  // Newest first.
  readonly revisions: readonly StoreRevision[];
  // Full product records, cost included: this screen is the merchant's, never the visitor's.
  readonly products: readonly Product[];
}

export interface Workspace extends History {
  // The draft revision the store points at, and its snapshot. Null when that revision cannot be found.
  readonly revisionId: string;
  readonly snapshot: StoreSnapshot | null;
}

export function toPublicStore(store: Store): PublicStore {
  return {
    slug: store.slug,
    name: store.name,
    currency: store.currency,
    whatsappPhone: store.whatsappPhone,
  };
}

export async function loadHistory(gateway: StorefrontGateway, storeId: string): Promise<Result<History>> {
  const [revisions, products] = await Promise.all([gateway.listRevisions(storeId), gateway.listProducts(storeId)]);
  if (!revisions.ok) return revisions;
  if (!products.ok) return products;
  return { ok: true, data: { revisions: revisions.data, products: products.data } };
}

// The draft pointer is read from the gateway here, never taken from what a screen loaded earlier.
export async function loadWorkspace(gateway: StorefrontGateway): Promise<Result<Workspace>> {
  const mine = await gateway.getMyStore();
  if (!mine.ok) return mine;
  const store = mine.data;
  if (store === null) return { ok: false, error: { code: "NOT_FOUND" } };
  const history = await loadHistory(gateway, store.id);
  if (!history.ok) return history;
  const draft = history.data.revisions.find((revision) => revision.id === store.draftRevId);
  return { ok: true, data: { ...history.data, revisionId: store.draftRevId, snapshot: draft?.snapshot ?? null } };
}
