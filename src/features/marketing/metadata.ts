import type { Metadata } from "next";
import { BRAND_NAME } from "@/config/brand";
import type { Language } from "@/i18n/language";
import { localPath } from "@/i18n/paths";
import { CHROME_COPY } from "./copy";

const OPEN_GRAPH_LOCALE: Readonly<Record<Language, string>> = { en: "en_US", es: "es_CO" };

// The landing in one language. Both addresses name each other, and English, the default, is also x-default.
export function landingMetadata(language: Language): Metadata {
  const { title, description } = CHROME_COPY[language].meta;
  const path = localPath("/", language);
  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: path,
      languages: { en: localPath("/", "en"), es: localPath("/", "es"), "x-default": localPath("/", "en") },
    },
    openGraph: {
      title,
      description,
      type: "website",
      url: path,
      siteName: BRAND_NAME,
      locale: OPEN_GRAPH_LOCALE[language],
    },
  };
}
