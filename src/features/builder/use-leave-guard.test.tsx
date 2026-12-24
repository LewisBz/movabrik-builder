import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useLeaveGuard } from "./use-leave-guard";

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "navigation");
});

// A Back press as the Navigation API reports it, from a browser with the given vendor.
function pressBack(vendor: string): boolean {
  vi.spyOn(navigator, "vendor", "get").mockReturnValue(vendor);
  const navigation = new EventTarget();
  Object.defineProperty(window, "navigation", { configurable: true, value: navigation });
  renderHook(() => useLeaveGuard(true));
  const event = Object.assign(new Event("navigate", { cancelable: true }), {
    navigationType: "traverse",
    destination: { url: "http://localhost/elsewhere", key: "1" },
  });
  navigation.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("useLeaveGuard and Back", () => {
  it("holds it to ask first where the browser can", () => {
    expect(pressBack("Google Inc.")).toBe(true);
  });

  // WebKit leaves its history one step off after a held move, so the next Back would leave the app unasked.
  it("lets it through in WebKit, where the edits are offered back instead", () => {
    expect(pressBack("Apple Computer, Inc.")).toBe(false);
  });
});
