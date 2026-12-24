import type { CSSProperties } from "react";

interface AssetFallbackProps {
  readonly label: string | null;
  readonly aspectRatio: string | undefined;
  readonly className: string | undefined;
}

// Quiet neutral frame shown when an id is unknown or the file fails. Decorative frames stay hidden from screen readers.
export function AssetFallback({ label, aspectRatio, className }: AssetFallbackProps) {
  const style: CSSProperties = {
    aspectRatio: aspectRatio ?? "4 / 3",
    backgroundColor: "var(--store-surface, #ECECEC)",
  };
  return label === null ? (
    <div data-asset-fallback aria-hidden="true" className={`w-full ${className ?? ""}`} style={style} />
  ) : (
    <div data-asset-fallback role="img" aria-label={label} className={`w-full ${className ?? ""}`} style={style} />
  );
}
