import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRefreshOnReturn } from "./use-refresh-on-return";

// The tab's visibility is set by hand: jsdom has no real tab to hide.
function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  document.dispatchEvent(new Event("visibilitychange"));
}

const MINUTES = 60_000;

describe("useRefreshOnReturn", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-01T10:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
    setVisibility("visible");
  });

  it("asks again when the tab comes back after being hidden for the whole interval", () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnReturn(refresh, 2 * MINUTES));

    setVisibility("hidden");
    vi.setSystemTime(new Date("2026-06-01T10:02:00Z"));
    setVisibility("visible");

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("does not ask when the tab was only hidden briefly", () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnReturn(refresh, 2 * MINUTES));

    setVisibility("hidden");
    vi.setSystemTime(new Date("2026-06-01T10:00:30Z"));
    setVisibility("visible");

    expect(refresh).not.toHaveBeenCalled();
  });

  it("does nothing when the tab changes to visible without a hidden period before it", () => {
    const refresh = vi.fn();
    renderHook(() => useRefreshOnReturn(refresh, 2 * MINUTES));

    setVisibility("visible");

    expect(refresh).not.toHaveBeenCalled();
  });

  it("uses the latest callback, not the one from the first render", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ refresh }) => useRefreshOnReturn(refresh, 2 * MINUTES), {
      initialProps: { refresh: first },
    });
    rerender({ refresh: second });

    setVisibility("hidden");
    vi.setSystemTime(new Date("2026-06-01T10:05:00Z"));
    setVisibility("visible");

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("stops listening when it unmounts", () => {
    const refresh = vi.fn();
    const { unmount } = renderHook(() => useRefreshOnReturn(refresh, 2 * MINUTES));
    unmount();

    setVisibility("hidden");
    vi.setSystemTime(new Date("2026-06-01T10:05:00Z"));
    setVisibility("visible");

    expect(refresh).not.toHaveBeenCalled();
  });
});
