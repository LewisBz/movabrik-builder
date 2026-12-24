import { describe, expect, it } from "vitest";
import { REVEAL_BUDGET_MS, REVEAL_STEP_MAX_MS, revealDelays, revealFinishMs } from "./reveal";

describe("revealDelays", () => {
  it("starts the first section at once and the rest one after another, top to bottom", () => {
    expect(revealDelays(0)).toEqual([]);
    expect(revealDelays(1)).toEqual([0]);
    expect(revealDelays(3)).toEqual([0, 90, 180]);
  });

  it("never steps further than the maximum step", () => {
    const delays = revealDelays(4);
    for (let index = 1; index < delays.length; index += 1) {
      expect(delays[index]! - delays[index - 1]!).toBeLessThanOrEqual(REVEAL_STEP_MAX_MS);
    }
  });

  it("finishes every possible store well inside the budget, reduced motion aside", () => {
    for (let count = 1; count <= 10; count += 1) {
      expect(revealFinishMs(count)).toBeLessThan(REVEAL_BUDGET_MS);
    }
  });
});
