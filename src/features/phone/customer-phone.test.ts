import { describe, expect, it } from "vitest";
import { customerPhone } from "./customer-phone";

function digitsOf(text: string, currency: "COP" | "MXN" | "PEN" | "CLP" | "USD"): string {
  const result = customerPhone(text, currency);
  if (!result.ok) throw new Error(`expected "${text}" to normalise, got ${result.reason}`);
  return result.digits;
}

function reasonOf(text: string, currency: "COP" | "MXN" | "PEN" | "CLP" | "USD"): string {
  const result = customerPhone(text, currency);
  if (result.ok) throw new Error(`expected "${text}" to be refused, got ${result.digits}`);
  return result.reason;
}

describe("customer phone in Colombia (COP)", () => {
  it.each([
    ["300 123 4567", "573001234567"],
    ["300-123-4567", "573001234567"],
    ["(300) 123 4567", "573001234567"],
    ["+57 300 123 4567", "573001234567"],
    ["+57-300-1234567", "573001234567"],
    ["0057 300 123 4567", "573001234567"],
    ["573001234567", "573001234567"],
    ["+573001234567", "573001234567"],
    ["  300 123 4567  ", "573001234567"],
  ])("reads %s as %s", (text, digits) => {
    expect(digitsOf(text, "COP")).toBe(digits);
  });

  it("refuses a national number that is too short, and says how many digits it needs", () => {
    expect(reasonOf("300 123 456", "COP")).toBe("length");
    const result = customerPhone("300 123 456", "COP");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("10-digit");
  });

  it("refuses a number with the country code that is one digit short", () => {
    expect(reasonOf("+57 300 123 45", "COP")).toBe("length");
  });
});

describe("customer phone in Mexico (MXN)", () => {
  it.each([
    ["55 1234 5678", "525512345678"],
    ["5512345678", "525512345678"],
    ["+52 55 1234 5678", "525512345678"],
    ["+52 (55) 1234-5678", "525512345678"],
  ])("reads %s as %s", (text, digits) => {
    expect(digitsOf(text, "MXN")).toBe(digits);
  });
});

describe("customer phone in Peru (PEN)", () => {
  it.each([
    ["912 345 678", "51912345678"],
    ["+51 912 345 678", "51912345678"],
    ["51912345678", "51912345678"],
  ])("reads %s as %s", (text, digits) => {
    expect(digitsOf(text, "PEN")).toBe(digits);
  });

  it("refuses a national number that is too short", () => {
    expect(reasonOf("91234567", "PEN")).toBe("length");
  });
});

describe("customer phone in Chile (CLP)", () => {
  it.each([
    ["9 1234 5678", "56912345678"],
    ["+56 9 1234 5678", "56912345678"],
    ["0056 9 1234 5678", "56912345678"],
  ])("reads %s as %s", (text, digits) => {
    expect(digitsOf(text, "CLP")).toBe(digits);
  });
});

describe("customer phone in the United States (USD)", () => {
  it.each([
    ["415 555 0100", "14155550100"],
    ["+1 (415) 555-0100", "14155550100"],
    ["+14155550100", "14155550100"],
  ])("reads %s as %s", (text, digits) => {
    expect(digitsOf(text, "USD")).toBe(digits);
  });
});

describe("numbers from another country", () => {
  it("reads a full international number with a plus sign, whatever the store's market", () => {
    expect(digitsOf("+44 7700 900123", "COP")).toBe("447700900123");
  });

  it("refuses a known country code followed by the wrong count of digits", () => {
    expect(reasonOf("+52 55 1234 567", "USD")).toBe("length");
  });
});

describe("refusals", () => {
  it("refuses an empty field, so the screen can say there is no number", () => {
    expect(reasonOf("   ", "COP")).toBe("empty");
  });

  it("refuses letters, a second plus sign and a plus in the middle", () => {
    expect(reasonOf("300 123 4567 ext", "COP")).toBe("characters");
    expect(reasonOf("+57+300", "COP")).toBe("characters");
    expect(reasonOf("57+300", "COP")).toBe("characters");
  });

  it("refuses a number too short to be a phone at all", () => {
    expect(reasonOf("+5", "COP")).toBe("invalid");
    expect(reasonOf("300", "COP")).toBe("length");
  });

  it("gives a message for every refusal", () => {
    for (const text of ["", "abc", "300", "+5", "+57 300 123 45"]) {
      const result = customerPhone(text, "COP");
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(10);
    }
  });
});
