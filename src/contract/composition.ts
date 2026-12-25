import { z } from "zod";
import { LIMITS, type Range } from "./limits";
import { assetRefSchema } from "./photo-schemas";
import { idSchema, textSchema } from "./primitives";

// A composition is a block made of layers on a grid. Everything in it is a small whole number or a value of a closed
// list, so a drag, a form and the assistant can only produce something that the renderer knows how to show.

export const GRID_COLUMNS = 12;
export const COMPOSITION_ROWS: Range = { min: 2, max: 40 };
export const MAX_LAYERS = 12;
// Steps of a scale, not pixels.
export const TEXT_SIZES: Range = { min: 0, max: 10 };
// Height of a picture or a shape on phones, in tenths of its width.
export const PHONE_HEIGHTS: Range = { min: 2, max: 16 };

export const LAYER_KINDS = ["text", "button", "badge", "image", "shape"] as const;
export const TEXT_STYLES = ["heading", "body"] as const;
export const ALIGNMENTS = ["start", "center", "end"] as const;
export const SHAPE_FORMS = ["box", "ellipse"] as const;
// Roles, never colours: the palette of the store gives the colour, and the renderer keeps it readable on whatever lies
// below.
export const TEXT_COLORS = ["text", "muted", "accent"] as const;
export const FILL_COLORS = ["primary", "surface"] as const;
export const GROUND_COLORS = ["background", "surface", "primary"] as const;

export type LayerKind = (typeof LAYER_KINDS)[number];
export type GroundColor = (typeof GROUND_COLORS)[number];

function whole({ min, max }: Range) {
  return z.number().int().min(min).max(max);
}

// Whole columns and rows, counted from 1.
export const PlaceSchema = z
  .strictObject({
    col: whole({ min: 1, max: GRID_COLUMNS }),
    row: whole({ min: 1, max: COMPOSITION_ROWS.max }),
    w: whole({ min: 1, max: GRID_COLUMNS }),
    h: whole({ min: 1, max: COMPOSITION_ROWS.max }),
  })
  .refine(({ col, w }) => col + w - 1 <= GRID_COLUMNS, { message: "The layer passes the last column", path: ["w"] });

export type Place = z.infer<typeof PlaceSchema>;

// On phones the layers go one below the other. What is missing here is worked out from the design for wide screens.
const phoneFields = {
  order: whole({ min: 1, max: MAX_LAYERS }).optional(),
  hidden: z.boolean().optional(),
};
const PhoneTextSchema = z.strictObject({ ...phoneFields, size: whole(TEXT_SIZES).optional() });
const PhoneAreaSchema = z.strictObject({ ...phoneFields, height: whole(PHONE_HEIGHTS).optional() });

const layerFields = { id: idSchema, at: PlaceSchema, hidden: z.boolean().optional() };
const textFields = {
  ...layerFields,
  size: whole(TEXT_SIZES),
  align: z.enum(ALIGNMENTS),
  phone: PhoneTextSchema.optional(),
};
const areaFields = { ...layerFields, phone: PhoneAreaSchema.optional() };

export const LayerSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    ...textFields,
    kind: z.literal("text"),
    text: textSchema(LIMITS.layerText),
    style: z.enum(TEXT_STYLES),
    color: z.enum(TEXT_COLORS),
  }),
  // Leads to the products, like the button of the main banner.
  z.strictObject({ ...textFields, kind: z.literal("button"), text: textSchema(LIMITS.ctaText), color: z.enum(FILL_COLORS) }),
  z.strictObject({ ...textFields, kind: z.literal("badge"), text: textSchema(LIMITS.trustText), color: z.enum(FILL_COLORS) }),
  z.strictObject({ ...areaFields, kind: z.literal("image"), assetId: assetRefSchema }),
  z.strictObject({ ...areaFields, kind: z.literal("shape"), form: z.enum(SHAPE_FORMS), color: z.enum(FILL_COLORS) }),
]);

export type Layer = z.infer<typeof LayerSchema>;
export type LayerOf<K extends LayerKind> = Extract<Layer, { readonly kind: K }>;

export const SCREENS = ["phone", "wide"] as const;
export type Screen = (typeof SCREENS)[number];

export function isLayerVisible(layer: Layer, screen: Screen): boolean {
  const hidden = layer.hidden ?? false;
  return !(screen === "phone" ? (layer.phone?.hidden ?? hidden) : hidden);
}

export const CompositionPropsSchema = z
  .strictObject({
    rows: whole(COMPOSITION_ROWS),
    background: z.enum(GROUND_COLORS),
    // The first layer is at the back.
    layers: z.array(LayerSchema).min(1).max(MAX_LAYERS),
  })
  .superRefine(({ rows, layers }, ctx) => {
    layers.forEach((layer, index) => {
      if (layers.findIndex(({ id }) => id === layer.id) !== index) {
        ctx.addIssue({ code: "custom", message: `Duplicate layer id: ${layer.id}`, path: ["layers", index, "id"] });
      }
      if (layer.at.row + layer.at.h - 1 > rows) {
        ctx.addIssue({ code: "custom", message: "The layer passes the last row", path: ["layers", index, "at", "h"] });
      }
    });
    for (const screen of SCREENS) {
      // Shapes are decoration: a block of shapes alone has nothing to read or look at.
      if (!layers.some((layer) => layer.kind !== "shape" && isLayerVisible(layer, screen))) {
        ctx.addIssue({ code: "custom", message: `Nothing to show on ${screen} screens`, path: ["layers"] });
      }
    }
  });

export type CompositionProps = z.infer<typeof CompositionPropsSchema>;
