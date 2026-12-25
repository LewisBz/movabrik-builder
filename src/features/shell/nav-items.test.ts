import { describe, expect, it } from "vitest";
import { NAV_ITEMS, isCurrentPath } from "./nav-items";

describe("isCurrentPath", () => {
  it("marks the link of the screen on screen", () => {
    expect(isCurrentPath("/builder", "/builder")).toBe(true);
    expect(isCurrentPath("/orders/42", "/orders")).toBe(true);
  });

  // Customers live inside Orders, so the menu keeps three links and Orders stays the current one.
  it("keeps Orders as the current link on the customers page", () => {
    const orders = NAV_ITEMS.find((item) => item.name === "orders");
    expect(orders).toBeDefined();
    expect(isCurrentPath("/orders/customers", orders!.href)).toBe(true);
  });

  it("does not mark a link whose path only starts the same way", () => {
    expect(isCurrentPath("/products-archive", "/products")).toBe(false);
    expect(isCurrentPath("/builder", "/orders")).toBe(false);
  });
});
