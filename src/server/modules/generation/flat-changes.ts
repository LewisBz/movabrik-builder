import type { JSONSchema7 } from "ai";
import {
  ALIGNMENTS,
  BODY_FONTS,
  COMPOSITION_ROWS,
  CompositionEditSchema,
  FILL_COLORS,
  GRID_COLUMNS,
  GROUND_COLORS,
  HEADING_FONTS,
  LANGUAGES,
  LAYER_KINDS,
  LIMITS,
  MAX_LAYERS,
  MAX_SECTIONS,
  PALETTE_IDS,
  PHONE_HEIGHTS,
  RADII,
  SCALES,
  SECTION_TYPES,
  SHAPE_FORMS,
  StoreEditSchema,
  TEXT_COLORS,
  TEXT_SIZES,
  TEXT_STYLES,
  TRUST_ICONS,
  type Range,
} from "@/contract";

// The closed list of changes the way a model writes it best: every change is one flat object, `op` and its values, with
// nothing nested. Small models lose their way in nested alternatives, and Amazon asks for two levels at most. The contract
// still has the last word: this only moves the values to their place.

const LAYER_OPERATIONS: ReadonlySet<string> = new Set(CompositionEditSchema.options.map((option) => option.shape.op.value));
const SECTION_OPERATIONS: ReadonlySet<string> = new Set(["setHeader", "setBanner", "setProducts", "setBadges", "setFooter"]);
const PAGE_OPERATIONS: ReadonlySet<string> = new Set(["setTheme", "setLanguage"]);

export const FLAT_OPERATIONS: readonly string[] = [
  ...StoreEditSchema.options.map((option) => option.shape.op.value).filter((op) => op !== "editLayer"),
  ...LAYER_OPERATIONS,
];

type FieldSchema = JSONSchema7 & { readonly description: string };

const text = (description: string): FieldSchema => ({ type: "string", description });
const words = (description: string, { max }: Range): FieldSchema => text(`${description}. At most ${max} characters`);
const flag = (description: string): FieldSchema => ({ type: "boolean", description });
const oneOf = (description: string, values: readonly string[]): FieldSchema => ({ type: "string", enum: [...values], description });
const whole = (description: string, range?: Range): FieldSchema => ({
  type: "integer",
  ...(range && { minimum: range.min, maximum: range.max }),
  description,
});
const listOf = (description: string, properties: Record<string, FieldSchema>): FieldSchema => ({
  type: "array",
  items: { type: "object", properties, required: Object.keys(properties) },
  description,
});

const FIELDS: Record<string, FieldSchema> = {
  op: oneOf("The operation", FLAT_OPERATIONS),
  section: text("Id of the section to change. A new id for addSection, and the word store for setTheme and setLanguage"),
  layer: text("Id of the layer to change, or a new id for addLayer"),

  paletteId: oneOf("Colours of the whole store", PALETTE_IDS),
  headingFont: oneOf("Font of the titles", HEADING_FONTS),
  bodyFont: oneOf("Font of the other texts", BODY_FONTS),
  scale: oneOf("Size of every text of the store", SCALES),
  radius: oneOf("Roundness of the corners of the whole store", RADII),
  language: oneOf("Language of the buttons and messages of the store", LANGUAGES),

  storeName: words("Name of the store in the header", LIMITS.storeName),
  showCart: flag("Whether the header shows the cart"),
  headline: words("Title of a HeroBanner", LIMITS.headline),
  subheadline: words("Text below the title of a HeroBanner", LIMITS.subheadline),
  ctaText: words("Button of a HeroBanner", LIMITS.ctaText),
  alignment: oneOf("Position of the texts of a HeroBanner", ["left", "center"]),
  title: words("Title of a ProductGrid", LIMITS.sectionTitle),
  columns: whole("Products in each row", { min: 2, max: 4 }),
  showPrice: flag("Whether the products show their price"),
  filter: oneOf("Which products to show", ["all", "featured"]),
  featuredProductIds: { type: "array", items: { type: "string" }, description: "Ids of the products that the filter `featured` shows" },
  contact: words("How to reach the store, in the footer", LIMITS.contact),
  links: listOf("All the links of the header or the footer, in order", {
    label: words("Words of the link", LIMITS.linkLabel),
    targetSectionId: text("Id of the section it leads to"),
  }),
  badges: listOf("All the reasons to buy, 2 to 4", {
    icon: oneOf("Its icon", TRUST_ICONS),
    text: words("Its words", LIMITS.trustText),
  }),

  type: oneOf("Type of the new section", SECTION_TYPES),
  place: whole("Place of the section on the page. The first is 0", { min: 0, max: MAX_SECTIONS - 1 }),

  by: whole("Steps bigger, or smaller when negative. A visible change is 1 or 2"),
  on: oneOf("Only when the size changes on phones alone", ["phone"]),
  shown: flag("Whether phones show the layer"),
  hidden: flag("Whether the layer is hidden"),
  text: text(`Words of a layer or of the footer. At most ${LIMITS.layerText.max} characters, ${LIMITS.ctaText.max} on a button`),
  assetId: text("Id of a picture"),
  align: oneOf("Position of the words inside their layer", ALIGNMENTS),
  color: oneOf("Colour role: text, muted or accent for a text, primary or surface for the others", [...TEXT_COLORS, ...FILL_COLORS]),
  size: whole("Size step of the words", TEXT_SIZES),
  style: oneOf("Kind of text", TEXT_STYLES),
  form: oneOf("Outline of a shape", SHAPE_FORMS),
  kind: oneOf("Kind of the new layer", LAYER_KINDS),
  to: oneOf("Where to put the layer in the pile", ["front", "forward", "backward", "back"]),
  background: oneOf("Ground of a Composition", GROUND_COLORS),
  rows: whole("Rows of a Composition", COMPOSITION_ROWS),
  order: whole("Place of the layer on phones. The first is 1", { min: 1, max: MAX_LAYERS }),
  height: whole("Height of a picture or shape on phones, in tenths of its width", PHONE_HEIGHTS),
  col: whole("First column of the layer", { min: 1, max: GRID_COLUMNS }),
  row: whole("First row of the layer", { min: 1, max: COMPOSITION_ROWS.max }),
  w: whole("Width of the layer in columns", { min: 1, max: GRID_COLUMNS }),
  h: whole("Height of the layer in rows", { min: 1, max: COMPOSITION_ROWS.max }),
};

// What the model has to fill in. The reply comes last, so it talks about changes that are already chosen.
export const FLAT_CHANGES_SCHEMA = {
  type: "object",
  properties: {
    edits: {
      type: "array",
      description: "The changes, in order. Empty when nothing can be changed",
      items: { type: "object", properties: FIELDS, required: ["op", "section"] },
    },
    reply: words("What changed, or why nothing did, for the owner", LIMITS.reply),
  },
  required: ["edits", "reply"],
} satisfies JSONSchema7;

// Moves the values of a flat answer to where the contract has them. It checks nothing: what makes no sense stays that way,
// and the contract refuses it. The one exception is a section that does not exist, after one was added: a model gives the
// new section one id and then uses another.
export function toProposal(answer: unknown, sectionIds: readonly string[] = []): unknown {
  if (!isRecord(answer) || !Array.isArray(answer.edits)) return answer;
  const known = new Set<unknown>(sectionIds);
  let added: unknown;
  const edits = answer.edits.flatMap((change) => {
    if (!isRecord(change)) return [change];
    if (change.op === "addSection") {
      added = change.section;
      known.add(added);
    }
    return toStoreEdits(added === undefined || known.has(change.section) ? change : { ...change, section: added });
  });
  return { ...answer, edits };
}

// A new section always goes before the footer, so giving it a place is a second change.
function toStoreEdits(change: Readonly<Record<string, unknown>>): unknown[] {
  if (change.op !== "addSection" || typeof change.place !== "number") return [toStoreEdit(change)];
  const { place, ...added } = change;
  return [toStoreEdit(added), { op: "moveSection", section: change.section, place }];
}

function toStoreEdit(change: Readonly<Record<string, unknown>>): unknown {
  // A field that a model fills with null is one that it left out.
  const { op, section, layer, ...values } = Object.fromEntries(Object.entries(change).filter(([, value]) => value !== null));
  if (typeof op !== "string") return change;
  if (op === "setTheme") return { op, theme: values };
  if (PAGE_OPERATIONS.has(op)) return { op, ...values };
  if (SECTION_OPERATIONS.has(op)) return { op, section, props: values };
  if (LAYER_OPERATIONS.has(op)) return { op: "editLayer", section, edit: toLayerEdit(op, layer, values) };
  return { op, section, ...(layer === undefined ? {} : { layer }), ...values };
}

// What a new layer looks like when the model does not say.
const TEXT_LOOK = { size: 3, align: "start", h: 1 };
const LOOKS: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  text: { ...TEXT_LOOK, style: "body", color: "text" },
  button: { ...TEXT_LOOK, color: "primary" },
  badge: { ...TEXT_LOOK, color: "primary" },
  image: { h: 6 },
  shape: { h: 4, form: "box", color: "surface" },
};

function toLayerEdit(op: string, id: unknown, values: Readonly<Record<string, unknown>>): unknown {
  switch (op) {
    case "setBlock":
      return { op, ...values };
    case "addLayer": {
      const { col, row, w, h, ...rest } = { ...LOOKS[String(values.kind)], ...values };
      return { op, layer: { id, ...rest, at: { col, row, w, h } } };
    }
    case "resizeLayer":
      return { op, id, at: values };
    case "setPhone":
      return { op, id, phone: values };
    default:
      return { op, id, ...values };
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
