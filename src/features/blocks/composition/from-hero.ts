import type { CompositionProps, LayerOf, Place, Theme } from "@/contract";
import type { PropsOf } from "../block-context";
import { LONG_HEADLINE } from "../sections/hero-banner";
import { rowsOf } from "./text-rows";

const COLUMNS = { left: { col: 1, w: 5 }, center: { col: 3, w: 8 } } as const;
const MARGIN = 1;
const LEAST_ROWS = 14;
const WIDE_PHOTO_ROWS = 18;

// The same banner made of layers, so the owner can move every piece of it. On phones the picture goes last, as in the
// banner.
export function compositionFromHero(hero: PropsOf<"HeroBanner">, theme: Theme): CompositionProps {
  const columns = COLUMNS[hero.alignment];
  const align = hero.alignment === "center" ? "center" : "start";
  const at = { ...columns, row: 1, h: 1 };
  const title: LayerOf<"text"> = {
    id: "title",
    kind: "text",
    style: "heading",
    text: hero.headline,
    size: hero.headline.length > LONG_HEADLINE ? 6 : 7,
    color: "text",
    align,
    at,
    phone: { order: 1 },
  };
  const lead: LayerOf<"text"> = { ...title, id: "lead", style: "body", text: hero.subheadline, size: 3, phone: { order: 2 } };
  const button: LayerOf<"button"> = { id: "button", kind: "button", text: hero.ctaText, size: 2, color: "primary", align, at, phone: { order: 3 } };

  // One below the other, with a row between them.
  const words = [title, lead, button];
  const heights = words.map((layer) => rowsOf(layer, theme));
  const total = heights.reduce((sum, height) => sum + height + MARGIN, -MARGIN);
  const beside = hero.alignment === "left";
  const besideRows = Math.max(LEAST_ROWS, total + 2 * MARGIN);
  let row = 1 + MARGIN + (beside ? Math.floor((besideRows - 2 * MARGIN - total) / 2) : 0);
  const placed = words.map((layer, index) => {
    const h = heights[index] ?? 1;
    const place: Place = { ...columns, row, h };
    row += h + MARGIN;
    return { ...layer, at: place };
  });
  const photo: Place = beside ? { col: 7, row: 2, w: 6, h: besideRows - 2 * MARGIN } : { col: 1, row, w: 12, h: WIDE_PHOTO_ROWS };

  return {
    rows: beside ? besideRows : row + WIDE_PHOTO_ROWS,
    background: "background",
    layers: [{ id: "image", kind: "image", assetId: hero.assetId, at: photo, phone: { order: 4 } }, ...placed],
  };
}
