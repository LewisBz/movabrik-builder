"use client";

import Image from "next/image";
import { useState } from "react";
import { AssetFallback } from "./asset-fallback";

// The only client code in the asset module: it swaps to the fallback when the file fails to load.
export interface AssetPictureProps {
  readonly src: string;
  readonly alt: string;
  readonly sizes: string;
  readonly priority: boolean;
  readonly objectPosition: string;
  readonly aspectRatio: string | undefined;
  readonly className: string | undefined;
}

export function AssetPicture({ src, alt, sizes, priority, objectPosition, aspectRatio, className }: AssetPictureProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <AssetFallback label={alt === "" ? null : alt} aspectRatio={aspectRatio} className={className} />;

  return (
    <div className={`relative w-full overflow-hidden ${className ?? ""}`} style={{ aspectRatio: aspectRatio ?? "4 / 3" }}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={priority}
        className="object-cover"
        style={{ objectPosition }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
