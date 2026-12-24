import type { PublicProduct } from "@/contract";

export interface ProductGridRules {
  readonly filter: "all" | "featured";
  readonly featuredProductIds: readonly string[];
}

// Copies only the public fields. Anything else on the object (cost, margin, supplier data) is dropped here.
export function toCataloguePublic(product: PublicProduct): PublicProduct {
  return {
    id: product.id,
    storeId: product.storeId,
    title: product.title,
    category: product.category,
    price: product.price,
    assetId: product.assetId,
  };
}

// "featured": the featured products in their stored order, ignoring ids that no longer exist.
// When none is left, every product is shown. "all": the featured products first, then the rest.
export function selectProducts(rules: ProductGridRules, products: readonly PublicProduct[]): PublicProduct[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  const featured: PublicProduct[] = [];
  for (const id of new Set(rules.featuredProductIds)) {
    const product = byId.get(id);
    if (product) featured.push(product);
  }

  if (rules.filter === "featured") return featured.length > 0 ? featured : [...products];

  const featuredIds = new Set(featured.map((product) => product.id));
  return [...featured, ...products.filter((product) => !featuredIds.has(product.id))];
}

// Keeps the first product of each id, so every product link and control is unique on the page.
export function uniqueProducts(products: readonly PublicProduct[]): PublicProduct[] {
  const seen = new Set<string>();
  return products.flatMap((product) => {
    if (seen.has(product.id)) return [];
    seen.add(product.id);
    return [product];
  });
}
