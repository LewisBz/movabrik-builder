import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";

// Merchants share the address of their store themselves, so stores are not listed here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl() }];
}
