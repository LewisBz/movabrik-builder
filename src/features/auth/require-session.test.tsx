import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { RequireSession } from "./require-session";
import { SessionProvider, useSession } from "./session-provider";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/products",
}));

function Private() {
  const { signOut } = useSession();
  return (
    <button type="button" onClick={() => void signOut()}>
      private content
    </button>
  );
}

function renderGuard() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <RequireSession>
          <Private />
        </RequireSession>
      </SessionProvider>
    </GatewayProvider>,
  );
}

describe("RequireSession", () => {
  beforeEach(() => replace.mockReset());

  it("never shows private content to a signed-out visitor and sends them to sign-in with the path", async () => {
    renderGuard();

    expect(screen.queryByText("private content")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login?next=%2Fproducts"));
  });

  it("sends a visitor who signed out on purpose to the start page", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    await gateway.startDemo();
    render(
      <GatewayProvider gateway={gateway}>
        <SessionProvider>
          <RequireSession>
            <Private />
          </RequireSession>
        </SessionProvider>
      </GatewayProvider>,
    );

    const button = await screen.findByRole("button", { name: "private content" });
    button.click();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    expect(replace).not.toHaveBeenCalledWith(expect.stringContaining("/login"));
  });
});
