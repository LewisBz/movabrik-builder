import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import type { PublicProduct, PublicStore, StorefrontGateway } from "@/contract";
import { GatewayContext } from "@/features/gateway/gateway-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { CartPanel } from "./cart-panel";

const store: PublicStore = { slug: "casa-test", name: "Casa Test", currency: "COP", whatsappPhone: null };
const products: PublicProduct[] = [
  { id: "p-1", storeId: "s-1", title: "Amber oud", category: "Perfume", price: 184000, assetId: "perfume-light-01" },
];

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
});

describe("an order that fails to send", () => {
  // Sending disables the fields and the button, so the focus would be left at the top of the page.
  it("puts the focus back on the button, beside the message", async () => {
    const gateway: StorefrontGateway = {
      ...createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 }),
      createOrder: async () => ({ ok: false, error: { code: "NETWORK" } }),
    };
    const user = userEvent.setup();
    render(
      <GatewayContext value={gateway}>
        <CartPanel
          slug="casa-test"
          language="en"
          store={store}
          products={products}
          lines={[{ productId: "p-1", quantity: 1 }]}
          notice={null}
          onClose={() => undefined}
          onProductsRefreshed={() => undefined}
        />
      </GatewayContext>,
    );
    await user.type(screen.getByLabelText("Full name"), "Ana Pérez");
    await user.type(screen.getByLabelText("Phone number"), "300 123 4567");
    await user.type(screen.getByLabelText("Address"), "Carrera 7 # 12-30");
    await user.type(screen.getByLabelText("City"), "Medellín");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Place order" })).toHaveFocus());
  });
});
