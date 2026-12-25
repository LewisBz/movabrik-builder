import { controlInUse } from "@/components/ui/control-in-use";
import { emptyCustomerDraft, type CustomerDraft } from "./customer-form";

// Memory of this page only: whether a cart panel is open and what was typed in its form. Nothing here is stored
// in the browser, so a reload clears the typed details and a closed panel keeps them.
type Listener = () => void;

const openBySlug = new Map<string, boolean>();
const draftBySlug = new Map<string, CustomerDraft>();
const listeners = new Set<Listener>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeCartSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isCartOpen(slug: string): boolean {
  return openBySlug.get(slug) ?? false;
}

export function setCartOpen(slug: string, open: boolean): void {
  if (isCartOpen(slug) === open) return;
  openBySlug.set(slug, open);
  notify();
}

export function getDraft(slug: string): CustomerDraft {
  return draftBySlug.get(slug) ?? emptyCustomerDraft();
}

export function setDraft(slug: string, draft: CustomerDraft): void {
  draftBySlug.set(slug, draft);
}

export function clearDraft(slug: string): void {
  draftBySlug.delete(slug);
}

// The id of the order being sent. Sending the same order again keeps it, so the store records the order once.
// A change in the cart or in the details makes it another order.
const requestBySlug = new Map<string, { readonly content: string; readonly id: string }>();

export function requestIdFor(slug: string, order: unknown): string {
  const content = JSON.stringify(order);
  const current = requestBySlug.get(slug);
  if (current?.content === content) return current.id;
  const id = crypto.randomUUID();
  requestBySlug.set(slug, { content, id });
  return id;
}

export function forgetRequest(slug: string): void {
  requestBySlug.delete(slug);
}

// The prices this page last showed, per store. Kept across remounts, so a change made in another tab is noticed.
const pricesBySlug = new Map<string, ReadonlyMap<string, number>>();

export function swapShownPrices(slug: string, next: ReadonlyMap<string, number>): ReadonlyMap<string, number> | null {
  const previous = pricesBySlug.get(slug) ?? null;
  pricesBySlug.set(slug, next);
  return previous;
}

// The notice shown on the page for this store, such as a product that was removed. One at a time.
const noticeBySlug = new Map<string, string>();

export function getCartNotice(slug: string): string | null {
  return noticeBySlug.get(slug) ?? null;
}

export function setCartNotice(slug: string, notice: string | null): void {
  if (getCartNotice(slug) === notice) return;
  if (notice === null) noticeBySlug.delete(slug);
  else noticeBySlug.set(slug, notice);
  notify();
}

// The control that opened the cart, so the focus can go back to it when the panel closes.
const openerBySlug = new Map<string, HTMLElement>();

export function openCart(slug: string): void {
  const opener = typeof document === "undefined" ? null : controlInUse();
  if (opener !== null) openerBySlug.set(slug, opener);
  setCartOpen(slug, true);
}

export function returnFocus(slug: string): void {
  const opener = openerBySlug.get(slug);
  openerBySlug.delete(slug);
  if (opener?.isConnected) opener.focus();
}
