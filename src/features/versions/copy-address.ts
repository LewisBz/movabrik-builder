import type { Language } from "@/i18n/language";
import { PUBLISH_COPY } from "./publish-copy";

// Copies the address. Returns false when the browser blocks the clipboard, so the caller can select the text instead.
export async function copyAddress(address: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard) return false;
    await navigator.clipboard.writeText(address);
    return true;
  } catch {
    return false;
  }
}

// The public address of a store on this site. Empty on the server, where no window exists.
export function publicAddress(slug: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/s/${slug}`;
}

// Opens the WhatsApp share sheet with the address. No number: the visitor picks whom to send it to.
export function whatsappShareUrl(storeName: string, address: string, language: Language = "en"): string {
  return `https://wa.me/?text=${encodeURIComponent(PUBLISH_COPY[language].share(storeName, address))}`;
}
