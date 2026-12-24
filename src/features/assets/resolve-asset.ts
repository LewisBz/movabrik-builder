import { ASSET_MANIFEST, type Language } from "@/contract";
import { ALT_IN_SPANISH } from "./alt-text";
import { FOCAL_POINTS, type FocalPoint } from "./focal-points";

// The one place that knows where the image bank lives. Moving the bank (for example to S3) changes only this value.
export const ASSET_BASE_URL = "/assets";

export interface ResolvedAsset {
  readonly src: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
  readonly focalPoint: FocalPoint;
}

export function resolveAsset(assetId: string, language: Language = "en"): ResolvedAsset | null {
  const entry = ASSET_MANIFEST.find((asset) => asset.assetId === assetId);
  if (!entry) return null;
  return {
    src: `${ASSET_BASE_URL}/${entry.assetId}.webp`,
    alt: language === "es" ? ALT_IN_SPANISH[entry.assetId] : entry.alt,
    width: entry.width,
    height: entry.height,
    focalPoint: FOCAL_POINTS[entry.assetId],
  };
}
