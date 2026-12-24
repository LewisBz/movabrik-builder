// @vitest-environment node
import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSnapshot, type PublicProduct, type PublicStore } from "@/contract";
import { StoreRenderer } from "./store-renderer";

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
// Enough products to pass the size at which React streams a Suspense boundary out of order.
const PRODUCTS: PublicProduct[] = Array.from({ length: 24 }, (_, index) => ({
  id: `p${index}`,
  storeId: "store-1",
  title: `Linen shirt ${index}`,
  category: "Shirts",
  price: 89000,
  assetId: "fashion-linen-01",
}));

async function serverHtml(mode: "live" | "preview"): Promise<string> {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const stream = await renderToReadableStream(
    <StoreRenderer snapshot={createDefaultSnapshot("Casa Prueba")} store={STORE} products={PRODUCTS} mode={mode} />,
    { onError: () => undefined },
  );
  await stream.allReady;
  return new Response(stream).text();
}

describe.each(["live", "preview"] as const)("StoreRenderer on the server, %s", (mode) => {
  it("keeps the other sections in place without needing any script", async () => {
    const html = await serverHtml(mode);
    for (const block of ["Navbar", "ProductGrid", "TrustBadges", "Footer"]) {
      expect(html).toContain(`data-block="${block}"`);
    }
    expect(html).not.toContain('data-block="HeroBanner"');
    expect(html).not.toContain("<div hidden");
    expect(html).not.toContain("$RC");
  });
});

// Fails only where there is no window, like a component that reads the browser while it renders.
function NestedServerFailure(): never {
  throw new Error("nested element exploded");
}

describe.each(["live", "preview"] as const)("StoreRenderer on the server with a broken element inside a block, %s", (mode) => {
  it("drops that block only and still answers", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const title = (<NestedServerFailure />) as unknown as string;
    const products = PRODUCTS.map((product, index) => (index === 0 ? { ...product, title } : product));
    const stream = await renderToReadableStream(
      <StoreRenderer snapshot={createDefaultSnapshot("Casa Prueba")} store={STORE} products={products} mode={mode} />,
    );
    await stream.allReady;
    const html = await new Response(stream).text();

    for (const block of ["Navbar", "TrustBadges", "Footer"]) expect(html).toContain(`data-block="${block}"`);
    expect(html).not.toContain('data-block="ProductGrid"');
    expect(html).toContain('data-server-failed="products"');
    expect(html.includes("could not be shown")).toBe(mode === "preview");
    expect(html).not.toContain("<div hidden");
  });
});

describe("the buttons of a store on the server", () => {
  async function withSlots(addToCart: (product: PublicProduct) => ReactNode): Promise<string> {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const stream = await renderToReadableStream(
      <StoreRenderer
        snapshot={createDefaultSnapshot("Casa Prueba")}
        store={STORE}
        products={PRODUCTS}
        mode="live"
        slots={{ cart: <button type="button">Cart</button>, addToCart }}
      />,
      { onError: () => undefined },
    );
    await stream.allReady;
    return new Response(stream).text();
  }

  it("are in their place from the first HTML, so a slow phone shows them with the products", async () => {
    // Long enough for React to send a Suspense boundary apart.
    const html = await withSlots((product) => <button type="button" title={"x".repeat(2000)}>{`Add ${product.id}`}</button>);
    expect(html).not.toContain("<template");
    expect(html).not.toContain("$RC");
    expect(html.indexOf(">Cart</button>")).toBeLessThan(html.indexOf('data-block="ProductGrid"'));
    expect(html.match(/>Add p\d+<\/button>/g)).toHaveLength(PRODUCTS.length);
  });

  it("disappear alone when one of them fails", async () => {
    function Broken(): never {
      throw new Error("button exploded");
    }
    const html = await withSlots((product) => (product.id === "p3" ? <Broken /> : <button type="button">{`Add ${product.id}`}</button>));
    expect(html).toContain("Linen shirt 3");
    expect(html).toContain(">Add p4</button>");
    expect(html).not.toContain(">Add p3</button>");
  });
});
