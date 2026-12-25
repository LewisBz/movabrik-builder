import { isPhotoId, type Language } from "@/contract";
import { AssetFallback } from "./asset-fallback";
import { AssetPicture } from "./asset-picture";
import { resolveAsset } from "./resolve-asset";

export interface AssetImageProps {
  readonly assetId: string;
  // Required so the browser picks a size that fits the frame (next/image contract).
  readonly sizes: string;
  readonly priority?: boolean;
  // Decorative images get an empty alt and are hidden from assistive technology.
  readonly decorative?: boolean;
  // CSS aspect ratio of the frame, for example "16 / 9". Defaults to 4 / 3.
  readonly aspectRatio?: string;
  readonly className?: string;
  // The language of the text around the image.
  readonly language?: Language;
}

const UNKNOWN_LABEL: Readonly<Record<Language, string>> = { en: "Image unavailable", es: "Imagen no disponible" };

export function AssetImage({ assetId, sizes, priority = false, decorative = false, aspectRatio, className, language = "en" }: AssetImageProps) {
  const asset = resolveAsset(assetId, language);
  if (!asset) {
    return <AssetFallback label={decorative ? null : UNKNOWN_LABEL[language]} aspectRatio={aspectRatio} className={className} />;
  }
  return (
    <AssetPicture
      // A new file starts clean: a failure of the previous one must not stick to it.
      key={asset.src}
      src={asset.src}
      alt={decorative ? "" : asset.alt}
      objectPosition={`${asset.focalPoint.x}% ${asset.focalPoint.y}%`}
      sizes={sizes}
      priority={priority}
      // The optimizer of Amplify answers 403 for a picture that comes from a route of the app. The browser of the
      // merchant already reduced the photo.
      unoptimized={isPhotoId(assetId)}
      aspectRatio={aspectRatio}
      className={className}
    />
  );
}
