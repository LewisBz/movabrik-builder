import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SessionProvider } from "@/features/auth/session-provider";
import { GatewayProvider } from "@/features/gateway/provider";
import { PageLanguage } from "@/i18n/language-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { LandingPage } from "./landing-page";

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

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/es",
}));

function renderSpanishLanding() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <PageLanguage language="es">
          <LandingPage language="es" />
        </PageLanguage>
      </SessionProvider>
    </GatewayProvider>,
  );
}

describe("LandingPage in Spanish", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("states the benefit in Spanish and offers the demo without sign-up", async () => {
    renderSpanishLanding();

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "De una idea a una tienda que vende, sin que nada se rompa" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Probar la demo" })).toBeEnabled();
    expect(screen.getByText("No necesitas registrarte")).toBeInTheDocument();
  });

  it("shows the margin of the example products with the decimal mark of Spanish", () => {
    renderSpanishLanding();

    const profit = document.getElementById("profit") as HTMLElement;
    const row = within(profit).getByText("Oud nocturno 50 ml").closest("tr");
    expect(row).toHaveTextContent(/37,5\s?%/);
    expect(within(profit).getByRole("columnheader", { name: "Margen" })).toBeInTheDocument();
  });

  it("only links to sections that exist on the page", () => {
    const { container } = renderSpanishLanding();

    const anchors = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
    for (const anchor of anchors) {
      const id = anchor.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(id), `missing #${id}`).not.toBeNull();
    }
  });
});
