import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";
import type { Language } from "@/i18n/language";
import { localPath } from "@/i18n/paths";

// Merchants share the address of their store themselves, so stores are not listed here. The landing is listed in both
// languages, and each address names the other as its translation.
export default function sitemap(): MetadataRoute.Sitemap {
  const url = (language: Language) => new URL(localPath("/", language), siteUrl()).toString();
  const alternates = { languages: { en: url("en"), es: url("es"), "x-default": url("en") } };
  return [
    { url: url("en"), alternates },
    { url: url("es"), alternates },
  ];
}
