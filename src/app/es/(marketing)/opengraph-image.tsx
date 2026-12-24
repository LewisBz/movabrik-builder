import { ImageResponse } from "next/og";
import { BRAND_NAME } from "@/config/brand";
import { CHROME_COPY } from "@/features/marketing/copy";
import { SECTIONS_COPY } from "@/features/marketing/sections-copy";
import { ShareCard } from "@/features/marketing/share-card";

const headline = SECTIONS_COPY.es.hero.title;

export const alt = `${BRAND_NAME}: ${headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The picture shown when somebody shares the Spanish landing page. It is drawn once, when the app is built.
export default function OpenGraphImage() {
  return new ImageResponse(<ShareCard headline={headline} tagline={CHROME_COPY.es.meta.tagline} />, size);
}
