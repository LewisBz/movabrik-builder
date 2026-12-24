import { MINOR_UNIT_DIGITS, marginRatio, profit, type Currency, type Product, type StoreSnapshot } from "@/contract";
import { readStoredSnapshot } from "@/features/blocks/stored-snapshot";
import { LOCALES, type Language } from "@/i18n/language";

// The one profit calculation of the app. Screens reach it through this module, never by copying the arithmetic.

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
  // Total profit over total price of the priced products. Null when no product in the store has a price.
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
  // Total profit over total price, so one near-zero price cannot drag the average far below zero.
  const totalProfit = lines.reduce((sum, line) => sum + line.profit, 0);
  const totalPrice = lines.reduce((sum, line) => sum + line.price, 0);
  return { lines, averageMargin: totalProfit / totalPrice };
}

// A price far below its cost gives a margin of millions of percent, which says nothing and fits nowhere.
const LOWEST_SHOWN_RATIO = -9.99;

export function formatPercent(ratio: number, language: Language = "en"): string {
  if (ratio < LOWEST_SHOWN_RATIO) return language === "es" ? "menos de -999%" : "below -999%";
  const digits = (ratio * 100).toFixed(1);
  return `${language === "es" ? digits.replace(".", ",") : digits}%`;
}

// Amounts in minor units with grouping and the currency's own digits, without the currency sign: the caption
// names the currency once. Two-digit currencies keep their cents, so 1234.5 never shows as 1,235.
export function formatMinor(minorUnits: number, currency: Currency, language: Language = "en"): string {
  const digits = MINOR_UNIT_DIGITS[currency];
  return new Intl.NumberFormat(LOCALES[language], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minorUnits / 10 ** digits);
}
