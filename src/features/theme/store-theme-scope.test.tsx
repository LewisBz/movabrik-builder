import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Theme } from "@/contract";
import { StoreThemeScope } from "./store-theme-scope";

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

const theme: Theme = { paletteId: "midnight-gold", headingFont: "Montserrat", bodyFont: "Lato", scale: "lg", radius: "lg" };

describe("StoreThemeScope", () => {
  it("renders its children inside a store wrapper", () => {
    render(
      <StoreThemeScope theme={theme}>
        <p>Store content</p>
      </StoreThemeScope>,
    );
    expect(screen.getByText("Store content").closest(".store-theme")).not.toBeNull();
  });

  it("sets every --store variable and the container query type on its own element only", () => {
    const { container } = render(
      <StoreThemeScope theme={theme}>
        <p>Inside</p>
      </StoreThemeScope>,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.style.getPropertyValue("--store-background")).toBe("#0B0B0F");
    expect(wrapper.style.getPropertyValue("--store-size-h1")).toMatch(/cqi/);
    expect(wrapper.style.containerType).toBe("inline-size");
    expect(wrapper.style.colorScheme).toBe("dark");
    expect(document.documentElement.style.getPropertyValue("--store-background")).toBe("");
  });

  // cqi units on the container element itself would measure its ancestor, not the store.
  it("sizes the body text on a child of the container, so cqi follows the store width", () => {
    const { container } = render(
      <StoreThemeScope theme={theme}>
        <p>Sized</p>
      </StoreThemeScope>,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    expect(wrapper.style.fontSize).toBe("");
    expect((wrapper.firstElementChild as HTMLElement).style.fontSize).toBe("var(--store-size-body)");
  });

  it("uses a light colour scheme on a light palette", () => {
    const { container } = render(
      <StoreThemeScope theme={{ ...theme, paletteId: "ivory-ink" }}>
        <p>Light</p>
      </StoreThemeScope>,
    );
    expect((container.firstElementChild as HTMLElement).style.colorScheme).toBe("light");
  });

  it("does not set builder tokens on its element", () => {
    const { container } = render(
      <StoreThemeScope theme={theme}>
        <p>Inside</p>
      </StoreThemeScope>,
    );
    const wrapper = container.firstElementChild as HTMLElement;
    const names = Array.from(wrapper.style).filter((name) => name.startsWith("--"));
    expect(names.every((name) => name.startsWith("--store-"))).toBe(true);
  });
});
