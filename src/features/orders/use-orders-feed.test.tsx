import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GatewayError, Order, Result, StorefrontGateway } from "@/contract";
import { GatewayContext } from "@/features/gateway/gateway-context";
import { ACTIVE_MS, POLL_MS, REQUEST_TIMEOUT_MS, useOrdersFeed } from "./use-orders-feed";

// The real source answers over the network: an answer can be late, missing or a refusal, and no storage event
// tells the page about other people's writes. These tests drive the feed with answers released by hand.
const order = (id: string) => ({ id }) as Order;
const ok = (...ids: string[]): Result<Order[]> => ({ ok: true, data: ids.map(order) });
const fail = (code: GatewayError["code"]): Result<Order[]> => ({ ok: false, error: { code } });

let requests: ((result: Result<Order[]>) => void)[] = [];
let visibility: DocumentVisibilityState = "visible";

const gateway = {
  listOrders: () =>
    new Promise<Result<Order[]>>((resolve) => {
      requests.push(resolve);
    }),
} as unknown as StorefrontGateway;

const wrapper = ({ children }: { children: ReactNode }) => <GatewayContext value={gateway}>{children}</GatewayContext>;
const mount = () => renderHook(() => useOrdersFeed("store-1"), { wrapper });

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const answer = (index: number, result: Result<Order[]>) =>
  act(async () => {
    requests[index]!(result);
    await vi.advanceTimersByTimeAsync(0);
  });

async function show(state: DocumentVisibilityState) {
  visibility = state;
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.advanceTimersByTimeAsync(0);
  });
}

const touch = () => act(async () => void window.dispatchEvent(new Event("pointerdown")));

const ids = (feed: ReturnType<typeof useOrdersFeed>) => (feed.state.status === "ready" ? feed.state.orders.map((item) => item.id) : null);

beforeEach(() => {
  vi.useFakeTimers();
  requests = [];
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useOrdersFeed over a slow or failing source", () => {
  it("checks again 30 seconds after an answer", async () => {
    mount();
    await answer(0, ok("a"));
    await wait(29_999);
    expect(requests).toHaveLength(1);
    await wait(1);
    expect(requests).toHaveLength(2);
  });

  it("lets the database sleep when the page is left open, and goes on with the next click", async () => {
    mount();
    await answer(0, ok("a"));
    for (let elapsed = 0; elapsed < 60 * 60_000; elapsed += POLL_MS) {
      await wait(POLL_MS);
      const last = requests.length - 1;
      await answer(last, ok("a"));
    }
    const whileAway = requests.length;
    expect(whileAway).toBeLessThanOrEqual(ACTIVE_MS / POLL_MS + 1);
    await touch();
    expect(requests).toHaveLength(whileAway + 1);
    await answer(whileAway, ok("b", "a"));
    await wait(POLL_MS);
    expect(requests).toHaveLength(whileAway + 2);
  });

  it("keeps checking while the merchant uses the page, without asking on every click", async () => {
    mount();
    await answer(0, ok("a"));
    for (let round = 1; round <= 20; round += 1) {
      await wait(POLL_MS / 2);
      await touch();
      await wait(POLL_MS / 2);
      expect(requests).toHaveLength(round + 1);
      await answer(round, ok("a"));
    }
  });

  it("asks one thing at a time, however often it is told to", async () => {
    const { result } = mount();
    act(() => result.current.refresh());
    await show("visible");
    await wait(REQUEST_TIMEOUT_MS - 1);
    expect(requests).toHaveLength(1);
  });

  it("reads once more when another tab writes while a read is on its way", async () => {
    mount();
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
    expect(requests).toHaveLength(1);
    await answer(0, ok("a"));
    expect(requests).toHaveLength(2);
    await answer(1, ok("b", "a"));
    expect(requests).toHaveLength(2);
  });

  it("stops while hidden and reads at once on return", async () => {
    mount();
    await answer(0, ok("a"));
    await show("hidden");
    await wait(10 * 60_000);
    await act(async () => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
    expect(requests).toHaveLength(1);
    await show("visible");
    expect(requests).toHaveLength(2);
  });

  it("does not start the clock when the answer arrives in a hidden tab", async () => {
    mount();
    await show("hidden");
    await answer(0, ok("a"));
    await wait(10 * 60_000);
    expect(requests).toHaveLength(1);
  });

  it("doubles the wait after each failure and returns to 30 seconds on recovery", async () => {
    const { result } = mount();
    await answer(0, ok("a"));
    await wait(30_000);
    await answer(1, fail("NETWORK"));
    expect(ids(result.current)).toEqual(["a"]);
    expect(result.current.state).toMatchObject({ error: { code: "NETWORK" } });
    await wait(59_999);
    expect(requests).toHaveLength(2);
    await wait(1);
    await answer(2, fail("NETWORK"));
    await touch();
    await wait(120_000);
    await answer(3, ok("b", "a"));
    expect(result.current.state).not.toHaveProperty("error");
    await wait(30_000);
    expect(requests).toHaveLength(5);
  });

  it("returns to 30 seconds after a retry by hand succeeds", async () => {
    const { result } = mount();
    for (let index = 0; index < 4; index += 1) {
      await answer(index, fail("NETWORK"));
      if (index < 3) {
        await wait(3 * 60_000);
        await touch();
        await wait(60_000);
      }
    }
    act(() => result.current.refresh());
    await answer(4, ok("a"));
    await wait(30_000);
    expect(requests).toHaveLength(6);
  });

  it("gives up on an answer that never comes, and ignores it if it comes late", async () => {
    const { result } = mount();
    await wait(REQUEST_TIMEOUT_MS);
    expect(result.current.state).toMatchObject({ status: "error", error: { code: "NETWORK" } });
    expect(result.current.refreshing).toBe(false);
    act(() => result.current.refresh());
    await answer(1, ok("b", "a"));
    await answer(0, ok("a"));
    expect(ids(result.current)).toEqual(["b", "a"]);
  });

  it("reads nothing more once the session has ended", async () => {
    const { result } = mount();
    await answer(0, ok("a"));
    await wait(30_000);
    await answer(1, fail("UNAUTHENTICATED"));
    expect(result.current.state.status).toBe("ended");
    act(() => result.current.refresh());
    await show("hidden");
    await show("visible");
    await wait(10 * 60_000);
    expect(requests).toHaveLength(2);
  });

  it("leaves no timer behind when it is closed, waiting or not", async () => {
    const { unmount } = mount();
    await answer(0, ok("a"));
    await wait(30_000);
    unmount();
    await answer(1, ok("a"));
    expect(vi.getTimerCount()).toBe(0);
    await wait(10 * 60_000);
    expect(requests).toHaveLength(2);
  });
});
