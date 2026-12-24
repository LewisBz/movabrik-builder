import type { Language } from "@/contract/catalogs";

// The language of the app itself. A store has its own language, chosen with its content.
export type { Language };

export const LANGUAGES = ["en", "es"] as const satisfies readonly Language[];
export const DEFAULT_LANGUAGE: Language = "en";

// Each name in its own language, so it is found by who needs it.
export const LANGUAGE_NAMES: Readonly<Record<Language, string>> = { en: "English", es: "Español" };

// Dates and amounts follow the market the app is made for.
export const LOCALES: Readonly<Record<Language, string>> = { en: "en-US", es: "es-CO" };

export function parseLanguage(value: unknown): Language | null {
  return LANGUAGES.find((language) => language === value) ?? null;
}
