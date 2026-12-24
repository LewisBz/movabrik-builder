import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublicProduct, type PublicStore, type StoreSnapshot } from "@/contract";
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

function product(id: string, price: number): PublicProduct {
  return { id, storeId: "store-1", title: `Linen shirt ${id}`, category: "Shirts", price, assetId: "fashion-linen-01" };
}

const PRODUCTS = [product("p1", 147200), product("p2", 89000), product("p3", 230500)];

function snapshot(language: "es" | "en" = "en"): StoreSnapshot {
  return createDefaultSnapshot("Casa Prueba", language);
}

function renderStore(overrides: Partial<StoreRendererProps> = {}) {
  const props: StoreRendererProps = {
    snapshot: snapshot(),
    store: STORE,
    products: PRODUCTS,
    mode: "live",
    ...overrides,
  };
  return render(<StoreRenderer {...props} />);
}

function blockOrder(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("[data-block]")).map((element) => element.getAttribute("data-block") ?? "");
}

describe("StoreRenderer: order and wrapper", () => {
  it("renders the sections in the snapshot order", () => {
    const { container } = renderStore();
    expect(blockOrder(container)).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("sets lang on the wrapper from the snapshot language", () => {
    const { container } = renderStore({ snapshot: snapshot("es") });
    expect(container.querySelector("[data-store-renderer]")).toHaveAttribute("lang", "es");
  });

  it("marks the wrapper with its mode", () => {
    const { container } = renderStore({ mode: "preview" });
    expect(container.querySelector("[data-store-renderer]")).toHaveAttribute("data-mode", "preview");
  });

  it("keeps every section root under the store theme scope", () => {
    const { container } = renderStore();
    const scope = container.querySelector(".store-theme");
    expect(scope).not.toBeNull();
    expect(scope?.querySelector("[data-block='Footer']")).not.toBeNull();
  });
});

describe("StoreRenderer: isolation of invalid sections", () => {
  function brokenSnapshot(): StoreSnapshot {
    const base = snapshot();
    return {
      ...base,
      sections: base.sections.map((section) =>
        section.type === "HeroBanner" ? { ...section, props: { ...section.props, headline: "" } } : section,
      ),
    };
  }

  it("in preview, shows a message that names the broken block and renders the rest", () => {
    const { container } = renderStore({ snapshot: brokenSnapshot(), mode: "preview" });
    expect(screen.getByText("The Hero banner block could not be shown.")).toBeInTheDocument();
    expect(blockOrder(container)).toEqual(["Navbar", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("in live mode, removes the broken block without any message", () => {
    const { container } = renderStore({ snapshot: brokenSnapshot(), mode: "live" });
    expect(screen.queryByText(/could not be shown/)).toBeNull();
    expect(blockOrder(container)).toEqual(["Navbar", "ProductGrid", "TrustBadges", "Footer"]);
  });

  it("gives the message in Spanish for a Spanish store", () => {
    const base = snapshot("es");
    const broken: StoreSnapshot = {
      ...base,
      sections: base.sections.map((section) =>
        section.type === "TrustBadges" ? { ...section, props: { badges: [] } } : section,
      ),
    } as StoreSnapshot;
    renderStore({ snapshot: broken, mode: "preview" });
    expect(screen.getByText("No se pudo mostrar el bloque Trust badges.")).toBeInTheDocument();
  });
});

describe("StoreRenderer: fixed texts and money", () => {
  it("formats prices with the Colombian locale for Spanish stores", () => {
    renderStore({ snapshot: snapshot("es") });
    expect(screen.getByText(/147.200/)).toBeInTheDocument();
  });

  it("formats prices with the US locale for English stores", () => {
    renderStore({ snapshot: snapshot("en") });
    expect(screen.getByText(/147,200/)).toBeInTheDocument();
  });

  it("hides prices when showPrice is off", () => {
    const base = snapshot();
    const hidden: StoreSnapshot = {
      ...base,
      sections: base.sections.map((section) =>
        section.type === "ProductGrid" ? { ...section, props: { ...section.props, showPrice: false } } : section,
      ),
    };
    renderStore({ snapshot: hidden });
    expect(screen.queryByText(/147,200/)).toBeNull();
  });

  it("shows an empty-catalogue message in preview and nothing in live", () => {
    renderStore({ products: [], mode: "preview" });
    expect(screen.getByText("No products to show yet.")).toBeInTheDocument();
    cleanup();

    const live = renderStore({ products: [], mode: "live" });
    expect(screen.queryByText("No products to show yet.")).toBeNull();
    const grid = live.container.querySelector("[data-block='ProductGrid']");
    expect(grid?.textContent?.trim()).toBe("");
  });
});

describe("StoreRenderer: private fields", () => {
  it("never renders cost, margin or supplier data, even when they arrive in the product objects", () => {
    const leaky = PRODUCTS.map((item) => ({ ...item, cost: 987654321, supplierRef: "SUP-SECRET-1", margin: 555777 }));
    const { container } = renderStore({ products: leaky });
    expect(container.innerHTML).not.toContain("987654321");
    expect(container.innerHTML).not.toContain("SUP-SECRET-1");
    expect(container.innerHTML).not.toContain("555777");
  });
});

describe("StoreRenderer: slots", () => {
  it("renders no cart and no add-to-cart control when no slot is given", () => {
    renderStore();
    expect(screen.queryByRole("button", { name: /add to cart/i })).toBeNull();
    expect(screen.queryByTestId("cart-slot")).toBeNull();
  });

  it("renders the cart slot in the Navbar only when the section shows a cart", () => {
    const { container } = renderStore({ slots: { cart: <span data-testid="cart-slot">Cart 0</span> } });
    const navbar = container.querySelector("[data-block='Navbar']");
    expect(navbar?.querySelector("[data-testid='cart-slot']")).not.toBeNull();
  });

  it("calls the add-to-cart slot once per product shown, with the public product", () => {
    const seen: string[] = [];
    renderStore({
      slots: {
        addToCart: (item) => {
          seen.push(item.id);
          return <button type="button">Add {item.id}</button>;
        },
      },
    });
    expect(seen).toEqual(["p1", "p2", "p3"]);
    expect(screen.getByRole("button", { name: "Add p2" })).toBeInTheDocument();
  });

  it("uses the store language for fixed texts and does not translate product data", () => {
    renderStore({ snapshot: snapshot("es"), products: PRODUCTS, slots: { addToCart: () => null } });
    expect(screen.getByText("Linen shirt p1")).toBeInTheDocument();
  });
});

describe("StoreRenderer: links and anchors", () => {
  it("in preview, clicking a link does not navigate", () => {
    const { container } = renderStore({ mode: "preview" });
    const link = container.querySelector("a[href='#products']");
    if (!link) throw new Error("navbar link missing");
    expect(fireEvent.click(link)).toBe(false);
  });

  it("in live mode, a link keeps its default action", () => {
    const { container } = renderStore({ mode: "live" });
    const link = container.querySelector("a[href='#products']");
    if (!link) throw new Error("navbar link missing");
    expect(fireEvent.click(link)).toBe(true);
  });

  it("every in-page link points at an element that exists, and every id is unique", () => {
    const { container } = renderStore();
    const ids = Array.from(container.querySelectorAll("[id]")).map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    const links = Array.from(container.querySelectorAll("a[href^='#']"));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const target = link.getAttribute("href")?.slice(1) ?? "";
      expect(ids).toContain(target);
    }
  });

  it("leaves out a navbar link whose target section does not render", () => {
    const base = snapshot();
    const withoutTrust: StoreSnapshot = { ...base, sections: base.sections.filter((section) => section.id !== "trust") };
    const { container } = renderStore({ snapshot: withoutTrust });
    expect(container.querySelector("a[href='#trust']")).toBeNull();
  });

  it("the hero call to action points at the first product grid", () => {
    const { container } = renderStore();
    const hero = container.querySelector("[data-block='HeroBanner']");
    expect(hero?.querySelector("a[href='#products']")).not.toBeNull();
  });

  it("omits the hero call to action when there is no product grid", () => {
    const base = snapshot();
    const noGrid: StoreSnapshot = { ...base, sections: base.sections.filter((section) => section.type !== "ProductGrid") };
    const { container } = renderStore({ snapshot: noGrid });
    const hero = container.querySelector("[data-block='HeroBanner']");
    expect(hero?.querySelector("a")).toBeNull();
  });

  it("keeps the navbar sticky in live mode only", () => {
    const live = renderStore({ mode: "live" });
    expect(live.container.querySelector("[data-block='Navbar']")?.className).toContain("sticky");
    live.unmount();
    const preview = renderStore({ mode: "preview" });
    expect(preview.container.querySelector("[data-block='Navbar']")?.className).not.toContain("sticky");
  });

  it("gives every section a scroll margin so the sticky navbar does not hide its heading", () => {
    const { container } = renderStore();
    for (const element of Array.from(container.querySelectorAll("[data-block]"))) {
      expect(element.className).toContain("scroll-mt-");
    }
  });
});
