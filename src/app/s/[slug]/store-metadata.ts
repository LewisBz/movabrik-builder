import type { Metadata } from "next";
import { resolveAsset } from "@/features/assets";
import { siteUrl } from "@/config/site";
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
  const image = heroProps ? resolveAsset(heroProps.assetId) : null;
  const images = image
    ? [{ url: new URL(image.src, origin).toString(), width: image.width, height: image.height, alt: image.alt }]
    : undefined;

  return {
    title: published.store.name,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", title: published.store.name, description, url: path, images },
  };
}
