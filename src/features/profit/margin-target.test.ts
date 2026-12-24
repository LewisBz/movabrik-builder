import { describe, expect, it } from "vitest";
import { MONEY_MAX_MINOR, marginRatio } from "@/contract";
import { PRICE_STEP, parseTargetMargin, priceForMargin } from "./margin-target";

describe("parseTargetMargin", () => {
  it.each([
    ["40", 40],
    [" 40 ", 40],
    ["1", 1],
    ["95", 95],
  ])("reads %s as %i percent", (text, percent) => {
    expect(parseTargetMargin(text)).toEqual({ ok: true, percent });
  });

  it.each(["", "  ", "0", "96", "100", "-5", "40.5", "40,5", "abc", "40%", "1e1", "4 0"])("refuses %s", (text) => {
    const result = parseTargetMargin(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("1 to 95");
  });
});

describe("priceForMargin", () => {
  it("rounds up to a whole step so the margin is never below the target", () => {
    // 92,000 cost for a 40 percent margin: 153,333.33 rounds up to 153,400.
    expect(priceForMargin(92_000, 40)).toBe(153_400);
    expect(marginRatio(153_400, 92_000)).toBeGreaterThanOrEqual(0.4);
  });

  it("returns a whole multiple of the step for every cost and target", () => {
    for (const cost of [1, 99, 100, 101, 12_345, 92_000, 1_000_000]) {
      for (const percent of [1, 10, 33, 50, 60, 95]) {
        expect(priceForMargin(cost, percent) % PRICE_STEP).toBe(0);
      }
    }
  });

  it("property: the margin reaches the target and overshoots by less than one step", () => {
    let state = 5;
    const next = () => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state / 2_147_483_648;
    };
    for (let index = 0; index < 2_000; index += 1) {
      const cost = 1 + Math.floor(next() * 50_000_000);
      const percent = 1 + Math.floor(next() * 95);
      const price = priceForMargin(cost, percent);
      // margin = (price - cost) / price >= percent / 100, written without division.
      expect((price - cost) * 100).toBeGreaterThanOrEqual(percent * price);
      // One step lower would have fallen short of the target.
      const lower = price - PRICE_STEP;
      expect((lower - cost) * 100).toBeLessThan(percent * lower);
    }
  });

  it("never goes down when the cost goes up", () => {
    let previous = 0;
    for (let cost = 0; cost <= 300_000; cost += 137) {
      const price = priceForMargin(cost, 45);
      expect(price).toBeGreaterThanOrEqual(previous);
      previous = price;
    }
  });

  it("never returns an unpriced amount, even for a free product", () => {
    expect(priceForMargin(0, 40)).toBe(PRICE_STEP);
  });

  it("can exceed the contract maximum, so the caller must check it", () => {
    expect(priceForMargin(MONEY_MAX_MINOR, 95)).toBeGreaterThan(MONEY_MAX_MINOR);
  });
});
