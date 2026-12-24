import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GatewayProvider } from "@/features/gateway/provider";
import { PageLanguage } from "@/i18n/language-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { CreateStoreForm } from "./create-store-form";
import { ForgotPasswordScreen, LoginScreen, SignUpScreen } from "./screens";
import { SessionProvider } from "./session-provider";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace, refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/es/login",
}));

function renderInSpanish(node: ReactNode,gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 })) {
  return render(
    <GatewayProvider gateway={gateway}>
      <SessionProvider>
        <PageLanguage language="es">{node}</PageLanguage>
      </SessionProvider>
    </GatewayProvider>,
  );
}

// Each sign-in screen, in the language of its address: its title, its main button and one message that names a number.
describe("the sign-in pages in Spanish", () => {
  beforeEach(() => replace.mockReset());

  afterEach(() => window.localStorage.clear());

  it("sign-in names the screen, keeps the chosen language after a sign-in, and refuses a wrong password in one message", async () => {
    const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
    await gateway.signUp({ email: "ana@example.com", password: "correct-horse-1" });
    await gateway.signOut();
    const user = userEvent.setup();
    renderInSpanish(<LoginScreen language="es" next="/builder" />, gateway);

    expect(screen.getByRole("heading", { level: 1, name: "Iniciar sesión" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Correo electrónico/), "ana@example.com");
    await user.type(screen.getByLabelText(/^Contraseña/), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByText("El correo o la contraseña no son correctos.")).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Contraseña/));
    await user.type(screen.getByLabelText(/^Contraseña/), "correct-horse-1");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/builder"));
    expect(window.localStorage.getItem("movabrik.language")).toBe("es");
  });

  it("sign-up names the screen and gives the number of characters for the password", async () => {
    const user = userEvent.setup();
    renderInSpanish(<SignUpScreen language="es" />);

    expect(screen.getByRole("heading", { level: 1, name: "Crear una cuenta" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Correo electrónico/), "ana@example.com");
    await user.type(screen.getByLabelText(/^Contraseña/), "corta");
    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByText("Usa al menos 8 caracteres.")).toBeInTheDocument();
  });

  it("password reset names the screen and says what is wrong with the email", async () => {
    renderInSpanish(<ForgotPasswordScreen language="es" />);

    expect(screen.getByRole("heading", { level: 1, name: "Restablecer tu contraseña" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Enviar enlace" }));
    expect(await screen.findByText("Escribe un correo, por ejemplo nombre@ejemplo.com.")).toBeInTheDocument();
  });

  it("the store name gives the number of characters it needs", async () => {
    const user = userEvent.setup();
    renderInSpanish(<CreateStoreForm />);

    await user.type(screen.getByLabelText(/^Nombre de la tienda/), "A");
    await user.click(screen.getByRole("button", { name: "Crear tienda" }));
    expect(await screen.findByText("Usa al menos 2 caracteres.")).toBeInTheDocument();
  });
});
