import { describe, expect, it } from "vitest";
import { productState, needsAttention } from "./product-state";

describe("productState", () => {
  it("is unpriced at zero, whatever the cost", () => {
    expect(productState(0, 0)).toBe("unpriced");
    expect(productState(0, 90_000)).toBe("unpriced");
  });

  it("is a loss when the price is below the cost", () => {
    expect(productState(89_999, 90_000)).toBe("loss");
  });

  it("is at cost when the price equals the cost, which earns nothing", () => {
    expect(productState(90_000, 90_000)).toBe("at-cost");
  });

  it("is healthy when the price is above the cost", () => {
    expect(productState(90_001, 90_000)).toBe("healthy");
  });

  it("needs attention in every state except healthy", () => {
    expect(needsAttention("unpriced")).toBe(true);
    expect(needsAttention("loss")).toBe(true);
    expect(needsAttention("at-cost")).toBe(true);
    expect(needsAttention("healthy")).toBe(false);
  });
});
