"use client";

import { useCallback, useSyncExternalStore } from "react";
import { type CartLine } from "./cart-model";
import { cartStore } from "./cart-store";
import { getCartNotice, isCartOpen, subscribeCartSession } from "./cart-session";

const NO_LINES: readonly CartLine[] = [];
const NEVER = () => () => {};

// False while rendering on the server and during hydration, so no cart control is in the server markup.
// A page without JavaScript therefore shows no button that does nothing.
export function useMounted(): boolean {
  return useSyncExternalStore(
    NEVER,
    () => true,
    () => false,
  );
}

export function useCartLines(slug: string): readonly CartLine[] {
  const subscribe = useCallback((listener: () => void) => cartStore().subscribe(slug, listener), [slug]);
  const read = useCallback(() => cartStore().read(slug), [slug]);
  return useSyncExternalStore(subscribe, read, () => NO_LINES);
}

export function useCartOpen(slug: string): boolean {
  const read = useCallback(() => isCartOpen(slug), [slug]);
  return useSyncExternalStore(subscribeCartSession, read, () => false);
}

export function useCartNotice(slug: string): string | null {
  const read = useCallback(() => getCartNotice(slug), [slug]);
  return useSyncExternalStore(subscribeCartSession, read, () => null);
}
