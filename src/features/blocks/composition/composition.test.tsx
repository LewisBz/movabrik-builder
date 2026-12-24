import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type CompositionProps, type Layer, type PublicProduct, type PublicStore, type Section, type StoreSnapshot } from "@/contract";
import { StoreRenderer, type StoreRendererProps } from "../store-renderer";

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
const PRODUCTS: PublicProduct[] = [
  { id: "p1", storeId: "store-1", title: "Linen shirt", category: "Shirts", price: 89000, assetId: "fashion-linen-01" },
];

const PHOTO: Layer = { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 6, h: 12 } };
const TITLE: Layer = {
  id: "title",
  kind: "text",
  style: "heading",
  text: "Made of layers",
  size: 7,
  color: "text",
  align: "start",
  at: { col: 1, row: 3, w: 5, h: 4 },
};
const NOTE: Layer = { ...TITLE, id: "note", style: "body", text: "A short note", size: 3, color: "muted", at: { col: 1, row: 7, w: 5, h: 2 } };
const CTA: Layer = { id: "cta", kind: "button", text: "Look inside", size: 2, color: "primary", align: "start", at: { col: 1, row: 10, w: 3, h: 2 } };

function snapshotWith(layers: Layer[], more: Partial<CompositionProps> = {}, keep: readonly Section["type"][] = ["Navbar", "ProductGrid", "Footer"]): StoreSnapshot {
  const base = createDefaultSnapshot("Casa Prueba", "en");
  const composition: Section = { id: "layers", type: "Composition", props: { rows: 14, background: "background", layers, ...more } };
  const others = base.sections.filter((section) => keep.includes(section.type));
  const isBefore = (section: Section) => section.type === "Navbar" || section.type === "HeroBanner";
  return { ...base, sections: [...others.filter(isBefore), composition, ...others.filter((section) => !isBefore(section))] };
}

function show(snapshot: StoreSnapshot, more: Partial<StoreRendererProps> = {}) {
  const { container } = render(<StoreRenderer snapshot={snapshot} store={STORE} products={PRODUCTS} mode="live" {...more} />);
  const layer = (id: string) => container.querySelector<HTMLElement>(`[data-layer='${id}']`);
  return { container, layer };
}

describe("a block made of layers", () => {
  it("shows its texts, its picture and its button", () => {
    const { layer } = show(snapshotWith([PHOTO, TITLE, NOTE, CTA]));
    expect(layer("title")).toHaveTextContent("Made of layers");
    expect(layer("note")?.tagName).toBe("P");
    expect(layer("photo")?.querySelector("img")?.getAttribute("alt")).not.toBe("");
    expect(screen.getByRole("link", { name: "Look inside" })).toHaveAttribute("href", "#products");
  });

  it("puts a plate behind the lines of a text on a picture, and nothing behind the others", () => {
    const { layer } = show(snapshotWith([{ ...PHOTO, at: { col: 1, row: 1, w: 12, h: 9 } }, TITLE, { ...NOTE, at: { col: 1, row: 11, w: 5, h: 2 } }]));
    expect(layer("title")).toHaveTextContent("Made of layers");
    expect(layer("title")?.querySelector("span")).toHaveClass("box-decoration-clone");
    expect(layer("title")?.style.getPropertyValue("--fill")).toBe("var(--store-background)");
    expect(layer("note")?.querySelector("span")).toBeNull();
  });

  it("has no button when there are no products to go to", () => {
    const { layer } = show(snapshotWith([TITLE, CTA], {}, ["Navbar"]));
    expect(layer("cta")).toBeNull();
    expect(layer("title")).not.toBeNull();
  });

  it("is written in the order of the phone, and stacked in the order of the layers", () => {
    const { container, layer } = show(snapshotWith([PHOTO, CTA, TITLE, NOTE]));
    expect(Array.from(container.querySelectorAll("[data-layer]"), (element) => element.getAttribute("data-layer"))).toEqual(["photo", "title", "note", "cta"]);
    expect(layer("photo")?.style.zIndex).toBe("0");
    expect(layer("note")?.style.zIndex).toBe("3");
  });

  it("leaves out what is hidden everywhere, and hides the rest only where it is hidden", () => {
    const { layer } = show(snapshotWith([TITLE, { ...NOTE, hidden: true }, { ...PHOTO, phone: { hidden: true } }, { ...CTA, hidden: true, phone: { hidden: false } }]));
    expect(layer("note")).toBeNull();
    expect(layer("title")?.className).not.toContain("hidden");
    expect(layer("photo")).toHaveClass("@max-[40rem]:hidden");
    expect(layer("cta")).toHaveClass("@min-[40rem]:hidden");
  });

  it("hides the decoration from screen readers", () => {
    const shape: Layer = { id: "dot", kind: "shape", form: "ellipse", color: "primary", at: { col: 8, row: 1, w: 3, h: 3 } };
    expect(show(snapshotWith([shape, TITLE])).layer("dot")).toHaveAttribute("aria-hidden", "true");
    cleanup();
    // A picture with a text on it is the ground of that text.
    const over = show(snapshotWith([{ ...PHOTO, at: { col: 1, row: 1, w: 12, h: 14 } }, TITLE])).layer("photo");
    expect(over?.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("carries the only h1 of a live page, and none in a preview", () => {
    const second: Layer = { ...TITLE, id: "second", text: "Second", at: { col: 1, row: 12, w: 5, h: 2 } };
    const { container, layer } = show(snapshotWith([TITLE, second]));
    expect(layer("title")?.tagName).toBe("H1");
    expect(layer("second")?.tagName).toBe("H3");
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    cleanup();
    expect(show(snapshotWith([TITLE, second]), { mode: "preview" }).layer("title")?.tagName).toBe("H2");
  });

  it("leaves the h1 to the Navbar when no title of its own shows on every screen", () => {
    const { container } = show(snapshotWith([NOTE, { ...TITLE, phone: { hidden: true } }]));
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1")?.closest("[data-block]")).toHaveAttribute("data-block", "Navbar");
  });

  it("shares the page with a banner: the first one has the h1", () => {
    const { container } = show(snapshotWith([TITLE], {}, ["Navbar", "HeroBanner", "ProductGrid"]));
    expect(container.querySelector("h1")?.closest("[data-block]")).toHaveAttribute("data-block", "HeroBanner");
  });
});
