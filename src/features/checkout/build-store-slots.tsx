import type { Language, PublicProduct, PublicStore, Theme } from "@/contract";
import type { StoreSlots } from "@/features/blocks/block-context";
import { AddToCartButton } from "./add-to-cart-button";
import { CartButton } from "./cart-button";
import { CartRoot } from "./cart-root";

export interface StoreSlotsInput {
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly language: Language;
  readonly theme: Theme;
}

// The cart controls of a live store. Built on the server and in the browser alike: each control is a client
// component that renders nothing until the page has loaded its JavaScript.
export function buildStoreSlots({ store, products, language, theme }: StoreSlotsInput): StoreSlots {
  const productIds = products.map((product) => product.id);
  return {
    cart: <CartButton slug={store.slug} language={language} productIds={productIds} />,
    addToCart: (product) => (
      <AddToCartButton slug={store.slug} language={language} productId={product.id} title={product.title} />
    ),
    cartRoot: (navbarCart) => (
      <CartRoot language={language} store={store} theme={theme} products={products} navbarCart={navbarCart} />
    ),
  };
}
