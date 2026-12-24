import { describe, expect, it } from "vitest";
import type { Currency } from "@/contract";
import { parsePrice } from "@/features/profit/price-input";
import { formatMinor } from "@/features/profit/profit-summary";
import type { Language } from "@/i18n/language";

const LANGUAGES: readonly Language[] = ["en", "es"];

describe("the price field across languages", () => {
  const shown: readonly (readonly [Currency, number])[] = [
    ["COP", 92_000],
    ["COP", 1_234_567],
    ["USD", 9_250],
    ["USD", 123_456],
  ];

  it.each(shown)("reads a %s amount of %i back to the same value in every language", (currency, minor) => {
    for (const language of LANGUAGES) {
      expect(parsePrice(formatMinor(minor, currency, language), currency, language)).toEqual({ ok: true, minor });
    }
  });

  // A price typed in one language keeps its value when the screen is switched to the other one.
  const typed: readonly (readonly [string, Currency, number])[] = [
    ["1.234.567", "COP", 1_234_567],
    ["92.000", "COP", 92_000],
    ["1,234.50", "USD", 123_450],
    ["92,50", "USD", 9_250],
  ];

  it.each(typed)("keeps the value of the typed text %s in every language", (text, currency, minor) => {
    for (const language of LANGUAGES) {
      expect(parsePrice(text, currency, language)).toEqual({ ok: true, minor });
    }
  });
});
