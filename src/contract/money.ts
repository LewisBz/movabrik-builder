import type { Currency } from "./catalogs";

export function profit(price: number, cost: number): number {
  return price - cost;
}

export function marginRatio(price: number, cost: number): number {
  if (price === 0) return 0;
  return profit(price, cost) / price;
}

// Part of the contract: every amount is an integer in these minor units. An explicit table,
// because what Intl reports for a currency differs between ICU versions.
export const MINOR_UNIT_DIGITS: Readonly<Record<Currency, number>> = { COP: 0, CLP: 0, MXN: 2, PEN: 2, USD: 2 };

export function formatMoney(minorUnits: number, currency: Currency, locale: string): string {
  const digits = MINOR_UNIT_DIGITS[currency];
  const major = minorUnits / 10 ** digits;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(major);
}
