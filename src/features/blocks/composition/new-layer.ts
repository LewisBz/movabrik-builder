import {
  ASSET_MANIFEST,
  GRID_COLUMNS,
  nextLayerId,
  type CompositionProps,
  type Language,
  type Layer,
  type Place,
  type Theme,
} from "@/contract";
import { defineCopy } from "@/i18n/copy";
import { isText, rowsOf } from "./text-rows";

export const NEW_LAYERS = ["title", "text", "button", "badge", "image", "shape"] as const;
export type NewLayer = (typeof NEW_LAYERS)[number];

const COPY = defineCopy({
  en: { title: "Your title", text: "Write here", button: "See products", badge: "New" },
  es: { title: "Tu título", text: "Escribe aquí", button: "Ver productos", badge: "Nuevo" },
});

// A layer to start from, in the language and the look of the store. It goes where it covers nothing, or in the middle.
export function newLayer(what: NewLayer, props: CompositionProps, language: Language, theme: Theme): Layer {
  const layer = blank(what, props, language);
  const at = { ...layer.at, h: isText(layer) ? rowsOf(layer, theme) : layer.at.h };
  return { ...layer, at: freePlace(at, props) };
}

function blank(what: NewLayer, props: CompositionProps, language: Language): Layer {
  const copy = COPY[language];
  const sized = (w: number, h = 1): Place => ({ col: 1, row: 1, w, h });
  switch (what) {
    case "title":
      return { id: nextLayerId(props.layers, "text"), kind: "text", style: "heading", text: copy.title, size: 6, color: "text", align: "start", at: sized(5) };
    case "text":
      return { id: nextLayerId(props.layers, "text"), kind: "text", style: "body", text: copy.text, size: 3, color: "text", align: "start", at: sized(5) };
    case "button":
      return { id: nextLayerId(props.layers, "button"), kind: "button", text: copy.button, size: 2, color: "primary", align: "start", at: sized(4) };
    case "badge":
      return { id: nextLayerId(props.layers, "badge"), kind: "badge", text: copy.badge, size: 1, color: "primary", align: "start", at: sized(3) };
    case "image":
      return { id: nextLayerId(props.layers, "image"), kind: "image", assetId: otherPicture(props), at: sized(4, 8) };
    case "shape":
      return { id: nextLayerId(props.layers, "shape"), kind: "shape", form: "box", color: "primary", at: sized(5, 6) };
  }
}

// A picture of the same kind of business that the block does not show yet.
function otherPicture({ layers }: CompositionProps) {
  const shown = layers.flatMap((layer) => (layer.kind === "image" ? [layer.assetId] : []));
  const niche = ASSET_MANIFEST.find(({ assetId }) => assetId === shown[0])?.niches[0] ?? "neutral";
  const unseen = ASSET_MANIFEST.filter(({ assetId }) => !shown.includes(assetId));
  return (unseen.find(({ niches }) => niches.some((name) => name === niche)) ?? unseen[0] ?? ASSET_MANIFEST[0]).assetId;
}

function freePlace(at: Place, { layers, rows }: CompositionProps): Place {
  for (let row = 1; row + at.h - 1 <= rows; row += 1) {
    for (let col = 1; col + at.w - 1 <= GRID_COLUMNS; col += 1) {
      const place = { ...at, col, row };
      if (!layers.some((layer) => touch(layer.at, place))) return place;
    }
  }
  return { ...at, col: Math.floor((GRID_COLUMNS - at.w) / 2) + 1, row: Math.max(1, Math.floor((rows - at.h) / 2) + 1) };
}

function touch(a: Place, b: Place): boolean {
  return a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h;
}
