import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PageLanguage } from "@/i18n/language-context";
import { createMemoryStorage, createMockGateway } from "@/mocks/gateway-mock";
import { createDemoRuntime } from "./demo-runtime";
import { LandingDemoButton } from "./landing-demo-button";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/",
}));

function setup() {
  const gateway = createMockGateway({ storage: createMemoryStorage(), latencyMs: 0 });
  const startDemo = vi.fn(gateway.startDemo);
  const runtime = createDemoRuntime({ ...gateway, startDemo });
  const load = vi.fn(async () => runtime);
  return { gateway, startDemo, load };
}

describe("LandingDemoButton", () => {
  beforeEach(() => push.mockReset());

  it("can be used at once, and loads nothing while the page renders", () => {
    const { load } = setup();
    render(<LandingDemoButton loadRuntime={load} />);

    expect(screen.getByRole("button", { name: "Try the demo" })).toBeEnabled();
    expect(load).not.toHaveBeenCalled();
  });

  it("loads the session code on pointer or focus intent", () => {
    const { load } = setup();
    render(<LandingDemoButton loadRuntime={load} />);

    fireEvent.focus(screen.getByRole("button", { name: "Try the demo" }));

    expect(load).toHaveBeenCalled();
  });

  it("starts one demo on repeated clicks and opens the builder", async () => {
    const { load, startDemo } = setup();
    render(<LandingDemoButton loadRuntime={load} />);

    const button = screen.getByRole("button", { name: "Try the demo" });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder"));
    expect(startDemo).toHaveBeenCalledTimes(1);
  });

  it("continues an existing session without being asked, and without loading the gateway", async () => {
    const { load, startDemo } = setup();
    render(<LandingDemoButton loadRuntime={load} peek={async () => true} />);

    const link = await screen.findByRole("link", { name: "Continue editing" });
    expect(link).toHaveAttribute("href", "/builder");
    expect(load).not.toHaveBeenCalled();
    expect(startDemo).not.toHaveBeenCalled();
  });

  it("asks the gateway when the session cannot be told from the browser alone", async () => {
    const { gateway, load } = setup();
    await gateway.startDemo();
    render(<LandingDemoButton loadRuntime={load} peek={async () => null} />);

    expect(await screen.findByRole("link", { name: "Continue editing" })).toBeInTheDocument();
  });

  it("says what failed when the demo cannot start, and lets the visitor try again", async () => {
    const load = vi.fn(async () => {
      throw new Error("chunk failed");
    });
    render(<LandingDemoButton loadRuntime={load} />);

    fireEvent.click(screen.getByRole("button", { name: "Try the demo" }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try the demo" })).toBeEnabled();
  });

  it("saves the language of the page before the builder opens, so the dashboard follows it", async () => {
    const { load } = setup();
    render(
      <PageLanguage language="es">
        <LandingDemoButton loadRuntime={load} />
      </PageLanguage>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Probar la demo" }));

    await waitFor(() => expect(push).toHaveBeenCalledWith("/builder"));
    expect(window.localStorage.getItem("movabrik.language")).toBe("es");
    window.localStorage.clear();
  });
});
