import { BODY_FONTS, HEADING_FONTS } from "@/contract";

export type CatalogueFont = (typeof HEADING_FONTS)[number] | (typeof BODY_FONTS)[number];

export interface FontStack {
  // CSS custom property that next/font defines on the element carrying the font's class name.
  readonly variable: `--${string}`;
  readonly fallback: "serif" | "sans-serif";
}

// Typed map: TypeScript fails if a catalogue font has no entry.
export const FONT_STACKS = {
  "Playfair Display": { variable: "--font-store-playfair-display", fallback: "serif" },
  "Cormorant Garamond": { variable: "--font-store-cormorant-garamond", fallback: "serif" },
  Montserrat: { variable: "--font-store-montserrat", fallback: "sans-serif" },
  Oswald: { variable: "--font-store-oswald", fallback: "sans-serif" },
  Poppins: { variable: "--font-store-poppins", fallback: "sans-serif" },
  Inter: { variable: "--font-store-inter", fallback: "sans-serif" },
  Lato: { variable: "--font-store-lato", fallback: "sans-serif" },
  "Open Sans": { variable: "--font-store-open-sans", fallback: "sans-serif" },
  Roboto: { variable: "--font-store-roboto", fallback: "sans-serif" },
} as const satisfies Record<CatalogueFont, FontStack>;

export function fontStack(font: CatalogueFont): string {
  const { variable, fallback } = FONT_STACKS[font];
  return `var(${variable}), ${fallback}`;
}
