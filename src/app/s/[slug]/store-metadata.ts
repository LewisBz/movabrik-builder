import type { Metadata, Viewport } from "next";
import { resolveAsset } from "@/features/assets";
import { siteUrl } from "@/config/site";
import { colourSchemeOf, themeToStyle } from "@/features/theme/theme-style";
import type { StoreLookup } from "./store-data";

// A missing store is not indexed and carries no store data, so both states look the same to a crawler.
export function buildStoreMetadata(slug: string, lookup: StoreLookup, origin: string = siteUrl()): Metadata {
  const path = `/s/${slug}`;
  if (lookup.status === "missing") {
    return { title: "Store not available", robots: { index: false, follow: false } };
  }

  const published = lookup.store.published;
  const snapshot = published.snapshot;
  const hero = snapshot.sections.find((section) => section.type === "HeroBanner");
  const heroProps = hero?.type === "HeroBanner" ? hero.props : undefined;
  const description = heroProps ? heroProps.subheadline || heroProps.headline : undefined;
  const image = heroProps ? resolveAsset(heroProps.assetId, snapshot.language) : null;
  const images = image
    ? [{ url: new URL(image.src, origin).toString(), ...(image.width && image.height ? { width: image.width, height: image.height } : {}), alt: image.alt }]
    : undefined;

  return {
    title: published.store.name,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", title: published.store.name, description, url: path, images },
  };
}

// The bars of a phone's browser take the colour of the store, so the page does not end where they begin.
export function buildStoreViewport(lookup: StoreLookup): Viewport {
  if (lookup.status === "missing") return {};
  const { theme } = lookup.store.published.snapshot;
  return { themeColor: themeToStyle(theme)["--store-background"], colorScheme: colourSchemeOf(theme) };
}
