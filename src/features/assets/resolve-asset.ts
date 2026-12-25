import { ASSET_MANIFEST, isPhotoId, type Language } from "@/contract";
import { ALT_IN_SPANISH } from "./alt-text";
import { FOCAL_POINTS, type FocalPoint } from "./focal-points";

// The one place that knows where the image bank lives. Moving the bank (for example to S3) changes only this value.
export const ASSET_BASE_URL = "/assets";
// The photos of the merchants come from the server, which keeps them in a private bucket.
export const PHOTO_BASE_URL = "/media";

const PHOTO_ALT: Readonly<Record<Language, string>> = { en: "Photo of the store", es: "Foto de la tienda" };

export interface ResolvedAsset {
  readonly src: string;
  readonly alt: string;
  // Whether the hosting can make smaller copies of it. The optimizer of Amplify reads files of the deployment, and
  // answers 403 for a picture that the app itself serves. The browser already reduced a photo before sending it.
  readonly resizable: boolean;
  // Null for a photo of a store: its size is not part of its id.
  readonly width: number | null;
  readonly height: number | null;
  readonly focalPoint: FocalPoint;
}

export function resolveAsset(assetId: string, language: Language = "en"): ResolvedAsset | null {
  if (isPhotoId(assetId)) {
    return { src: `${PHOTO_BASE_URL}/${assetId}`, alt: PHOTO_ALT[language], resizable: false, width: null, height: null, focalPoint: { x: 50, y: 50 } };
  }
  const entry = ASSET_MANIFEST.find((asset) => asset.assetId === assetId);
  if (!entry) return null;
  return {
    src: `${ASSET_BASE_URL}/${entry.assetId}.webp`,
    alt: language === "es" ? ALT_IN_SPANISH[entry.assetId] : entry.alt,
    resizable: true,
    width: entry.width,
    height: entry.height,
    focalPoint: FOCAL_POINTS[entry.assetId],
  };
}
