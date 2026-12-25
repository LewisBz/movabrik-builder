import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/site";

// Public stores and the landing page may be indexed. The merchant's screens hold nothing for a search engine.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/builder", "/products", "/orders", "/create-store", "/reset-password", "/es/reset-password", "/dev/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
