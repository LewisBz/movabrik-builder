import { marginRatio, profit, type Product, type StoreSnapshot } from "@/contract";
import { readStoredSnapshot } from "@/features/blocks/stored-snapshot";

export interface ProfitLine {
  readonly id: string;
  readonly title: string;
  readonly cost: number;
  readonly price: number;
  readonly profit: number;
  readonly margin: number;
}

export interface ProfitSummary {
  readonly lines: readonly ProfitLine[];
  // Plain average of the line margins. Null when no product in the store has a price.
  readonly averageMargin: number | null;
}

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

export function profitSummary(products: readonly Pick<Product, "id" | "title" | "cost" | "price">[]): ProfitSummary {
  const lines = products
    .filter((product) => product.price > 0)
    .map((product) => ({
      id: product.id,
      title: product.title,
      cost: product.cost,
      price: product.price,
      profit: profit(product.price, product.cost),
      margin: marginRatio(product.price, product.cost),
    }));
  if (lines.length === 0) return { lines, averageMargin: null };
  const total = lines.reduce((sum, line) => sum + line.margin, 0);
  return { lines, averageMargin: total / lines.length };
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

// Whole minor units with grouping, without the currency sign: the table names the currency once in its caption.
export function formatAmount(minorUnits: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(minorUnits);
}
