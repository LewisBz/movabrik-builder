// @vitest-environment node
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
