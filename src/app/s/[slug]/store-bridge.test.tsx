import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublishedStore, type Result, type StorefrontGateway } from "@/contract";
import { GatewayProvider } from "@/features/gateway/provider";
import { MOCK_STORAGE_KEY } from "@/mocks/fixtures";
import { StoreBridge } from "./store-bridge";
import { verifyPublished } from "./published";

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

function published(name: string): PublishedStore {
  return {
    store: { slug: "casa-prueba", name, currency: "COP", whatsappPhone: null },
    snapshot: createDefaultSnapshot(name),
    products: [],
  };
}

function gatewayWith(...answers: Result<PublishedStore>[]) {
  const getPublishedStore = vi.fn();
  for (const answer of answers) getPublishedStore.mockResolvedValueOnce(answer);
  return { gateway: { getPublishedStore } as unknown as StorefrontGateway, getPublishedStore };
}

function renderBridge(options: { readonly gateway: StorefrontGateway; readonly serverView: ReactNode; readonly fingerprint: string | null }) {
  return render(
    <GatewayProvider gateway={options.gateway}>
      <StoreBridge slug="casa-prueba" fingerprint={options.fingerprint} serverView={options.serverView} />
    </GatewayProvider>,
  );
}

const SERVER_TEXT = "server copy";

describe("StoreBridge when the server has the store", () => {
  it("keeps the server markup when the browser holds the same published store", async () => {
    const same = verifyPublished(published("Casa Prueba"));
    const { gateway, getPublishedStore } = gatewayWith({ ok: true, data: published("Casa Prueba") });
    renderBridge({ gateway, serverView: <p>{SERVER_TEXT}</p>, fingerprint: same?.fingerprint ?? null });
    await waitFor(() => expect(getPublishedStore).toHaveBeenCalledTimes(1));
    expect(screen.getByText(SERVER_TEXT)).toBeInTheDocument();
  });

  it("shows the browser version when it holds a different published store", async () => {
    const serverFingerprint = verifyPublished(published("Server name"))?.fingerprint ?? null;
    const { gateway } = gatewayWith({ ok: true, data: published("Browser name") });
    const { container } = renderBridge({ gateway, serverView: <p>{SERVER_TEXT}</p>, fingerprint: serverFingerprint });
    await waitFor(() => expect(container.querySelector("[data-store-renderer]")).not.toBeNull());
    expect(screen.queryByText(SERVER_TEXT)).toBeNull();
  });

  it("keeps the server markup when the browser has no answer", async () => {
    const { gateway, getPublishedStore } = gatewayWith({ ok: false, error: { code: "NOT_FOUND" } });
    renderBridge({ gateway, serverView: <p>{SERVER_TEXT}</p>, fingerprint: "abc" });
    await waitFor(() => expect(getPublishedStore).toHaveBeenCalledTimes(1));
    expect(screen.getByText(SERVER_TEXT)).toBeInTheDocument();
  });
});

describe("StoreBridge when the server does not know the slug", () => {
  it("shows the loading skeleton until the browser has answered", () => {
    const pending = new Promise<Result<PublishedStore>>(() => undefined);
    const gateway = { getPublishedStore: vi.fn(() => pending) } as unknown as StorefrontGateway;
    renderBridge({ gateway, serverView: null, fingerprint: null });
    expect(screen.getByRole("status", { name: /loading/i })).toBeInTheDocument();
    expect(screen.queryByText("This store is not available")).toBeNull();
  });

  it("shows the browser store when the browser holds it", async () => {
    const { gateway } = gatewayWith({ ok: true, data: published("Browser only") });
    const { container } = renderBridge({ gateway, serverView: null, fingerprint: null });
    await waitFor(() => expect(container.querySelector("[data-store-renderer]")).not.toBeNull());
  });

  it("shows the same unavailable message for a store that is not published", async () => {
    const { gateway } = gatewayWith({ ok: false, error: { code: "NOT_FOUND" } });
    renderBridge({ gateway, serverView: null, fingerprint: null });
    expect(await screen.findByRole("heading", { level: 1, name: "This store is not available" })).toBeInTheDocument();
  });

  it("shows an error with a retry that asks the browser again", async () => {
    const { gateway, getPublishedStore } = gatewayWith(
      { ok: false, error: { code: "UNKNOWN" } },
      { ok: false, error: { code: "NOT_FOUND" } },
    );
    renderBridge({ gateway, serverView: null, fingerprint: null });
    const retry = await screen.findByRole("button", { name: "Try again" });
    fireEvent.click(retry);
    expect(await screen.findByRole("heading", { level: 1, name: "This store is not available" })).toBeInTheDocument();
    expect(getPublishedStore).toHaveBeenCalledTimes(2);
  });

  it("checks again when another tab changes the stored state", async () => {
    const { gateway, getPublishedStore } = gatewayWith(
      { ok: false, error: { code: "NOT_FOUND" } },
      { ok: true, data: published("Published elsewhere") },
    );
    const { container } = renderBridge({ gateway, serverView: null, fingerprint: null });
    await screen.findByRole("heading", { level: 1, name: "This store is not available" });
    await act(async () => {
      window.dispatchEvent(new StorageEvent("storage", { key: MOCK_STORAGE_KEY }));
    });
    await waitFor(() => expect(container.querySelector("[data-store-renderer]")).not.toBeNull());
    expect(getPublishedStore).toHaveBeenCalledTimes(2);
  });

  it("ignores storage events for other keys", async () => {
    const { gateway, getPublishedStore } = gatewayWith({ ok: false, error: { code: "NOT_FOUND" } });
    renderBridge({ gateway, serverView: null, fingerprint: null });
    await screen.findByRole("heading", { level: 1, name: "This store is not available" });
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    });
    expect(getPublishedStore).toHaveBeenCalledTimes(1);
  });
});

describe("StoreBridge when the browser copy is partly broken", () => {
  it("shows the valid sections and drops a featured product that is gone", async () => {
    const base = published("Partly broken");
    const sections = base.snapshot.sections.map((section) =>
      section.type === "ProductGrid" ? { ...section, props: { ...section.props, featuredProductIds: ["gone-1"] } } : section,
    );
    const data = { ...base, snapshot: { ...base.snapshot, sections: [sections[0], { id: "hero", type: "HeroBanner" }, ...sections.slice(2)] } as never };
    const { gateway } = gatewayWith({ ok: true, data });
    const { container } = renderBridge({ gateway, serverView: null, fingerprint: null });
    await waitFor(() => expect(container.querySelector('[data-block="Footer"]')).not.toBeNull());
    expect(container.querySelector('[data-block="HeroBanner"]')).toBeNull();
    expect(screen.queryByText("This store is not available")).toBeNull();
  });
});
