import type { PublicProduct, PublicStore, Result, Store, StoreSnapshot, StorefrontGateway } from "@/contract";
import { toPublicProduct } from "@/contract";

export interface DraftView {
  // Null when the store has no draft revision to show.
  readonly snapshot: StoreSnapshot | null;
  readonly products: PublicProduct[];
}

export function toPublicStore(store: Store): PublicStore {
  return {
    slug: store.slug,
    name: store.name,
    currency: store.currency,
    whatsappPhone: store.whatsappPhone,
  };
}

// The draft is the revision the store points at. Products are passed through their public copy only.
export async function loadDraft(gateway: StorefrontGateway, store: Store): Promise<Result<DraftView>> {
  const [revisions, products] = await Promise.all([gateway.listRevisions(store.id), gateway.listProducts(store.id)]);
  if (!revisions.ok) return revisions;
  if (!products.ok) return products;
  const draft = revisions.data.find((revision) => revision.id === store.draftRevId);
  return {
    ok: true,
    data: { snapshot: draft?.snapshot ?? null, products: products.data.map(toPublicProduct) },
  };
}
