import { COMPOSITION_ROWS, GRID_COLUMNS, editComposition, type CompositionProps, type Layer, type Theme } from "@/contract";
import { FULL_WIDTH, SIDE_PADDING, fullFontSize, glyphsOf, type TextLayer } from "./layer-style";
import { countLines } from "./text-fit";

// The owner chooses how wide a text is and never how tall: its height comes from its words. With the right number of rows
// a long text does not stretch the rows that it shares with a picture.

// Pixels, on a block where the texts have their full size. Below it everything shrinks together.
const COLUMN = (FULL_WIDTH * 0.9) / GRID_COLUMNS;
const ROW = FULL_WIDTH * 0.03;
const FINGER = 44;

// Line height and the space above and below, as multiples of the font size. sections/composition.tsx draws them.
const LINES = { heading: 1.1, body: 1.5, button: 1.25, badge: 1.25 } as const;
const VERTICAL_PADDING = { text: 0, button: 1.2, badge: 0.6 } as const;

export function rowsOf(layer: TextLayer, theme: Theme): number {
  const width = layer.at.w * COLUMN;
  const size = fullFontSize(layer, width, theme);
  const padding = layer.kind === "text" ? 0 : 2 * SIDE_PADDING[layer.kind];
  const lines = countLines(layer.text, glyphsOf(layer, theme), width / size - padding);
  const lineHeight = LINES[layer.kind === "text" ? layer.style : layer.kind];
  const height = (lines * lineHeight + VERTICAL_PADDING[layer.kind]) * size;
  return Math.min(COMPOSITION_ROWS.max, Math.ceil(Math.max(height, layer.kind === "button" ? FINGER : 0) / ROW));
}

// Gives one text the rows that it needs now. Anything else is left as it is.
export function fitText(props: CompositionProps, id: string, theme: Theme): CompositionProps {
  const layer = props.layers.find((item) => item.id === id);
  if (layer === undefined || !isText(layer)) return props;
  const h = rowsOf(layer, theme);
  if (h === layer.at.h) return props;
  const fitted = editComposition(props, { op: "resizeLayer", id, at: { ...layer.at, h } });
  return fitted.ok ? fitted.props : props;
}

export function isText(layer: Layer): layer is TextLayer {
  return "text" in layer;
}
