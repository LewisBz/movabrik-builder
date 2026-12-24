import { describe, expect, it } from "vitest";
import { parsePrice } from "./price-input";
import { formatMinor, formatPercent } from "./profit-summary";

describe("prices in Spanish", () => {
  it("are written with the separators of the region", () => {
    expect(formatMinor(147_200, "COP", "es")).toBe("147.200");
    expect(formatMinor(147_200, "COP", "en")).toBe("147,200");
    expect(formatPercent(0.375, "es")).toBe("37,5%");
    expect(formatPercent(0.375, "en")).toBe("37.5%");
  });

  it("read back what the field shows, whatever the language and the currency", () => {
    for (const language of ["en", "es"] as const) {
      for (const [minor, currency] of [[147_200, "COP"], [1_234_567, "COP"], [9250, "PEN"], [123_456, "USD"], [100_000, "MXN"]] as const) {
        expect(parsePrice(formatMinor(minor, currency, language), currency, language)).toEqual({ ok: true, minor });
      }
    }
  });

  it("explain a refusal in the language of the app", () => {
    expect(parsePrice("-5", "COP", "es")).toMatchObject({ message: "Un precio no puede ser negativo. Escribe 0 para dejar de vender el producto." });
  });
});
