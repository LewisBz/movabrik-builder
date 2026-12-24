import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublicProduct, type PublicStore, type Section, type StoreSnapshot } from "@/contract";
import { StoreRenderer, type StoreRendererProps } from "./store-renderer";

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
const CATEGORY = "A category name long enough to wrap";
const PRODUCTS: PublicProduct[] = [
  { id: "p1", storeId: "store-1", title: "Linen shirt", category: CATEGORY, price: 89000, assetId: "fashion-linen-01" },
];

function snapshotWith(change: (sections: Section[]) => Section[] = (sections) => sections): StoreSnapshot {
  const base = createDefaultSnapshot("Casa Prueba", "en");
  return { ...base, sections: change(base.sections) };
}

function renderStore(overrides: Partial<StoreRendererProps> = {}) {
  return render(<StoreRenderer snapshot={snapshotWith()} store={STORE} products={PRODUCTS} mode="live" {...overrides} />);
}

const without =
  (...types: Section["type"][]) =>
  (sections: Section[]) =>
    sections.filter((section) => !types.includes(section.type));

function headings(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll("h1"));
}

describe("StoreRenderer: one h1 per live page", () => {
  it("uses the first hero headline", () => {
    const twoHeroes = snapshotWith((sections) =>
      sections.flatMap((section): Section[] => (section.type === "HeroBanner" ? [section, { ...section, id: "hero-2" }] : [section])),
    );
    const { container } = renderStore({ snapshot: twoHeroes });
    expect(headings(container)).toHaveLength(1);
    expect(headings(container)[0]?.closest("[data-block]")?.id).toBe("hero");
  });

  it("uses the Navbar store name when there is no hero", () => {
    const { container } = renderStore({ snapshot: snapshotWith(without("HeroBanner")) });
    expect(headings(container)).toHaveLength(1);
    expect(headings(container)[0]?.closest("[data-block='Navbar']")).not.toBeNull();
  });

  it("adds a visually hidden store name when there is neither", () => {
    const { container } = renderStore({ snapshot: snapshotWith(without("HeroBanner", "Navbar")) });
    expect(headings(container)).toHaveLength(1);
    expect(headings(container)[0]).toHaveTextContent("Casa Prueba");
    expect(headings(container)[0]).toHaveClass("sr-only");
  });

  it("keeps one h1 when the theme cannot be read", () => {
    const broken = { ...snapshotWith(), theme: {} as StoreSnapshot["theme"] };
    const { container } = renderStore({ snapshot: broken });
    expect(headings(container)).toHaveLength(1);
  });

  it.each([
    ["with a hero", snapshotWith()],
    ["without a hero", snapshotWith(without("HeroBanner"))],
    ["without hero and navbar", snapshotWith(without("HeroBanner", "Navbar"))],
  ])("emits no h1 in preview, %s", (_, snapshot) => {
    const { container } = renderStore({ snapshot, mode: "preview" });
    expect(headings(container)).toHaveLength(0);
  });
});

describe("StoreRenderer: links to sections that render nothing", () => {
  it("drops navbar and footer links and the hero button for an empty catalogue in live mode", () => {
    const linked = snapshotWith((sections) =>
      sections.map((section) =>
        section.type === "Footer"
          ? { ...section, props: { ...section.props, links: [{ label: "Shop", targetSectionId: "products" }] } }
          : section,
      ),
    );
    const { container } = renderStore({ snapshot: linked, products: [] });
    expect(container.querySelector("a[href='#products']")).toBeNull();
    expect(screen.queryByText("Shop")).toBeNull();
    expect(container.querySelector("a[href='#trust']")).not.toBeNull();
  });

  it("keeps them in preview, where the empty grid shows a note", () => {
    const { container } = renderStore({ products: [], mode: "preview" });
    expect(container.querySelector("[data-block='HeroBanner'] a[href='#products']")).not.toBeNull();
  });
});

describe("StoreRenderer: product cards", () => {
  it("clamps the category to one line", () => {
    renderStore();
    expect(screen.getByText(CATEGORY)).toHaveClass("line-clamp-1");
  });
});
