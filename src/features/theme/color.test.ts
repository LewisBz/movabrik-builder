import { describe, expect, it } from "vitest";
import { contrastRatio, isDarkColour, mix, normalizeHex, parseHex, relativeLuminance } from "./color";

describe("colour helpers", () => {
  it("measures the WCAG extremes", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("is symmetric and luminance of white is 1", () => {
    expect(contrastRatio("#1F3A5F", "#FAF8F3")).toBeCloseTo(contrastRatio("#FAF8F3", "#1F3A5F"), 10);
    expect(relativeLuminance("#FFFFFF")).toBeCloseTo(1, 5);
  });

  it("mixes at the endpoints and the midpoint", () => {
    expect(mix("#000000", "#FFFFFF", 0)).toBe("#000000");
    expect(mix("#000000", "#FFFFFF", 1)).toBe("#FFFFFF");
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  });

  it("rejects anything that is not #RRGGBB", () => {
    expect(() => parseHex("red")).toThrow();
    expect(() => parseHex("#FFF")).toThrow();
    expect(() => parseHex("#GGGGGG")).toThrow();
  });

  it("normalises case", () => {
    expect(normalizeHex("#c9a227")).toBe("#C9A227");
  });

  it("classifies dark and light backgrounds", () => {
    expect(isDarkColour("#0B0B0F")).toBe(true);
    expect(isDarkColour("#FAF8F3")).toBe(false);
  });
});
