"use client";

import { useState } from "react";
import { addToCart, changeQuantity, quantityOf } from "./cart-model";
import { cartStore } from "./cart-store";
import { CHECKOUT_COPY } from "./checkout-copy";
import { useCartLines, useMounted } from "./use-cart";
import { type Language } from "@/contract";

export interface AddToCartButtonProps {
  readonly slug: string;
  readonly language: Language;
  readonly productId: string;
  readonly title: string;
}

const CONTROL = {
  borderRadius: "var(--store-radius-control)",
  minHeight: "2.75rem",
  fontSize: "var(--store-size-body)",
  fontWeight: 700,
} as const;

// The card's own button. With no quantity it says "Add to cart"; once the product is in the cart it becomes the
// quantity with plus and minus, so the card always shows what the visitor has.
export function AddToCartButton({ slug, language, productId, title }: AddToCartButtonProps) {
  const mounted = useMounted();
  const lines = useCartLines(slug);
  const [announcement, setAnnouncement] = useState("");
  const copy = CHECKOUT_COPY[language];
  if (!mounted) return null;

  const quantity = quantityOf(lines, productId);

  const add = () => {
    const result = addToCart(cartStore().read(slug), productId);
    if (result.status === "full") return setAnnouncement(copy.cartFull);
    if (result.status === "limit") return setAnnouncement(copy.limitReached);
    cartStore().write(slug, result.lines);
    setAnnouncement(copy.addedToCart(title));
  };

  const change = (delta: number) => {
    const next = changeQuantity(cartStore().read(slug), productId, delta);
    cartStore().write(slug, next);
    setAnnouncement(copy.quantityNow(title, quantityOf(next, productId)));
  };

  return (
    <div className="flex flex-col items-start gap-2">
      {quantity === 0 ? (
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center justify-center px-5 py-2.5 outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)"
          style={{ ...CONTROL, backgroundColor: "var(--store-primary)", color: "var(--store-on-primary)" }}
        >
          {copy.addToCart}
        </button>
      ) : (
        <div
          role="group"
          aria-label={title}
          className="inline-flex items-center"
          style={{ ...CONTROL, border: "1px solid var(--store-border)", color: "var(--store-text)" }}
        >
          <button
            type="button"
            aria-label={copy.decrease(title)}
            onClick={() => change(-1)}
            className="flex size-11 items-center justify-center outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus)"
          >
            <span aria-hidden="true">−</span>
          </button>
          <span className="min-w-8 text-center tabular-nums" aria-hidden="true">
            {quantity}
          </span>
          <button
            type="button"
            aria-label={copy.increase(title)}
            disabled={quantity >= 99}
            onClick={() => change(1)}
            className="flex size-11 items-center justify-center outline-offset-2 focus-visible:outline-2 focus-visible:outline-(--store-focus) disabled:opacity-40"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
      )}
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
