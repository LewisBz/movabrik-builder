"use client";

import Image from "next/image";
import { useState } from "react";
import { AssetFallback } from "./asset-fallback";

// The only client code in the asset module: it asks once more for a file that fails to load, because the first
// request for a size can fail while the server prepares it, and then swaps to the fallback.
export interface AssetPictureProps {
  readonly src: string;
  readonly alt: string;
  readonly sizes: string;
  readonly priority: boolean;
  // Serves the file as it is, without the image optimizer.
  readonly unoptimized: boolean;
  readonly objectPosition: string;
  readonly aspectRatio: string | undefined;
  readonly className: string | undefined;
}

export function AssetPicture({ src, alt, sizes, priority, unoptimized, objectPosition, aspectRatio, className }: AssetPictureProps) {
  const [failures, setFailures] = useState(0);
  if (failures > 1) return <AssetFallback label={alt === "" ? null : alt} aspectRatio={aspectRatio} className={className} />;

  return (
    <div className={`relative w-full overflow-hidden ${className ?? ""}`} style={{ aspectRatio: aspectRatio ?? "4 / 3" }}>
      <Image
        key={failures}
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={priority}
        unoptimized={unoptimized}
        className="object-cover"
        style={{ objectPosition }}
        onError={() => setFailures((count) => count + 1)}
      />
    </div>
  );
}
