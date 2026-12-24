"use client";

import { useSyncExternalStore } from "react";
import { ErrorState } from "@/components/ui";
import { defineCopy } from "@/i18n/copy";
import type { Language } from "@/i18n/language";
import { PageLanguage } from "@/i18n/language-context";

const COPY = defineCopy({
  en: { title: "This store could not be loaded", text: "Something went wrong while loading the store. Try again." },
  es: { title: "No se pudo cargar esta tienda", text: "Algo salió mal al cargar la tienda. Inténtalo de nuevo." },
});

const NEVER = () => () => undefined;
const ofBrowser = (): Language => (navigator.language.toLowerCase().startsWith("es") ? "es" : "en");

// The store did not load, so its language is unknown: the visitor's browser says which one to use.
export function StoreTrouble({ onRetry }: { readonly onRetry: () => void }) {
  const language = useSyncExternalStore(NEVER, ofBrowser, () => "en" as const);
  return (
    <PageLanguage language={language}>
      <ErrorState headingLevel={1} title={COPY[language].title} text={COPY[language].text} onRetry={onRetry} />
    </PageLanguage>
  );
}
