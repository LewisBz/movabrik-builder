import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { CreateStoreForm } from "./create-store-form";
import { LoginForm } from "./login-form";
import { SessionProvider } from "./session-provider";
import { SignUpForm } from "./signup-form";
import { StartDemoButton } from "./start-demo-button";

// The router is told to go, but the next page has not arrived: what a slow phone shows for some seconds.
const go = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: go, replace: go, refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/login",
}));

const PASSWORD = "correct-horse-1";
const newGateway = () => createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
const show = (gateway: StorefrontGateway, form: ReactNode) =>
  render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>{form}</SessionProvider>
    </GatewayProvider>,
  );

async function expectBusy(name: string) {
  await waitFor(() => expect(go).toHaveBeenCalledTimes(1));
  const button = screen.getByRole("button", { name: new RegExp(name) });
  expect(button).toHaveAttribute("aria-busy", "true");
  await userEvent.click(button);
  expect(go).toHaveBeenCalledTimes(1);
}

describe("a form that worked stays busy until the next page arrives", () => {
  beforeEach(() => go.mockReset());

  it("sign in", async () => {
    const gateway = newGateway();
    await gateway.signUp({ email: "ana@example.com", password: PASSWORD });
    await gateway.signOut();
    show(gateway, <LoginForm next="/builder" />);
    await userEvent.type(screen.getByLabelText(/^Email/), "ana@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), PASSWORD);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await expectBusy("Sign in");
  });

  it("create an account", async () => {
    show(newGateway(), <SignUpForm />);
    await userEvent.type(screen.getByLabelText(/^Email/), "ana@example.com");
    await userEvent.type(screen.getByLabelText(/^Password/), PASSWORD);
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    await expectBusy("Create account");
  });

  it("create the store", async () => {
    const gateway = newGateway();
    await gateway.signUp({ email: "ana@example.com", password: PASSWORD });
    show(gateway, <CreateStoreForm />);
    await userEvent.type(screen.getByRole("textbox"), "Aroma");
    const submit = screen.getByRole("button", { name: "Create store" });
    await userEvent.click(submit);
    await expectBusy("Create store");
  });

  it("try the demo", async () => {
    show(newGateway(), <StartDemoButton />);
    await userEvent.click(await screen.findByRole("button", { name: "Try the demo" }));
    await expectBusy("Starting");
  });
});
