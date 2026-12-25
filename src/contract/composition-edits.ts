import { z } from "zod";
import {
  ALIGNMENTS,
  COMPOSITION_ROWS,
  CompositionPropsSchema,
  FILL_COLORS,
  GRID_COLUMNS,
  GROUND_COLORS,
  LayerSchema,
  MAX_LAYERS,
  PHONE_HEIGHTS,
  SHAPE_FORMS,
  TEXT_COLORS,
  TEXT_SIZES,
  TEXT_STYLES,
  type CompositionProps,
  type Layer,
  type LayerKind,
  type Place,
} from "./composition";
import { assetRefSchema } from "./photo-schemas";
import type { Range } from "./limits";
import { idSchema } from "./primitives";

// The closed list of changes to a composition. A drag, the side panel and the assistant all speak it, so there is one
// place that decides what a change does and whether it is allowed.

const cell = z.number().int();
const step = (range: Range) => z.number().int().min(range.min).max(range.max);

export const CompositionEditSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("addLayer"), layer: LayerSchema }),
  z.strictObject({ op: z.literal("removeLayer"), id: idSchema }),
  z.strictObject({ op: z.literal("duplicateLayer"), id: idSchema }),
  // Columns and rows may be anything: a pointer can leave the block, and the layer stops at the edge.
  z.strictObject({ op: z.literal("moveLayer"), id: idSchema, col: cell, row: cell }),
  z.strictObject({
    op: z.literal("resizeLayer"),
    id: idSchema,
    at: z.strictObject({ col: cell, row: cell, w: cell, h: cell }),
  }),
  z.strictObject({ op: z.literal("restackLayer"), id: idSchema, to: z.enum(["front", "forward", "backward", "back"]) }),
  z.strictObject({ op: z.literal("setLayerText"), id: idSchema, text: z.string() }),
  z.strictObject({
    op: z.literal("setLayerStyle"),
    id: idSchema,
    size: step(TEXT_SIZES).optional(),
    color: z.enum([...TEXT_COLORS, ...FILL_COLORS]).optional(),
    align: z.enum(ALIGNMENTS).optional(),
    style: z.enum(TEXT_STYLES).optional(),
    form: z.enum(SHAPE_FORMS).optional(),
  }),
  z.strictObject({ op: z.literal("setLayerImage"), id: idSchema, assetId: assetRefSchema }),
  z.strictObject({ op: z.literal("setHidden"), id: idSchema, hidden: z.boolean() }),
  // Replaces everything that the layer changes on phones. Empty goes back to automatic.
  z.strictObject({
    op: z.literal("setPhone"),
    id: idSchema,
    phone: z.strictObject({
      order: step({ min: 1, max: MAX_LAYERS }).optional(),
      hidden: z.boolean().optional(),
      size: step(TEXT_SIZES).optional(),
      height: step(PHONE_HEIGHTS).optional(),
    }),
  }),
  z.strictObject({ op: z.literal("setBlock"), rows: cell.optional(), background: z.enum(GROUND_COLORS).optional() }),
]);

export type CompositionEdit = z.infer<typeof CompositionEditSchema>;

// missing: the layer is not in the block. full: no room for another layer. empty: the block would show nothing.
// invalid: the value does not fit this layer.
export type CompositionProblem = "missing" | "full" | "empty" | "invalid";

export type CompositionEditResult =
  | { readonly ok: true; readonly props: CompositionProps }
  | { readonly ok: false; readonly reason: CompositionProblem };

// The id of a new layer: its kind, numbered when it is taken.
export function nextLayerId(layers: readonly { readonly id: string }[], kind: LayerKind): string {
  const taken = new Set(layers.map(({ id }) => id));
  if (!taken.has(kind)) return kind;
  let number = 2;
  while (taken.has(`${kind}-${number}`)) number += 1;
  return `${kind}-${number}`;
}

export function editComposition(props: CompositionProps, edit: CompositionEdit): CompositionEditResult {
  const { layers } = props;
  if (edit.op === "setBlock") return commit({ ...props, rows: edit.rows ?? props.rows, background: edit.background ?? props.background });
  if (edit.op === "addLayer") return commit({ ...props, layers: [...layers, edit.layer] });

  const index = layers.findIndex(({ id }) => id === edit.id);
  const layer = layers[index];
  if (layer === undefined) return { ok: false, reason: "missing" };
  const replace = (next: object) => commit({ ...props, layers: splice(layers, index, 1, next as Layer) });

  switch (edit.op) {
    case "removeLayer":
      return commit({ ...props, layers: splice(layers, index, 1) });
    case "duplicateLayer": {
      const { at } = layer;
      const copy: Layer = { ...layer, id: nextLayerId(layers, layer.kind), at: insideGrid({ ...at, col: at.col + 1, row: at.row + 1 }) };
      return commit({ ...props, layers: splice(layers, index + 1, 0, copy) });
    }
    case "moveLayer":
      return replace({ ...layer, at: insideGrid({ ...layer.at, col: edit.col, row: edit.row }) });
    case "resizeLayer":
      return replace({ ...layer, at: cutToGrid(edit.at) });
    case "restackLayer": {
      const target = { front: layers.length - 1, forward: index + 1, backward: Math.max(0, index - 1), back: 0 }[edit.to];
      return commit({ ...props, layers: splice(splice(layers, index, 1), target, 0, layer) });
    }
    case "setLayerText":
      return replace({ ...layer, text: edit.text });
    case "setLayerImage":
      return replace({ ...layer, assetId: edit.assetId });
    case "setLayerStyle": {
      const { size, color, align, style, form } = edit;
      return replace({ ...layer, ...given({ size, color, align, style, form }) });
    }
    case "setHidden":
      return replace({ ...without(layer, "hidden"), ...(edit.hidden ? { hidden: true } : {}) });
    case "setPhone": {
      const phone = given(edit.phone);
      return replace({ ...without(layer, "phone"), ...(Object.keys(phone).length > 0 ? { phone } : {}) });
    }
  }
}

// The contract has the last word on every result, whatever the edit was.
function commit(props: CompositionProps): CompositionEditResult {
  if (props.layers.length > MAX_LAYERS) return { ok: false, reason: "full" };
  const lowest = Math.max(COMPOSITION_ROWS.min, ...props.layers.map(({ at }) => at.row + at.h - 1));
  const rows = clamp(props.rows, { min: lowest, max: COMPOSITION_ROWS.max });
  const checked = CompositionPropsSchema.safeParse({ ...props, rows });
  if (checked.success) return { ok: true, props: checked.data };
  const empty = checked.error.issues.some(({ path }) => path.length === 1 && path[0] === "layers");
  return { ok: false, reason: empty ? "empty" : "invalid" };
}

// Array.prototype.toSpliced, which Firefox has only since version 115.
function splice(layers: readonly Layer[], start: number, removed: number, ...added: Layer[]): Layer[] {
  return [...layers.slice(0, start), ...added, ...layers.slice(start + removed)];
}

// Keeps the size and moves the layer back inside.
function insideGrid({ col, row, w, h }: Place): Place {
  return {
    col: clamp(col, { min: 1, max: GRID_COLUMNS - w + 1 }),
    row: clamp(row, { min: 1, max: COMPOSITION_ROWS.max - h + 1 }),
    w,
    h,
  };
}

// Cuts what is outside and keeps at least one cell, so each edge that was inside stays where it was put.
function cutToGrid(at: Place): Place {
  const [col, w] = cutSpan(at.col, at.w, GRID_COLUMNS);
  const [row, h] = cutSpan(at.row, at.h, COMPOSITION_ROWS.max);
  return { col, row, w, h };
}

function cutSpan(start: number, length: number, max: number): [start: number, length: number] {
  const first = clamp(start, { min: 1, max });
  return [first, clamp(start + length - 1, { min: first, max }) - first + 1];
}

function clamp(value: number, { min, max }: Range): number {
  return Math.min(max, Math.max(min, value));
}

function given(fields: object): object {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

function without(layer: Layer, field: "hidden" | "phone"): object {
  return Object.fromEntries(Object.entries(layer).filter(([key]) => key !== field));
}
