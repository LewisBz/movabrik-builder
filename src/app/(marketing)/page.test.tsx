import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SessionProvider } from "@/features/auth/session-provider";
import { GatewayProvider } from "@/features/gateway/provider";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import HomePage from "./page";

// next/font/google only runs inside a Next build, so the loaders are replaced with a stub in unit tests.
vi.mock("next/font/google", () => {
  const loader = (options: { variable?: string }) => ({ className: "font-stub", variable: options.variable ?? "", style: {} });
  return {
    Cormorant_Garamond: loader,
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

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
}));

function renderHome() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <HomePage />
      </SessionProvider>
    </GatewayProvider>,
  );
}

describe("HomePage", () => {
  it("states the benefit in the main heading and offers the demo without sign-up", async () => {
    renderHome();

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "From an idea to a store that sells, without anything breaking" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Try the demo" })).toBeEnabled();
    expect(screen.getByText("No sign-up needed")).toBeInTheDocument();
  });

  it("shows the example store as inert preview and swaps it when another request is chosen", async () => {
    const { container } = renderHome();
    const requests = screen.getByRole("group", { name: "Example requests" });

    expect(within(requests).getByRole("button", { name: "Perfume shop" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector("[inert]")).not.toBeNull();
    expect(screen.getByText("Aroma Nocturno")).toBeInTheDocument();

    fireEvent.click(within(requests).getByRole("button", { name: "Things for the home" }));

    expect(within(requests).getByRole("button", { name: "Things for the home" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Hogar Sereno")).toBeInTheDocument();
    expect(screen.queryByText("Aroma Nocturno")).not.toBeInTheDocument();
  });

  it("labels the plans as planned, with no amounts and no purchase button", () => {
    renderHome();

    const plans = document.getElementById("plans");
    expect(plans).not.toBeNull();
    expect(within(plans as HTMLElement).getByText("Planned pricing")).toBeInTheDocument();
    expect(within(plans as HTMLElement).queryByRole("button")).toBeNull();
    expect(plans?.textContent).not.toMatch(/\$|COP|USD|\d/);
  });

  it("only links to sections that exist on the page", () => {
    const { container } = renderHome();

    const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
    for (const anchor of anchors) {
      const id = anchor.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(id), `missing #${id}`).not.toBeNull();
    }
  });
});
