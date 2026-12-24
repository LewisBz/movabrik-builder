import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { SessionProvider } from "./session-provider";
import { StartDemoButton } from "./start-demo-button";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
}));

function renderWith(gateway: StorefrontGateway) {
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <StartDemoButton />
      </SessionProvider>
    </GatewayProvider>,
  );
}

function freshGateway(): StorefrontGateway {
  return createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
}

describe("StartDemoButton", () => {
  beforeEach(() => {
    push.mockReset();
  });

  it("starts one demo on repeated clicks and opens the builder", async () => {
    const gateway = freshGateway();
    const startDemo = vi.fn(gateway.startDemo);
    renderWith({ ...gateway, startDemo });

    const button = await screen.findByRole("button", { name: "Try the demo" });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder"));
    expect(startDemo).toHaveBeenCalledTimes(1);
  });

  it("continues an existing session instead of creating another store", async () => {
    const gateway = freshGateway();
    await gateway.startDemo();
    const startDemo = vi.fn(gateway.startDemo);
    renderWith({ ...gateway, startDemo });

    const link = await screen.findByRole("link", { name: "Continue editing" });
    expect(link).toHaveAttribute("href", "/builder");
    expect(startDemo).not.toHaveBeenCalled();
  });

  it("shows the error next to the button and retries without a second click on a new store", async () => {
    const gateway = freshGateway();
    const startDemo = vi
      .fn<StorefrontGateway["startDemo"]>()
      .mockResolvedValueOnce({ ok: false, error: { code: "NETWORK" } })
      .mockImplementation(gateway.startDemo);
    renderWith({ ...gateway, startDemo });

    fireEvent.click(await screen.findByRole("button", { name: "Try the demo" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You appear to be offline");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder"));
    expect(startDemo).toHaveBeenCalledTimes(2);
  });
});
