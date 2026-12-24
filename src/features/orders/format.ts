import { LOCALES, type Language } from "@/i18n/language";

// How an order's time reads on screen: the merchant's own time zone, with no seconds.
export function formatOrderTime(iso: string, language: Language = "en"): string {
  return new Date(iso).toLocaleString(LOCALES[language], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function formatUpdatedAt(epochMs: number, language: Language = "en"): string {
  return new Date(epochMs).toLocaleTimeString(LOCALES[language], { hour: "numeric", minute: "2-digit" });
}
