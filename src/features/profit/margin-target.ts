import type { Language } from "@/i18n/language";
import { PRICE_COPY } from "./copy";

// Prices for a target margin. Margin here is the share of the price kept after the supplier cost:
// (price - cost) / price. Every amount is in minor units, as in the contract.

// Prices round up to this many minor units: 100 is one whole unit for two-digit currencies and 100 pesos for COP.
export const PRICE_STEP = 100;

export const TARGET_MIN = 1;
export const TARGET_MAX = 95;

export type TargetParse = { readonly ok: true; readonly percent: number } | { readonly ok: false; readonly message: string };

// A whole percentage from 1 to 95. A margin of 100 percent or more cannot be reached by any price.
export function parseTargetMargin(raw: string, language: Language = "en"): TargetParse {
  const text = raw.trim();
  if (!/^\d{1,2}$/.test(text) || Number(text) < TARGET_MIN || Number(text) > TARGET_MAX) {
    return { ok: false, message: PRICE_COPY[language].targetRange(TARGET_MIN, TARGET_MAX) };
  }
  return { ok: true, percent: Number(text) };
}

// The lowest price, in whole steps, whose margin is at least the target. Each quotient is a whole-number ratio
// that stays exact at every amount the contract allows. The caller checks the contract maximum.
export function priceForMargin(cost: number, percent: number): number {
  const numerator = cost * 100;
  const denominator = (100 - percent) * PRICE_STEP;
  const steps = Math.max(1, Math.ceil(numerator / denominator));
  return steps * PRICE_STEP;
}
