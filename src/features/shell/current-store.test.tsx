import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { askForStoreEarly } from "@/features/gateway/early-store";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { CurrentStoreProvider, useCurrentStore, type CurrentStoreValue } from "./current-store";

async function setup() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  const holder: { value: CurrentStoreValue | null } = { value: null };
  function Name() {
    const value = useCurrentStore();
    return (
      <button type="button" onClick={() => (holder.value = value)}>
        {value.store?.name ?? value.status}
      </button>
    );
  }
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <Name />
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  const mine = await gateway.getMyStore();
  if (!mine.ok || mine.data === null) throw new Error("store missing");
  const button = await screen.findByRole("button", { name: mine.data.name });
  act(() => button.click());
  if (holder.value === null) throw new Error("context missing");
  return { gateway, store: mine.data, change: holder.value.change };
}

describe("changing the store", () => {
  it("shows the new store when the read right after the change fails once", async () => {
    const { gateway, store, change } = await setup();
    const read = gateway.getMyStore.bind(gateway);
    const reads = vi.spyOn(gateway, "getMyStore").mockResolvedValueOnce({ ok: false, error: { code: "NETWORK" } }).mockImplementation(read);

    await act(async () => {
      await change((client) => client.updateStoreSettings({ storeId: store.id, name: "Casa Nueva" }));
    });

    expect(screen.getByRole("button", { name: "Casa Nueva" })).toBeInTheDocument();
    expect(reads).toHaveBeenCalledTimes(2);
  });

  it("gives up after the second failure and keeps the store on screen", async () => {
    const { gateway, store, change } = await setup();
    const reads = vi.spyOn(gateway, "getMyStore").mockResolvedValue({ ok: false, error: { code: "NETWORK" } });

    await act(async () => {
      await change((client) => client.updateStoreSettings({ storeId: store.id, name: "Casa Nueva" }));
    });

    expect(screen.getByRole("button", { name: store.name })).toBeInTheDocument();
    expect(reads).toHaveBeenCalledTimes(2);
  });
});

describe("the store asked for together with the session", () => {
  function show(gateway: ReturnType<typeof createMockGateway>) {
    function Name() {
      const value = useCurrentStore();
      return <p>{value.store?.name ?? value.status}</p>;
    }
    render(
      <GatewayProvider gateway={gateway}>
        <CurrentStoreProvider>
          <Name />
        </CurrentStoreProvider>
      </GatewayProvider>,
    );
  }

  it("is used once, and not asked for again", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    await gateway.startDemo();
    const mine = await gateway.getMyStore();
    if (!mine.ok || mine.data === null) throw new Error("store missing");
    const reads = vi.spyOn(gateway, "getMyStore");
    askForStoreEarly(gateway);
    askForStoreEarly(gateway);
    show(gateway);
    expect(await screen.findByText(mine.data.name)).toBeInTheDocument();
    expect(reads).toHaveBeenCalledTimes(1);
  });

  it("is asked for again when the early answer came before there was a session", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    askForStoreEarly(gateway);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    await gateway.startDemo();
    const mine = await gateway.getMyStore();
    if (!mine.ok || mine.data === null) throw new Error("store missing");
    show(gateway);
    expect(await screen.findByText(mine.data.name)).toBeInTheDocument();
  });
});
