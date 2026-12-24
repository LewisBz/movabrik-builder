import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublicStore } from "@/contract";
import { StoreRenderer } from "./store-renderer";

// The hero throws while rendering, as a broken block would in the browser or on the server.
vi.mock("./sections/hero-banner", () => ({
  HeroBanner: () => {
    throw new Error("hero exploded");
  },
}));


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

const STORE: PublicStore = { slug: "casa-prueba", name: "Casa Prueba", currency: "COP", whatsappPhone: null };

describe("StoreRenderer with a section that throws", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it("in preview, shows a message naming the block and keeps the other sections", () => {
    const { container } = render(
      <StoreRenderer snapshot={createDefaultSnapshot("Casa Prueba")} store={STORE} products={[]} mode="preview" />,
    );
    expect(screen.getByText("The Hero banner block could not be shown.")).toBeInTheDocument();
    expect(container.querySelector("[data-block='Navbar']")).not.toBeNull();
    expect(container.querySelector("[data-block='TrustBadges']")).not.toBeNull();
    expect(container.querySelector("[data-block='Footer']")).not.toBeNull();
  });

  it("in live mode, removes the failed block without a message and keeps the other sections", () => {
    const { container } = render(
      <StoreRenderer snapshot={createDefaultSnapshot("Casa Prueba")} store={STORE} products={[]} mode="live" />,
    );
    expect(screen.queryByText(/could not be shown/)).toBeNull();
    expect(container.querySelector("[data-block='HeroBanner']")).toBeNull();
    expect(container.querySelector("[data-block='Navbar']")).not.toBeNull();
    expect(container.querySelector("[data-block='Footer']")).not.toBeNull();
  });
});
