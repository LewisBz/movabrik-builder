import type { PublishedStore } from "@/contract";
import { StoreRenderer } from "@/features/blocks/store-renderer";
import { buildStoreSlots } from "@/features/checkout/build-store-slots";
import { themeToStyle } from "@/features/theme/theme-style";

// A published store as the visitor sees it. The server page and the browser check render the same thing.
export function LiveStore({ published }: { readonly published: PublishedStore }) {
  const { store, snapshot, products } = published;
  return (
    <>
      {/* Around the store too, where a phone shows the page behind it when it is pulled past its end. */}
      <style>{`body { background: ${themeToStyle(snapshot.theme)["--store-background"]}; }`}</style>
      <StoreRenderer
        snapshot={snapshot}
        store={store}
        products={products}
        mode="live"
        slots={buildStoreSlots({ store, products, language: snapshot.language, theme: snapshot.theme })}
      />
    </>
  );
}
