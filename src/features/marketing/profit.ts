import { formatMoney, marginRatio, profit, type Product } from "@/contract";

export interface ProfitRow {
  readonly id: string;
  readonly title: string;
  readonly cost: number;
  readonly price: number;
  readonly profit: number;
  readonly margin: number;
}

// Profit and margin come from the contract's helpers, so the landing shows the same numbers as the builder.
export function profitRows(products: readonly Pick<Product, "id" | "title" | "cost" | "price">[]): ProfitRow[] {
  return products.map((item) => ({
    id: item.id,
    title: item.title,
    cost: item.cost,
    price: item.price,
    profit: profit(item.price, item.cost),
    margin: marginRatio(item.price, item.cost),
  }));
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function formatCop(minorUnits: number): string {
  return formatMoney(minorUnits, "COP", "en-US");
}
