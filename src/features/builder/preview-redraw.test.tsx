import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "./builder-screen";

const draws = vi.fn();
vi.mock("@/features/store-preview/store-preview", () => ({
  StorePreview: ({ snapshot }: { readonly snapshot: { readonly sections: readonly { readonly type: string; readonly props: object }[] } }) => {
    draws();
    const banner = snapshot.sections.find((section) => section.type === "HeroBanner")?.props as { headline: string };
    return <p data-testid="store">{banner.headline}</p>;
  },
}));

// next/font/google only runs inside a Next build, so the loaders are replaced with a stub in unit tests.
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

async function open() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  render(
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>
          <Signed />
        </ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>,
  );
  await screen.findByLabelText("Describe your store");
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
}

describe("drawing the store in the editor", () => {
  it("is not repeated for each letter of a request, which the store does not show", async () => {
    await open();
    draws.mockClear();
    await userEvent.type(screen.getByLabelText("Describe your store"), "tienda oscura");
    expect(draws).not.toHaveBeenCalled();
  });

  it("follows what is typed into a section", async () => {
    await open();
    await userEvent.click(screen.getByRole("tab", { name: "Sections" }));
    await userEvent.click(screen.getByRole("button", { name: /^Main banner/ }));
    const headline = screen.getByLabelText("Headline");
    await userEvent.clear(headline);
    await userEvent.type(headline, "Casa Luna");
    expect(await screen.findByTestId("store")).toHaveTextContent("Casa Luna");
  });
});
