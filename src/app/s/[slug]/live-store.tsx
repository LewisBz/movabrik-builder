import type { PublishedStore } from "@/contract";
import { StoreRenderer } from "@/features/blocks/store-renderer";
import { buildStoreSlots } from "@/features/checkout/build-store-slots";

// A published store as the visitor sees it. The server page and the browser check render the same thing.
export function LiveStore({ published }: { readonly published: PublishedStore }) {
  const { store, snapshot, products } = published;
  return (
    <StoreRenderer
      snapshot={snapshot}
      store={store}
      products={products}
      mode="live"
      slots={buildStoreSlots({ store, products, language: snapshot.language, theme: snapshot.theme })}
    />
  );
}
