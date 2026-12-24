import {
  Cormorant_Garamond,
  Inter,
  Lato,
  Montserrat,
  Open_Sans,
  Oswald,
  Playfair_Display,
  Poppins,
  Roboto,
} from "next/font/google";
import type { Theme } from "@/contract";
import type { CatalogueFont } from "./font-stacks";

// Each font is loaded only for stores that use it: preload is off, so the browser fetches a face when text needs it.
// Only the regular and bold weights are requested, and only the latin and latin-ext subsets.
// next/font reads these options at build time, so every call spells out its literal values.
// The variable names must match FONT_STACKS in font-stacks.ts.
function classOf(font: { readonly variable?: string }): string {
  if (!font.variable) throw new Error("A store font loader must define a CSS variable");
  return font.variable;
}

const playfairDisplay = Playfair_Display({
  variable: "--font-store-playfair-display",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-store-cormorant-garamond",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const montserrat = Montserrat({
  variable: "--font-store-montserrat",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const oswald = Oswald({
  variable: "--font-store-oswald",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const poppins = Poppins({
  variable: "--font-store-poppins",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const inter = Inter({
  variable: "--font-store-inter",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const lato = Lato({
  variable: "--font-store-lato",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const openSans = Open_Sans({
  variable: "--font-store-open-sans",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});
const roboto = Roboto({
  variable: "--font-store-roboto",
  display: "swap",
  preload: false,
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
});

// Class names that define each font's CSS variable. Only the scope that uses a font carries its class.
export const FONT_CLASS_NAMES: Readonly<Record<CatalogueFont, string>> = {
  "Playfair Display": classOf(playfairDisplay),
  "Cormorant Garamond": classOf(cormorantGaramond),
  Montserrat: classOf(montserrat),
  Oswald: classOf(oswald),
  Poppins: classOf(poppins),
  Inter: classOf(inter),
  Lato: classOf(lato),
  "Open Sans": classOf(openSans),
  Roboto: classOf(roboto),
};

export function storeFontClassNames(theme: Pick<Theme, "headingFont" | "bodyFont">): string {
  return Array.from(new Set([FONT_CLASS_NAMES[theme.headingFont], FONT_CLASS_NAMES[theme.bodyFont]])).join(" ");
}
