import type { Product } from "@/contract";
// The money helpers come from their own module, so the landing page does not load the whole contract.
import { formatMoney, marginRatio, profit } from "@/contract/money";
import { LOCALES, type Language } from "@/i18n/language";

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

// One decimal, in the decimal mark of the language: 37.5% in English, 37,5 % in Spanish.
export function formatPercent(ratio: number, language: Language = "en"): string {
  return new Intl.NumberFormat(LOCALES[language], { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ratio);
}

export function formatCop(minorUnits: number, language: Language = "en"): string {
  return formatMoney(minorUnits, "COP", LOCALES[language]);
}
