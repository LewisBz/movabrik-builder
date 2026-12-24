import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "./builder-screen";

vi.mock("next/font/google", () => {
  const loader = (options: { variable?: string }) => ({ className: "font-stub", variable: options.variable ?? "", style: {} });
  return {
    Bricolage_Grotesque: loader,
    Cormorant_Garamond: loader,
    Geist: loader,
    Inter: loader,
    Lato: loader,
    Montserrat: loader,
    Open_Sans: loader,
    Oswald: loader,
    Playfair_Display: loader,
    Poppins: loader,
    Roboto: loader,
  };
});

function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

describe("the editor's profit table", () => {
  it("shows the new figures after prices change elsewhere", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    await gateway.startDemo();
    const mine = await gateway.getMyStore();
    if (!mine.ok || mine.data === null) throw new Error("store missing");
    const storeId = mine.data.id;
    render(
      <GatewayProvider gateway={gateway}>
        <CurrentStoreProvider>
          <ToastProvider>
            <Signed />
          </ToastProvider>
        </CurrentStoreProvider>
      </GatewayProvider>,
    );
    await userEvent.type(await screen.findByLabelText("Describe your store"), "quiero vender perfumes elegantes, estilo oscuro");
    await userEvent.click(screen.getByRole("button", { name: "Build my store" }));
    const table = await screen.findByRole("table", { name: /Profit in view/ }, { timeout: 5000 });
    expect(within(table).getAllByText("37.5%").length).toBeGreaterThan(0);

    const products = await gateway.listProducts(storeId);
    if (!products.ok) throw new Error("products missing");
    await act(async () => {
      for (const product of products.data) {
        await gateway.updateProductPrice({ storeId, productId: product.id, price: product.cost * 2 });
      }
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(await within(table).findAllByText("50.0%")).toHaveLength(4);
    expect(within(table).queryByText("37.5%")).toBeNull();
  });
});
