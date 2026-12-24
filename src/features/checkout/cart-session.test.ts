import { describe, expect, it, vi } from "vitest";
import { REFUSED_ERROR } from "@/config/refused";
import { classifyOrderFailure } from "./order-failure";
import { clearDraft, getDraft, isCartOpen, setCartOpen, setDraft, subscribeCartSession } from "./cart-session";
import { emptyCustomerDraft } from "./customer-form";

describe("order failures", () => {
  it("maps each gateway code to what the form shows", () => {
    expect(classifyOrderFailure({ code: "NETWORK" })).toBe("NETWORK");
    expect(classifyOrderFailure({ code: "VALIDATION" })).toBe("VALIDATION");
    expect(classifyOrderFailure({ code: "NOT_FOUND" })).toBe("NOT_FOUND");
    expect(classifyOrderFailure(REFUSED_ERROR)).toBe("REFUSED");
    expect(classifyOrderFailure({ code: "UNKNOWN" })).toBe("UNKNOWN");
    expect(classifyOrderFailure({ code: "RATE_LIMITED" })).toBe("UNKNOWN");
  });
});

describe("cart session memory", () => {
  it("keeps the open state per store and tells subscribers", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCartSession(listener);
    setCartOpen("session-a", true);
    expect(isCartOpen("session-a")).toBe(true);
    expect(isCartOpen("session-b")).toBe(false);
    setCartOpen("session-a", true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it("keeps a typed draft in memory until it is cleared", () => {
    expect(getDraft("session-c")).toEqual(emptyCustomerDraft());
    const draft = { ...emptyCustomerDraft(), name: "Ana" };
    setDraft("session-c", draft);
    expect(getDraft("session-c")).toEqual(draft);
    clearDraft("session-c");
    expect(getDraft("session-c")).toEqual(emptyCustomerDraft());
  });
});
