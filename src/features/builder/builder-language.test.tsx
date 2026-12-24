import type { ReactNode } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StorefrontGateway } from "@/contract";
import { ToastProvider } from "@/components/ui";
import { GatewayProvider } from "@/features/gateway/provider";
import { CurrentStoreProvider, useCurrentStore } from "@/features/shell/current-store";
import { PageLanguage, PreferredLanguage } from "@/i18n/language-context";
import { saveLanguage } from "@/i18n/preference";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { BuilderWorkspace } from "./builder-screen";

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

async function demoGateway() {
  const gateway = createMockGateway({ storage: createMemoryStorage() });
  const started = await gateway.startDemo();
  if (!started.ok) throw new Error("demo did not start");
  return gateway;
}

function Signed() {
  const { store } = useCurrentStore();
  return store === null ? null : <BuilderWorkspace store={store} />;
}

function Providers({ gateway, children }: { readonly gateway: StorefrontGateway; readonly children: ReactNode }) {
  return (
    <GatewayProvider gateway={gateway}>
      <CurrentStoreProvider>
        <ToastProvider>{children}</ToastProvider>
      </CurrentStoreProvider>
    </GatewayProvider>
  );
}

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

afterEach(() => {
  // The language choice outlives a test in this module, so it goes back to English here.
  saveLanguage("en");
});

describe("the builder in Spanish", () => {
  it("shows its title, its main button, and the number in a message", async () => {
    const gateway = await demoGateway();
    render(
      <PageLanguage language="es">
        <Providers gateway={gateway}>
          <Signed />
        </Providers>
      </PageLanguage>,
    );
    expect(await screen.findByLabelText("Describe tu tienda")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Editor" })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Describe tu tienda"), "ab");
    await userEvent.click(screen.getByRole("button", { name: "Crear mi tienda" }));
    expect(
      screen.getByText("Escribe al menos 3 caracteres para que el asistente tenga con qué crear la tienda."),
    ).toBeInTheDocument();
  });
});

describe("the sections in Spanish", () => {
  it("names the sections with the merchant's words, and counts them", async () => {
    const gateway = await demoGateway();
    render(
      <PageLanguage language="es">
        <Providers gateway={gateway}>
          <Signed />
        </Providers>
      </PageLanguage>,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Secciones" }));
    expect(screen.getByRole("heading", { level: 2, name: "Secciones de tu tienda" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /^Banner principal/ }));
    expect(screen.getByRole("heading", { level: 2, name: "Editar Banner principal" })).toBeInTheDocument();
    expect(screen.getByText("Sección 2 de 5")).toBeInTheDocument();
  });
});

describe("the versions in Spanish", () => {
  it("say what each one changed in Spanish", async () => {
    const gateway = await demoGateway();
    render(
      <PageLanguage language="es">
        <Providers gateway={gateway}>
          <Signed />
        </Providers>
      </PageLanguage>,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Versiones" }));
    expect(await screen.findByText(/^Creada · \d+ secciones$/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Hoy" })).toBeInTheDocument();
  });
});

describe("the design panel in Spanish", () => {
  it("names its groups and options in Spanish, and keeps the palette names", async () => {
    const gateway = await demoGateway();
    render(
      <PageLanguage language="es">
        <Providers gateway={gateway}>
          <Signed />
        </Providers>
      </PageLanguage>,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Diseño" }));
    expect(screen.getByRole("radiogroup", { name: "Colores" })).toBeInTheDocument();
    expect(screen.getByRole("radiogroup", { name: "Tamaño del texto" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Grande/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /^Midnight gold/ })).toBeInTheDocument();
  });
});

describe("changing the language while the editor holds unsaved edits", () => {
  it("keeps the edit, shows Spanish, and does not read the versions again", async () => {
    const gateway = await demoGateway();
    const listRevisions = vi.spyOn(gateway, "listRevisions");
    render(
      <PreferredLanguage>
        <Providers gateway={gateway}>
          <Signed />
        </Providers>
      </PreferredLanguage>,
    );
    await userEvent.click(await screen.findByRole("tab", { name: "Sections" }));
    await userEvent.click(screen.getByRole("button", { name: /^Main banner/ }));
    await userEvent.clear(screen.getByLabelText("Headline"));
    await userEvent.type(screen.getByLabelText("Headline"), "Kept while switching");
    const reads = listRevisions.mock.calls.length;

    act(() => saveLanguage("es"));

    expect(await screen.findByRole("tab", { name: "Secciones" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Editor" })).toBeInTheDocument();
    expect(screen.getByLabelText("Titular")).toHaveValue("Kept while switching");
    expect(screen.getByRole("button", { name: "Guardar versión" })).toBeInTheDocument();
    expect(listRevisions.mock.calls.length).toBe(reads);
  });
});
