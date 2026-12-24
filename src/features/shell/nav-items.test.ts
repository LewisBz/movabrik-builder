import { describe, expect, it } from "vitest";
import { isCurrentPath } from "./nav-items";

describe("isCurrentPath", () => {
  it("marks the link of the screen on screen", () => {
    expect(isCurrentPath("/builder", "/builder")).toBe(true);
    expect(isCurrentPath("/orders/42", "/orders")).toBe(true);
  });

  it("does not mark a link whose path only starts the same way", () => {
    expect(isCurrentPath("/products-archive", "/products")).toBe(false);
    expect(isCurrentPath("/builder", "/orders")).toBe(false);
  });
});
