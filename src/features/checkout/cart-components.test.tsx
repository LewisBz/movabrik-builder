import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicProduct, PublicStore, Theme } from "@/contract";
import { AddToCartButton } from "./add-to-cart-button";
import { CartButton } from "./cart-button";
import { CartRoot } from "./cart-root";
import { cartStore } from "./cart-store";

// next/font/google only runs inside a Next build, so the loaders are replaced with a stub here.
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

const SLUG = "casa-test";
const theme: Theme = { paletteId: "midnight-gold", headingFont: "Playfair Display", bodyFont: "Inter", scale: "md", radius: "md" };
const store: PublicStore = { slug: SLUG, name: "Casa Test", currency: "COP", whatsappPhone: "573001112233" };
const products: PublicProduct[] = [
  { id: "p-1", storeId: "s-1", title: "Amber oud", category: "Perfume", price: 184000, assetId: "perfume-light-01" },
  { id: "p-2", storeId: "s-1", title: "Rose", category: "Perfume", price: 92000, assetId: "perfume-light-01" },
];

beforeEach(() => {
  cartStore().write(SLUG, []);
});

describe("cart controls without JavaScript", () => {
  it("are drawn by the server and marked, so a page without scripts can hide them", () => {
    cartStore().write(SLUG, [{ productId: "p-1", quantity: 2 }]);
    const add = renderToStaticMarkup(<AddToCartButton slug={SLUG} language="en" productId="p-1" title="Amber oud" />);
    const cart = renderToStaticMarkup(<CartButton slug={SLUG} language="en" productIds={["p-1"]} />);
    expect(add).toMatch(/<button[^>]* data-early-press="[^"]+"[^>]*>Add to cart<\/button>/);
    expect(cart).toMatch(/<button[^>]* data-early-press="[^"]+"/);
    // What the visitor has in the cart is not known on the server.
    expect(cart).toContain('aria-label="Cart"');
    expect(renderToStaticMarkup(<CartRoot language="en" store={store} theme={theme} products={products} navbarCart={false} />)).toBe("");
  });
});

describe("add to cart on a product card", () => {
  it("adds the product, then shows its quantity with plus and minus", async () => {
    render(<AddToCartButton slug={SLUG} language="en" productId="p-1" title="Amber oud" />);
    await userEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(cartStore().read(SLUG)).toEqual([{ productId: "p-1", quantity: 1 }]);

    const group = screen.getByRole("group", { name: "Amber oud" });
    await userEvent.click(within(group).getByRole("button", { name: "Increase quantity of Amber oud" }));
    expect(cartStore().read(SLUG)).toEqual([{ productId: "p-1", quantity: 2 }]);
    expect(within(group).getByText("2")).toBeInTheDocument();

    await userEvent.click(within(group).getByRole("button", { name: "Decrease quantity of Amber oud" }));
    await userEvent.click(within(group).getByRole("button", { name: "Decrease quantity of Amber oud" }));
    expect(cartStore().read(SLUG)).toEqual([]);
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeInTheDocument();
  });

  it("announces the addition in a status region", async () => {
    render(<AddToCartButton slug={SLUG} language="en" productId="p-2" title="Rose" />);
    await userEvent.click(screen.getByRole("button", { name: "Add to cart" }));
    expect(screen.getByRole("status")).toHaveTextContent("Rose added to your cart.");
  });
});

describe("cart count and floating button", () => {
  it("counts only the products on sale in the navbar button", () => {
    cartStore().write(SLUG, [
      { productId: "p-1", quantity: 2 },
      { productId: "gone", quantity: 5 },
    ]);
    render(<CartButton slug={SLUG} language="en" productIds={["p-1", "p-2"]} />);
    expect(screen.getByRole("button", { name: "Cart, 2 items" })).toBeInTheDocument();
  });

  it("shows a floating button when the navbar has no cart, once there are items", () => {
    cartStore().write(SLUG, [{ productId: "p-2", quantity: 3 }]);
    render(<CartRoot language="es" store={store} theme={theme} products={products} navbarCart={false} />);
    expect(screen.getByRole("button", { name: "Carrito, 3 productos" })).toBeInTheDocument();
  });

  it("shows no floating button when the navbar already has the cart", () => {
    cartStore().write(SLUG, [{ productId: "p-2", quantity: 1 }]);
    render(<CartRoot language="en" store={store} theme={theme} products={products} navbarCart />);
    expect(screen.queryByRole("button", { name: /Cart, 1 item/ })).toBeNull();
  });

  it("removes a product that is gone from the store and explains it", async () => {
    cartStore().write(SLUG, [
      { productId: "p-2", quantity: 1 },
      { productId: "gone", quantity: 1 },
    ]);
    render(<CartRoot language="en" store={store} theme={theme} products={products} navbarCart={false} />);
    expect(await screen.findByRole("status")).toHaveTextContent("One product was removed from your cart");
    expect(cartStore().read(SLUG)).toEqual([{ productId: "p-2", quantity: 1 }]);
  });
});
