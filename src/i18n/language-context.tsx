"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { Copy } from "./copy";
import { DEFAULT_LANGUAGE, type Language } from "./language";
import { readLanguage, subscribeToLanguage } from "./preference";

const LanguageContext = createContext<Language>(DEFAULT_LANGUAGE);

// For a page whose address names its language.
export function PageLanguage({ language, children }: Readonly<{ language: Language; children: ReactNode }>) {
  useDocumentLanguage(language);
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

// For the dashboard, which has one address: the language is the one chosen in this browser. The server cannot know
// it, so the first paint is in the default language. Only the loading outline is shown then, and it has no words.
export function PreferredLanguage({ children }: Readonly<{ children: ReactNode }>) {
  const language = useSyncExternalStore(subscribeToLanguage, readLanguage, () => DEFAULT_LANGUAGE);
  useDocumentLanguage(language);
  return <LanguageContext value={language}>{children}</LanguageContext>;
}

function useDocumentLanguage(language: Language): void {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
}

export function useLanguage(): Language {
  return useContext(LanguageContext);
}

export function useCopy<Shape>(copy: Copy<Shape>): Shape {
  return copy[useLanguage()];
}
