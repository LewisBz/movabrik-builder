import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { LoginForm } from "./login-form";
import { SessionProvider } from "./session-provider";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/login",
}));

function renderLogin(gateway: StorefrontGateway) {
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <LoginForm next="/products" />
      </SessionProvider>
    </GatewayProvider>,
  );
}

describe("LoginForm", () => {
  beforeEach(() => replace.mockReset());

  it("moves focus to the first invalid field and names it in plain words", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    renderLogin(gateway);

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter an email address, for example name@example.com.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveFocus();
  });

  it("gives one message for a wrong password and keeps the typed email", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    const user = userEvent.setup();
    renderLogin(gateway);

    await user.type(screen.getByLabelText(/^Email/), "ana@example.com");
    await user.type(screen.getByLabelText(/^Password/), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Email or password is not correct.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveValue("ana@example.com");
    expect(replace).not.toHaveBeenCalled();
  });

  it("keeps the values after a network error and does not send twice", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    let finish: (value: Awaited<ReturnType<StorefrontGateway["signIn"]>>) => void = () => undefined;
    const signIn = vi.fn<StorefrontGateway["signIn"]>(
      () => new Promise((resolve) => {
        finish = resolve;
      }),
    );
    const user = userEvent.setup();
    renderLogin({ ...gateway, signIn });

    await user.type(screen.getByLabelText(/^Email/), "ana@example.com");
    await user.type(screen.getByLabelText(/^Password/), "correct-horse-1");
    await user.dblClick(screen.getByRole("button", { name: "Sign in" }));
    expect(signIn).toHaveBeenCalledTimes(1);

    finish({ ok: false, error: { code: "NETWORK" } });
    expect(await screen.findByText("You appear to be offline")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email/)).toHaveValue("ana@example.com");
    expect(signIn).toHaveBeenCalledTimes(1);
  });

  it("returns to the requested page after a successful sign-in", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    await gateway.signUp({ email: "ana@example.com", password: "correct-horse-1" });
    await gateway.signOut();
    const user = userEvent.setup();
    renderLogin(gateway);

    await user.type(screen.getByLabelText(/^Email/), "ana@example.com");
    await user.type(screen.getByLabelText(/^Password/), "correct-horse-1");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/products"));
  });
});
