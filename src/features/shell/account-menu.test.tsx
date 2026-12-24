import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SessionProvider } from "@/features/auth/session-provider";
import { GatewayProvider } from "@/features/gateway/provider";
import { PreferredLanguage } from "@/i18n/language-context";
import { saveLanguage } from "@/i18n/preference";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { AccountMenu } from "./account-menu";

vi.mock("next/navigation", () => ({ usePathname: () => "/orders", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

beforeEach(() => {
  window.localStorage.clear();
  saveLanguage("en");
});

async function openMenu() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  await gateway.startDemo();
  render(
    <PreferredLanguage>
      <GatewayProvider gateway={gateway}>
        <SessionProvider>
          <AccountMenu storeName="Casa Luna" storeHref="/s/casa-luna" />
        </SessionProvider>
      </GatewayProvider>
    </PreferredLanguage>,
  );
  await userEvent.click(await screen.findByRole("button", { name: "Account" }));
}

describe("language in the account menu", () => {
  it("changes the menu at once, stays open and marks the language in use", async () => {
    await openMenu();
    const group = screen.getByRole("group", { name: "Language" });
    expect(within(group).getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(within(group).getByRole("button", { name: "Español" }));

    expect(screen.getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Español" })).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.lang).toBe("es");
    expect(screen.getByRole("link", { name: "Ver la tienda" })).toHaveAttribute("href", "/s/casa-luna");
    // The sign-up page has an address for each language.
    expect(screen.getByRole("link", { name: "Crear una cuenta" })).toHaveAttribute("href", "/es/signup");
  });
});
