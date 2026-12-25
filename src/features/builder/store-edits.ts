import {
  COMPOSITION_ROWS,
  GRID_COLUMNS,
  TEXT_SIZES,
  type CompositionEdit,
  type CompositionProps,
  type Layer,
  type SectionType,
  type StoreEdit,
  type StoreSnapshot,
} from "@/contract";
import { isArea } from "@/features/blocks/composition/layout";
import { makeRoom } from "@/features/blocks/composition/make-room";
import { phoneEdit, resizeOnPhone, showOnPhone, sizeOnPhone, sizesOnPhone } from "@/features/blocks/composition/phone-order";
import type { Language } from "@/i18n/language";
import { applyEdits, customizeSection, editLayers } from "./layer-edits";
import { addSection, movableRange, moveSectionTo, removeSection, setLanguage, setSectionProps, setTheme, type EditResult } from "./manual-edits";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";

// Makes the changes that the assistant asked for, in order, all of them or none. The server uses it to check a list before
// it answers, and the editor to put the same list on whatever the store is by then. Everything goes through the functions
// of the manual edits, so the assistant can do nothing that its owner cannot.

export type StoreEditsResult =
  | { readonly ok: true; readonly snapshot: StoreSnapshot }
  // The place in the list of the change that was refused, counted from 0.
  | { readonly ok: false; readonly index: number; readonly reason: string };

export function applyStoreEdits(
  snapshot: StoreSnapshot,
  edits: readonly StoreEdit[],
  productIds: readonly string[],
  language: Language = "en",
): StoreEditsResult {
  let now = snapshot;
  for (const [index, edit] of edits.entries()) {
    const result = applyStoreEdit(now, edit, productIds, language);
    if (!result.ok) return { ok: false, index, reason: result.reason };
    now = result.snapshot;
  }
  return { ok: true, snapshot: now };
}

const SECTION_OF = {
  setHeader: "Navbar",
  setBanner: "HeroBanner",
  setProducts: "ProductGrid",
  setBadges: "TrustBadges",
  setFooter: "Footer",
} as const satisfies Partial<Record<StoreEdit["op"], SectionType>>;

function applyStoreEdit(snapshot: StoreSnapshot, edit: StoreEdit, productIds: readonly string[], language: Language): EditResult {
  switch (edit.op) {
    case "setTheme":
      return setTheme(snapshot, edit.theme, productIds);
    case "setLanguage":
      return setLanguage(snapshot, edit.language, productIds);
    case "setHeader":
    case "setBanner":
    case "setProducts":
    case "setBadges":
    case "setFooter": {
      const props = { ...snapshot.sections.find(({ id }) => id === edit.section)?.props, ...edit.props };
      return setSectionProps(snapshot, edit.section, SECTION_OF[edit.op], props, productIds, language);
    }
    case "customizeSection":
      // Already done is as good as done.
      return layersOf(snapshot, edit.section) ? { ok: true, snapshot } : customizeSection(snapshot, edit.section, productIds, language);
    case "editLayer":
    case "scaleLayer":
    case "showOnPhone": {
      const layered = withLayers(snapshot, edit.section, productIds, language);
      return layered.ok ? applyLayerEdit(layered.snapshot, edit, productIds, language) : layered;
    }
    case "addSection":
      return addSection(snapshot, edit.type, productIds, language, edit.section);
    case "moveSection":
      // A place beyond the header or the footer is the one next to it, like a layer that leaves its block.
      return moveSectionTo(snapshot, edit.section, clamp(edit.place, rangeOf(snapshot)), productIds, language);
    case "removeSection":
      return removeSection(snapshot, edit.section, productIds, language);
  }
}

// The parts of a banner are layers as soon as one of them changes.
function withLayers(snapshot: StoreSnapshot, sectionId: string, productIds: readonly string[], language: Language): EditResult {
  const isBanner = snapshot.sections.some(({ id, type }) => id === sectionId && type === "HeroBanner");
  return isBanner ? customizeSection(snapshot, sectionId, productIds, language) : { ok: true, snapshot };
}

function applyLayerEdit(
  snapshot: StoreSnapshot,
  edit: Extract<StoreEdit, { op: "editLayer" | "scaleLayer" | "showOnPhone" }>,
  productIds: readonly string[],
  language: Language,
): EditResult {
  const props = layersOf(snapshot, edit.section);
  if (edit.op === "editLayer") {
    const change = edit.edit;
    const isTaken = change.op === "addLayer" && props?.layers.some(({ id }) => id === change.layer.id);
    if (isTaken) return { ok: false, reason: MANUAL_EDITS_COPY[language].layerTaken };
    const complete = props && change.op === "setPhone" ? completePhoneEdit(props, change) : change;
    return changeLayer(snapshot, edit.section, complete, productIds, language);
  }
  if (edit.op === "scaleLayer") return scaleLayer(snapshot, edit, productIds, language);
  const known = props?.layers.some(({ id }) => id === edit.layer) ?? false;
  // An unknown layer is refused by the edit itself, with its reason.
  const changes = props && known ? showOnPhone(props, edit.layer, edit.shown) : [{ op: "setHidden" as const, id: edit.layer, hidden: false }];
  return editLayers(snapshot, edit.section, changes, productIds, language);
}

function rangeOf(snapshot: StoreSnapshot): { readonly min: number; readonly max: number } {
  const { first, last } = movableRange(snapshot);
  return { min: first, max: Math.max(first, last) };
}

function layersOf(snapshot: StoreSnapshot, sectionId: string): CompositionProps | undefined {
  const section = snapshot.sections.find(({ id }) => id === sectionId);
  return section?.type === "Composition" ? section.props : undefined;
}

// The contract replaces everything that a layer has for phones, and the assistant names only what it wants to change. The
// size that phones already show is no change: written down, it would stop following the layer.
function completePhoneEdit(props: CompositionProps, { id, phone }: Extract<CompositionEdit, { op: "setPhone" }>): CompositionEdit {
  const layer = props.layers.find((item) => item.id === id);
  const change = { ...phone };
  if (layer && change.height === sizeOnPhone(layer)) delete change.height;
  if (layer && change.size === sizeOnPhone(layer)) delete change.size;
  return phoneEdit(props, id, change);
}

// The changes that can make a layer taller without saying where it goes.
const GROWS: ReadonlySet<CompositionEdit["op"]> = new Set(["setLayerText", "setLayerStyle"]);

function changeLayer(snapshot: StoreSnapshot, section: string, edit: CompositionEdit, productIds: readonly string[], language: Language): EditResult {
  return GROWS.has(edit.op) && "id" in edit
    ? growLayer(snapshot, section, edit.id, [edit], productIds, language)
    : editLayers(snapshot, section, [edit], productIds, language);
}

// The owner sees a layer that ends on another and moves it. The assistant sees nothing, so it always makes room.
function growLayer(
  snapshot: StoreSnapshot,
  section: string,
  layer: string,
  edits: readonly CompositionEdit[],
  productIds: readonly string[],
  language: Language,
): EditResult {
  const before = layersOf(snapshot, section);
  const changed = before && applyEdits(before, edits, snapshot.theme);
  if (before === undefined || !changed?.ok) return editLayers(snapshot, section, edits, productIds, language);
  const roomy = makeRoom(before, changed.props, layer);
  if (roomy === null) return { ok: false, reason: MANUAL_EDITS_COPY[language].noRoom };
  return setSectionProps(snapshot, section, "Composition", roomy, productIds, language);
}

function scaleLayer(
  snapshot: StoreSnapshot,
  { section, layer: id, by, on }: Extract<StoreEdit, { op: "scaleLayer" }>,
  productIds: readonly string[],
  language: Language,
): EditResult {
  const props = layersOf(snapshot, section);
  const layer = props?.layers.find((item) => item.id === id);
  // The edit itself says which of the two is missing.
  if (props === undefined || layer === undefined) return editLayers(snapshot, section, [{ op: "setHidden", id, hidden: false }], productIds, language);

  const wide = on === "phone" ? null : sized(layer, by);
  const edits: CompositionEdit[] = wide === null ? [] : [wide];
  // A size of its own on phones is kept, so there it has to change too.
  if (on === "phone" || (!isArea(layer) && layer.phone?.size !== undefined)) {
    const now = applyEdits(props, edits, snapshot.theme);
    const size = clamp(sizeOnPhone(layer) + by, sizesOnPhone(layer));
    if (now.ok && size !== sizeOnPhone(layer)) edits.push(...resizeOnPhone(now.props, id, size));
  }
  if (edits.length === 0) {
    const copy = MANUAL_EDITS_COPY[language];
    return { ok: false, reason: by > 0 ? copy.biggest : copy.smallest };
  }
  return growLayer(snapshot, section, id, edits, productIds, language);
}

// One step of a text is one size of the scale. One step of a picture or a shape is one column, with its height in proportion.
function sized(layer: Layer, by: number): CompositionEdit | null {
  if (!isArea(layer)) {
    const size = clamp(layer.size + by, TEXT_SIZES);
    return size === layer.size ? null : { op: "setLayerStyle", id: layer.id, size };
  }
  const { at } = layer;
  const w = clamp(at.w + by, { min: 1, max: GRID_COLUMNS });
  if (w === at.w) return null;
  const h = clamp(Math.round((at.h * w) / at.w), { min: 1, max: COMPOSITION_ROWS.max });
  // It grows to the right while there is room, and then to the left.
  return { op: "resizeLayer", id: layer.id, at: { col: Math.min(at.col, GRID_COLUMNS - w + 1), row: at.row, w, h } };
}

function clamp(value: number, { min, max }: { readonly min: number; readonly max: number }): number {
  return Math.min(max, Math.max(min, value));
}
