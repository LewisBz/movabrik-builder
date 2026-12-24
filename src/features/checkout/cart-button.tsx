"use client";

import { useMemo } from "react";
import { CartIcon } from "@/components/ui/icons";
import { type Language } from "@/contract";
import { cartCount } from "./cart-model";
import { CHECKOUT_COPY } from "./checkout-copy";
import { openCart } from "./cart-session";
import { useEarlyPress } from "@/features/early-press/use-early-press";
import { useCartLines } from "./use-cart";

export interface CartButtonProps {
  readonly slug: string;
  readonly language: Language;
  // Ids of the products on sale. Lines of other products are not counted.
  readonly productIds: readonly string[];
}

// The cart control in the Navbar. It shows the item count and opens the cart panel. It is in the server's markup, so
// nothing moves when the scripts arrive; the count, which only this browser knows, comes then.
export function CartButton({ slug, language, productIds }: CartButtonProps) {
  const lines = useCartLines(slug);
  const known = useMemo(() => new Set(productIds), [productIds]);
  const early = useEarlyPress(() => openCart(slug));

  const count = cartCount(lines.filter((line) => known.has(line.productId)));
  const copy = CHECKOUT_COPY[language];

  return (
    <button
      type="button"
      {...early}
      aria-haspopup="dialog"
      aria-label={count > 0 ? copy.cartWithCount(count) : copy.cart}
      onClick={() => openCart(slug)}
      className="relative inline-flex min-h-11 items-center gap-2 px-2 outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)"
      style={{ color: "var(--store-text)", fontSize: "var(--store-size-body)" }}
    >
      <CartIcon aria-hidden="true" className="size-5" />
      <span aria-hidden="true">{copy.cart}</span>
      {count > 0 ? (
        <span
          aria-hidden="true"
          className="inline-flex min-w-6 items-center justify-center rounded-full forced-colors:border px-1.5 text-sm font-bold tabular-nums"
          style={{ backgroundColor: "var(--store-primary)", color: "var(--store-on-primary)" }}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}
