import type { Metadata, Viewport } from "next";
import { isLayerVisible, SCREENS, type StoreSnapshot } from "@/contract";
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
  const { description, assetId } = presentationOf(snapshot);
  const image = assetId === undefined ? null : resolveAsset(assetId, snapshot.language);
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

interface Presentation {
  readonly description?: string;
  readonly assetId?: string;
}

// The text and the picture that present the store: those of its first banner, or of its first block made of layers.
function presentationOf({ sections }: StoreSnapshot): Presentation {
  for (const section of sections) {
    if (section.type === "HeroBanner") {
      return { description: section.props.subheadline || section.props.headline, assetId: section.props.assetId };
    }
    if (section.type === "Composition") {
      const visible = section.props.layers.filter((layer) => SCREENS.some((screen) => isLayerVisible(layer, screen)));
      const texts = visible.filter((layer) => layer.kind === "text");
      return {
        description: (texts.find((layer) => layer.style === "body") ?? texts[0])?.text,
        assetId: visible.find((layer) => layer.kind === "image")?.assetId,
      };
    }
  }
  return {};
}

// The bars of a phone's browser take the colour of the store, so the page does not end where they begin.
export function buildStoreViewport(lookup: StoreLookup): Viewport {
  if (lookup.status === "missing") return {};
  const { theme } = lookup.store.published.snapshot;
  return { themeColor: themeToStyle(theme)["--store-background"], colorScheme: colourSchemeOf(theme) };
}
