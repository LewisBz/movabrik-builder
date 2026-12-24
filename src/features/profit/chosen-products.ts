import type { Product, StoreSnapshot } from "@/contract";
import { readStoredSnapshot } from "@/features/blocks/stored-snapshot";

// Apart from the formats and sums of profit-summary.ts, which screens without a snapshot use: reading one brings
// the validation library with it.

// The products a visitor can buy from this snapshot: the featured ones, or the whole catalogue when the grid
// shows everything. A product with no price is not sold yet, so it is left out, as on the public store.
export function chosenProducts(snapshot: StoreSnapshot, products: readonly Product[]): Product[] {
  const grid = readStoredSnapshot(snapshot)?.sections.find((section) => section.type === "ProductGrid");
  if (grid === undefined || grid.type !== "ProductGrid") return [];
  const priced = products.filter((product) => product.price > 0);
  if (grid.props.filter === "all") return priced;
  const byId = new Map(priced.map((product) => [product.id, product]));
  return grid.props.featuredProductIds.flatMap((id) => {
    const product = byId.get(id);
    return product === undefined ? [] : [product];
  });
}
