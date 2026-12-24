import { GRID_COLUMNS, type GroundColor, type LayerOf, type Screen, type Theme } from "@/contract";
import { BODY_GLYPHS, BOLD_BODY_GLYPHS, HEADING_GLYPHS, type GlyphWidths } from "./glyph-widths";
import type { Ground } from "./layout";
import { longestWord } from "./text-fit";

export type TextLayer = LayerOf<"text" | "button" | "badge">;

// --- Sizes ---------------------------------------------------------------------------------------------------------

// Pixels of each step of the scale, on a wide block and on a phone. Between them the size follows the block.
const WIDE_SIZES = [13, 15, 18, 21, 26, 32, 40, 52, 64, 80, 96] as const;
const PHONE_SIZES = [13, 14, 16, 18, 21, 25, 30, 36, 42, 48, 56] as const;
const SMALLEST_SIZE = 13;
// Width of the block where the largest size is reached.
export const FULL_WIDTH = 1152;
const SCALE_FACTORS: Record<Theme["scale"], number> = { sm: 0.9, md: 1, lg: 1.15 };

// The least room for the layers, gutters left out. sections/styles.ts sets those limits.
const CONTENT_WIDTH = "min(90cqi, 72rem)";

// Space at each side of the words, in multiples of the font size.
export const SIDE_PADDING = { button: 1.5, badge: 0.8, plate: 0.4 } as const;

interface TextSpot {
  // Columns.
  readonly width: number;
  readonly screen: Screen;
  readonly plate: boolean;
}

// The step that the owner chose, but never so large that the longest word does not fit in the columns of the layer, and
// never too small to read.
export function fontSize(layer: TextLayer, { width, screen, plate }: TextSpot, theme: Theme): string {
  const { onPhone, onWide } = chosenSizes(layer, screen, theme);
  const chosen = screen === "phone" ? `${onPhone}px` : `clamp(${onPhone}px, ${round((onWide / FULL_WIDTH) * 100)}cqi, ${onWide}px)`;
  const { needed, spare } = roomForWords(layer, plate, theme);
  const share = Math.floor((width / GRID_COLUMNS) * 10_000) / 10_000;
  return `max(${SMALLEST_SIZE}px, min(${chosen}, (${CONTENT_WIDTH} * ${share} - ${spare}px) / ${needed}))`;
}

// The same size in pixels, on a block of FULL_WIDTH, for a layer that is this many pixels wide.
export function fullFontSize(layer: TextLayer, width: number, theme: Theme): number {
  const { needed, spare } = roomForWords(layer, false, theme);
  return Math.max(SMALLEST_SIZE, Math.min(chosenSizes(layer, "wide", theme).onWide, (width - spare) / needed));
}

function chosenSizes(layer: TextLayer, screen: Screen, { scale }: Theme) {
  const step = screen === "phone" ? (layer.phone?.size ?? layer.size) : layer.size;
  const factor = SCALE_FACTORS[scale];
  return { onPhone: round((PHONE_SIZES[step] ?? SMALLEST_SIZE) * factor), onWide: round((WIDE_SIZES[step] ?? SMALLEST_SIZE) * factor) };
}

// What the longest word needs: a multiple of the font size, and pixels.
function roomForWords(layer: TextLayer, plate: boolean, theme: Theme) {
  const padding = layer.kind === "text" ? (plate ? SIDE_PADDING.plate : 0) : SIDE_PADDING[layer.kind];
  const word = longestWord(layer.text, glyphsOf(layer, theme));
  return { needed: Math.ceil((word.width + 2 * padding) * 1000) / 1000, spare: word.letters };
}

export function glyphsOf(layer: TextLayer, { headingFont, bodyFont }: Theme): GlyphWidths {
  if (layer.kind !== "text") return BOLD_BODY_GLYPHS[bodyFont];
  return layer.style === "heading" ? HEADING_GLYPHS[headingFont] : BODY_GLYPHS[bodyFont];
}

function round(value: number): number {
  return Number(value.toFixed(2));
}

// --- Colours -------------------------------------------------------------------------------------------------------

export interface Paint {
  readonly ink: string;
  readonly fill: string | null;
}

const BACKGROUND = "var(--store-background)";
const SURFACE = "var(--store-surface)";
const PRIMARY = "var(--store-primary)";
const ON_PRIMARY = "var(--store-on-primary)";
const TEXT = "var(--store-text)";
const TEXT_ROLES = { text: TEXT, muted: "var(--store-text-muted)", accent: "var(--store-primary-text)" } as const;

// The theme makes these pairs readable: every text role on the background and the surface, and the text of the main
// colour on the main colour. So the owner chooses a role and never a pair that cannot be read. On anything else the text
// gets a plate, in the colour of the block when it can.
export function paint(layer: TextLayer, ground: Ground, block: GroundColor): Paint {
  if (layer.kind !== "text") {
    if (layer.color === "surface") return { ink: TEXT, fill: SURFACE };
    return ground === "primary" ? { ink: PRIMARY, fill: ON_PRIMARY } : { ink: ON_PRIMARY, fill: PRIMARY };
  }
  if (ground === "primary") return { ink: ON_PRIMARY, fill: null };
  return { ink: TEXT_ROLES[layer.color], fill: ground !== "mixed" ? null : block === "surface" ? SURFACE : BACKGROUND };
}
