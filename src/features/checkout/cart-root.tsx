"use client";

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { CartIcon } from "@/components/ui/icons";
import { type Language, type PublicProduct, type PublicStore, type Theme } from "@/contract";
import { colourSchemeOf, themeToStyle } from "@/features/theme/theme-style";
import { storeFontClassNames } from "@/features/theme/fonts";
import { cartCount, reconcileCart } from "./cart-model";
import { cartStore } from "./cart-store";
import { CHECKOUT_COPY } from "./checkout-copy";
import { openCart, returnFocus, setCartNotice, setCartOpen, swapShownPrices } from "./cart-session";
import { useCartLines, useCartNotice, useCartOpen, useMounted } from "./use-cart";

// The panel and its form load the first time a cart is opened.
const CartPanel = lazy(() => import("./cart-panel").then((module) => ({ default: module.CartPanel })));

export interface CartRootProps {
  readonly language: Language;
  readonly store: PublicStore;
  readonly theme: Theme;
  readonly products: readonly PublicProduct[];
  // True when the Navbar already shows the cart. Otherwise a floating button appears once there are items.
  readonly navbarCart: boolean;
}

// Everything that belongs to the cart of one store on the public page: the floating button, the notices and the
// panel. Rendered nothing on the server, so the static page stays a catalogue.
export function CartRoot({ language, store, theme, products, navbarCart }: CartRootProps) {
  const mounted = useMounted();
  const open = useCartOpen(store.slug);
  const lines = useCartLines(store.slug);
  const notice = useCartNotice(store.slug);
  // Products the panel refreshed after an answer; they count only for the list they were fetched for.
  const [refresh, setRefresh] = useState<{ readonly base: readonly PublicProduct[]; readonly products: readonly PublicProduct[] } | null>(null);
  const copy = CHECKOUT_COPY[language];
  const slug = store.slug;

  const current = refresh !== null && refresh.base === products ? refresh.products : products;
  const onProductsRefreshed = (fresh: readonly PublicProduct[]) => setRefresh({ base: products, products: fresh });
  const reconciled = useMemo(() => reconcileCart(lines, current), [lines, current]);

  // A product that is gone or unpriced leaves the cart for good, and the visitor is told why.
  useEffect(() => {
    if (reconciled.removed.length === 0) return;
    cartStore().write(slug, reconciled.lines);
    setCartNotice(slug, copy.removedNotice(reconciled.removed.length));
  }, [reconciled, slug, copy]);

  // A price that changed since the page showed it is said out loud once.
  useEffect(() => {
    const next = new Map(current.map((product) => [product.id, product.price]));
    const previous = swapShownPrices(slug, next);
    if (previous === null) return;
    const changed = cartStore()
      .read(slug)
      .some((line) => previous.has(line.productId) && previous.get(line.productId) !== next.get(line.productId));
    if (changed) setCartNotice(slug, copy.pricesNotice);
  }, [current, slug, copy]);

  // Opening adds a history entry, so the back button closes the panel instead of leaving the store.
  useEffect(() => {
    if (!open) return;
    const onPop = () => setCartOpen(slug, false);
    window.addEventListener("popstate", onPop);
    if (!window.history.state?.movabrikCart) {
      window.history.pushState({ ...window.history.state, movabrikCart: true }, "");
    }
    return () => window.removeEventListener("popstate", onPop);
  }, [open, slug]);

  // Focus goes back to the control that opened the panel, once it closes.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!open && wasOpen.current) returnFocus(slug);
    wasOpen.current = open;
  }, [open, slug]);

  if (!mounted) return null;

  const count = cartCount(reconciled.lines);
  const close = () => {
    if (window.history.state?.movabrikCart) window.history.back();
    setCartOpen(slug, false);
  };
  const showFloating = !navbarCart && count > 0 && !open;
  const showNotice = notice !== null && !open;
  const themeStyle = { ...themeToStyle(theme), colorScheme: colourSchemeOf(theme) };
  const wrapperClass = `store-theme ${storeFontClassNames(theme)}`;

  // Portalled to the body: the store's container has its own containment, which would trap fixed positioning.
  return createPortal(
    <div className={wrapperClass} style={themeStyle as CSSProperties}>
      {open ? (
        <Suspense fallback={null}>
          <CartPanel
            slug={slug}
            language={language}
            store={store}
            products={current}
            lines={reconciled.lines}
            notice={notice}
            onClose={close}
            onProductsRefreshed={onProductsRefreshed}
          />
        </Suspense>
      ) : null}
      {showFloating ? (
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={copy.cartWithCount(count)}
          onClick={() => openCart(slug)}
          className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 inline-flex min-h-12 items-center gap-2 px-5 font-bold shadow-lg outline-offset-2 forced-colors:border focus-visible:outline-2 focus-visible:outline-(--store-focus)"
          style={{
            backgroundColor: "var(--store-primary)",
            color: "var(--store-on-primary)",
            borderRadius: "var(--store-radius-control)",
            fontSize: "var(--store-size-body)",
          }}
        >
          <CartIcon aria-hidden="true" className="size-5" />
          <span>{copy.cart}</span>
          <span aria-hidden="true" className="tabular-nums">
            {count}
          </span>
        </button>
      ) : null}
      {showNotice ? (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[max(5rem,calc(env(safe-area-inset-bottom)+4rem))] z-30 mx-auto flex max-w-md items-start justify-between gap-3 p-4 shadow-lg"
          style={{
            backgroundColor: "var(--store-surface)",
            color: "var(--store-text)",
            border: "1px solid var(--store-border)",
            borderRadius: "var(--store-radius-card)",
            fontSize: "var(--store-size-small)",
          }}
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setCartNotice(slug, null)}
            className="shrink-0 font-bold underline underline-offset-4 outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)"
          >
            {copy.dismiss}
          </button>
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
