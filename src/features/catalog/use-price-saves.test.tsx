import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { gatedDemo } from "@/test/price-gate";
import { usePriceSaves } from "./use-price-saves";

afterEach(() => vi.restoreAllMocks());

async function setup() {
  const demo = await gatedDemo();
  const onAccepted = vi.fn<(product: Product) => void>();
  const mount = () =>
    renderHook(() => usePriceSaves(demo.store.id, onAccepted), {
      wrapper: ({ children }: { children: ReactNode }) => <GatewayProvider gateway={demo.gateway}>{children}</GatewayProvider>,
    });
  const [first, second] = demo.products as [Product, Product];
  return { ...demo, onAccepted, mount, first, second };
}

const sent = async (writes: unknown[], count: number) => waitFor(() => expect(writes).toHaveLength(count));

function warnsOnUnload(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe("usePriceSaves", () => {
  it("shows the new price at once, rolls back when the save fails, and saves it on a retry", async () => {
    const { mount, writes, first, onAccepted } = await setup();
    const { result } = mount();

    act(() => void result.current.save(first.id, 200_000, "200.000"));
    expect(result.current.shownPrice(first)).toBe(200_000);
    expect(result.current.savingCount).toBe(1);
    await sent(writes, 1);
    await act(() => writes[0]!.fail());

    expect(result.current.shownPrice(first)).toBe(first.price);
    expect(result.current.saveOf(first.id)).toMatchObject({ status: "failed", text: "200.000", error: { code: "NETWORK" } });
    expect(onAccepted).not.toHaveBeenCalled();

    act(() => void result.current.save(first.id, 200_000, "200.000"));
    await sent(writes, 2);
    await act(() => writes[1]!.accept());
    await waitFor(() => expect(result.current.saveOf(first.id)).toBeUndefined());
    expect(result.current.shownPrice(first)).toBe(200_000);
    expect(onAccepted).toHaveBeenCalledTimes(1);
  });

  it("writes one change at a time per product, and says nothing is saved until the last one is", async () => {
    const { mount, writes, first, onAccepted } = await setup();
    const { result } = mount();

    act(() => {
      void result.current.save(first.id, 100_000, "100.000");
      void result.current.save(first.id, 200_000, "200.000");
      // Back to the first value: the first answer must not be taken for this last change.
      void result.current.save(first.id, 100_000, "100.000");
    });
    await sent(writes, 1);
    await act(() => writes[0]!.accept());
    expect(result.current.savingCount).toBe(1);
    expect(onAccepted).not.toHaveBeenCalled();
    await sent(writes, 2);
    await act(() => writes[1]!.accept());
    expect(result.current.savingCount).toBe(1);
    await sent(writes, 3);
    await act(() => writes[2]!.accept());
    await waitFor(() => expect(result.current.savingCount).toBe(0));
    expect(result.current.shownPrice(first)).toBe(100_000);
    expect(onAccepted).toHaveBeenCalledTimes(1);
  });

  it("keeps fast edits on several products apart", async () => {
    const { mount, writes, first, second } = await setup();
    const { result } = mount();

    act(() => {
      void result.current.save(first.id, 100_000, "100.000");
      void result.current.save(second.id, 200_000, "200.000");
    });
    expect(result.current.savingCount).toBe(2);
    await sent(writes, 2);
    await act(() => writes[1]!.fail());
    await act(() => writes[0]!.accept());

    expect(result.current.shownPrice(first)).toBe(100_000);
    expect(result.current.saveOf(first.id)).toBeUndefined();
    expect(result.current.shownPrice(second)).toBe(second.price);
    expect(result.current.saveOf(second.id)?.status).toBe("failed");
  });

  it("keeps warning about a reload after the screen is gone, until the write ends", async () => {
    const { mount, writes, first } = await setup();
    const screenOne = mount();
    act(() => void screenOne.result.current.save(first.id, 100_000, "100.000"));
    expect(warnsOnUnload()).toBe(true);

    screenOne.unmount();
    expect(warnsOnUnload()).toBe(true);
    await sent(writes, 1);
    await act(() => writes[0]!.accept());
    await waitFor(() => expect(warnsOnUnload()).toBe(false));
  });

  it("still shows a save in flight when the merchant leaves and comes back", async () => {
    const { mount, writes, first } = await setup();
    const screenOne = mount();
    act(() => void screenOne.result.current.save(first.id, 100_000, "100.000"));
    screenOne.unmount();

    const { result } = mount();
    expect(result.current.shownPrice(first)).toBe(100_000);
    expect(result.current.saveOf(first.id)?.status).toBe("saving");
    await sent(writes, 1);
    await act(() => writes[0]!.fail());
    expect(result.current.saveOf(first.id)?.status).toBe("failed");
    expect(result.current.shownPrice(first)).toBe(first.price);
  });
});
