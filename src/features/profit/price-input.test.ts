import { describe, expect, it } from "vitest";
import { MONEY_MAX_MINOR, type Currency } from "@/contract";
import { parsePrice } from "./price-input";

function minorOf(text: string, currency: Currency = "COP"): number {
  const result = parsePrice(text, currency);
  if (!result.ok) throw new Error(`expected "${text}" to parse, got: ${result.message}`);
  return result.minor;
}

function refusalOf(text: string, currency: Currency = "COP"): string {
  const result = parsePrice(text, currency);
  if (result.ok) throw new Error(`expected "${text}" to be refused, got ${result.minor}`);
  return result.reason;
}

describe("parsePrice, whole-unit currencies (COP)", () => {
  it.each([
    ["1.234.567", 1_234_567],
    ["1,234,567", 1_234_567],
    ["1234567", 1_234_567],
    ["92.000", 92_000],
    ["92,000", 92_000],
    ["1.234", 1_234],
    ["1,234", 1_234],
    ["999", 999],
    ["0", 0],
    ["00", 0],
    ["  92.000  ", 92_000],
  ])("reads %s as %i", (text, minor) => {
    expect(minorOf(text)).toBe(minor);
  });

  it("refuses decimals, because the currency has no minor units", () => {
    expect(refusalOf("1.5")).toBe("no-minor-units");
    expect(refusalOf("1,50")).toBe("no-minor-units");
    expect(refusalOf("1.50")).toBe("no-minor-units");
    expect(parsePrice("1.5", "COP")).toMatchObject({ ok: false, message: expect.stringContaining("no cents") });
  });

  it("accepts a maximum equal to the contract limit and refuses anything above it", () => {
    expect(minorOf("1.000.000.000")).toBe(MONEY_MAX_MINOR);
    expect(refusalOf("1.000.000.001")).toBe("too-large");
    expect(refusalOf("99999999999999999999")).toBe("too-large");
  });
});

describe("parsePrice, currencies with two minor digits (USD, MXN, PEN)", () => {
  it.each([
    ["1,234.56", "USD", 123_456],
    ["1.234,56", "USD", 123_456],
    ["1234.5", "USD", 123_450],
    ["1234", "USD", 123_400],
    ["1.234", "USD", 123_400],
    ["0.05", "USD", 5],
    ["12.50", "MXN", 1_250],
    ["12,5", "MXN", 1_250],
    ["1.234.567,89", "PEN", 123_456_789],
    ["1,234,567.89", "PEN", 123_456_789],
  ] as const)("reads %s in %s as %i minor units", (text, currency, minor) => {
    expect(minorOf(text, currency)).toBe(minor);
  });

  it("refuses more than two decimals", () => {
    expect(refusalOf("1.2345", "USD")).toBe("too-many-decimals");
    expect(parsePrice("1.2345", "USD")).toMatchObject({ ok: false, message: expect.stringContaining("two decimals") });
  });

  it("refuses a decimal part that is empty or has the wrong shape", () => {
    expect(refusalOf("12.", "USD")).toBe("edge");
    expect(refusalOf(".5", "USD")).toBe("edge");
    expect(refusalOf("1,2,3", "USD")).toBe("separators");
  });
});

describe("parsePrice, refusals", () => {
  it("refuses an empty or blank text", () => {
    expect(refusalOf("")).toBe("empty");
    expect(refusalOf("   ")).toBe("empty");
  });

  it.each(["-5", "−5", "-0"])("refuses the negative %s", (text) => {
    expect(refusalOf(text)).toBe("negative");
  });

  it.each(["abc", "12a", "1e3", "+5", "92'000", "9№", "$ 5 $", "92 USD", "US$ 5", "S/ 5"])(
    "refuses %s because it has letters or symbols that are not this store's currency",
    (text) => {
      expect(refusalOf(text)).toBe("characters");
    },
  );

  it("refuses spaces between digits that are not three-digit groups instead of guessing", () => {
    expect(refusalOf("1 2")).toBe("spaces");
    expect(refusalOf("12 34")).toBe("spaces");
    expect(refusalOf("1 23 456")).toBe("spaces");
    expect(refusalOf("1 234 56")).toBe("spaces");
  });

  it("refuses groups that are not three digits, with the mixed separators the message names", () => {
    expect(refusalOf("1.23.456")).toBe("separators");
    expect(refusalOf("1.2.3")).toBe("separators");
    expect(refusalOf("1234.567")).toBe("separators");
    expect(refusalOf("1,234,56")).toBe("separators");
    expect(refusalOf("1..234")).toBe("separators");
    expect(refusalOf("1.234.567,89.1", "USD")).toBe("separators");
    expect(refusalOf("1,23.456,78", "USD")).toBe("separators");
  });

  it("refuses a separator at either end", () => {
    expect(refusalOf(".92")).toBe("edge");
    expect(refusalOf("92.")).toBe("edge");
    expect(refusalOf(",")).toBe("edge");
  });

  it("refuses an empty decimal part", () => {
    expect(refusalOf("1,234.", "USD")).toBe("edge");
  });

  it("gives a message for every refusal", () => {
    for (const text of ["", "-1", "abc", "1 2", "1.2.3", "1.5", "1.234.567.8"]) {
      const result = parsePrice(text, "COP");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(10);
    }
  });
});

describe("parsePrice, property-style checks", () => {
  // A seeded generator keeps the sample the same on every run.
  function generator(seed: number) {
    let state = seed;
    return () => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state / 2_147_483_648;
    };
  }

  it("reads every whole amount back, in every grouping the region might type", () => {
    const random = generator(7);
    for (let index = 0; index < 500; index += 1) {
      const amount = Math.floor(random() * MONEY_MAX_MINOR);
      const plain = String(amount);
      const grouped = plain.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const commas = plain.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      expect(minorOf(plain)).toBe(amount);
      expect(minorOf(grouped)).toBe(amount);
      expect(minorOf(commas)).toBe(amount);
    }
  });

  it("reads every cents amount back in both decimal styles", () => {
    const random = generator(11);
    for (let index = 0; index < 500; index += 1) {
      const cents = Math.floor(random() * 100_000_000);
      const major = Math.floor(cents / 100);
      const minor = cents % 100;
      const grouped = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      const european = String(major).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
      const padded = `${grouped}.${String(minor).padStart(2, "0")}`;
      const comma = `${european},${String(minor).padStart(2, "0")}`;
      expect(minorOf(padded, "USD")).toBe(cents);
      expect(minorOf(comma, "USD")).toBe(cents);
    }
  });

  it("never returns a non-integer or a negative amount for any accepted text", () => {
    const alphabet = ["0", "1", "5", "9", ".", ",", "-", "a", " "];
    const random = generator(3);
    for (let index = 0; index < 2_000; index += 1) {
      const length = 1 + Math.floor(random() * 12);
      let text = "";
      for (let position = 0; position < length; position += 1) {
        text += alphabet[Math.floor(random() * alphabet.length)];
      }
      const result = parsePrice(text, "USD");
      if (result.ok) {
        expect(Number.isInteger(result.minor)).toBe(true);
        expect(result.minor).toBeGreaterThanOrEqual(0);
        expect(result.minor).toBeLessThanOrEqual(MONEY_MAX_MINOR);
      }
    }
  });
});

describe("currency signs and codes around the number", () => {
  it.each([
    ["$ 200.000", "COP", 200_000],
    ["$200.000", "COP", 200_000],
    ["200.000 COP", "COP", 200_000],
    ["COP 200.000", "COP", 200_000],
    ["cop 200.000", "COP", 200_000],
    ["$ 200.000", "MXN", 20_000_000],
    ["$ 12.50", "USD", 1_250],
    ["US$ 12.50", "USD", 1_250],
    ["12.50 USD", "USD", 1_250],
    ["S/ 92.50", "PEN", 9_250],
    ["92.50 PEN", "PEN", 9_250],
  ])("reads %s in %s as %i", (text, currency, minor) => {
    expect(minorOf(text, currency as Currency)).toBe(minor);
  });

  it.each([
    ["US$ 5", "COP"],
    ["S/ 5", "USD"],
    ["5 USD", "COP"],
    ["$ 5 $", "COP"],
  ])("refuses %s when it is not the store's currency (%s)", (text, currency) => {
    expect(refusalOf(text, currency as Currency)).toBe("characters");
  });
});

describe("spaces as thousands separators", () => {
  it.each([
    ["200 000", 200_000],
    ["1 234 567", 1_234_567],
    ["1\u00a0234\u00a0567", 1_234_567],
    ["1\u202f234\u202f567", 1_234_567],
    ["1\u2009234\u2009567", 1_234_567],
    ["$ 1\u00a0234\u00a0567", 1_234_567],
  ])("reads %s as %i", (text, minor) => {
    expect(minorOf(text)).toBe(minor);
  });

  it("reads a spaced thousands group with decimals in a decimal currency", () => {
    expect(minorOf("1 234,50", "USD")).toBe(123_450);
    expect(minorOf("1 234.50", "USD")).toBe(123_450);
  });

  it("still refuses a spaced group that is not three digits", () => {
    expect(refusalOf("1 234 5678")).toBe("spaces");
    expect(refusalOf("1234 567")).toBe("spaces");
  });
});

describe("messages that show how to write it", () => {
  it.each(["1e5", "12a", "3-2"])("asks for the number only for %s", (text) => {
    expect(parsePrice(text, "COP").ok).toBe(false);
  });

  it("never gives an example that the currency would read as another value", () => {
    for (const raw of ["", "1e5", ".5", "1 2"]) {
      const result = parsePrice(raw, "USD");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).not.toContain("92.000");
    }
  });
});

