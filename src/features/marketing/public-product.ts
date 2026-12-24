import type { PublicProduct, Product } from "@/contract";

// The public fields of a product, as the contract's toPublicProduct copies them. It is written here so that the
// landing page does not load the contract's schema module for one copy. TypeScript checks it against PublicProduct.
export function toStorefrontProduct(product: Product): PublicProduct {
  return {
    id: product.id,
    storeId: product.storeId,
    title: product.title,
    category: product.category,
    price: product.price,
    assetId: product.assetId,
  };
}
