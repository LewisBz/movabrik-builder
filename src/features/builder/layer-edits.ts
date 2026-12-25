import { MAX_LAYERS, editComposition, type CompositionEdit, type CompositionEditResult, type CompositionProps, type StoreSnapshot, type Theme } from "@/contract";
import { compositionFromHero } from "@/features/blocks/composition/from-hero";
import { newLayer, type NewLayer } from "@/features/blocks/composition/new-layer";
import { fitText } from "@/features/blocks/composition/text-rows";
import type { Language } from "@/i18n/language";
import { replaceSection, setSectionProps, type EditResult } from "./manual-edits";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";

// Applies one change to the layers of a section. The contract decides what the change does; this puts the result in the
// store and says why a change is refused.
export function editLayers(
  snapshot: StoreSnapshot,
  sectionId: string,
  edit: CompositionEdit,
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  return changeLayers(snapshot, sectionId, productIds, language, (props) => applyEdit(props, edit, snapshot.theme));
}

// The layers after a change. A drag asks for it all the time, to show where the layer would land.
export function applyEdit(props: CompositionProps, edit: CompositionEdit, theme: Theme): CompositionEditResult {
  const result = editComposition(props, edit);
  return result.ok && "id" in edit ? { ok: true, props: fitText(result.props, edit.id, theme) } : result;
}

// A shape is the ground of other layers, so a new one goes to the back.
export function addLayer(
  snapshot: StoreSnapshot,
  sectionId: string,
  what: NewLayer,
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  return changeLayers(snapshot, sectionId, productIds, language, (props) => {
    const layer = newLayer(what, props, snapshot.language, snapshot.theme);
    const added = editComposition(props, { op: "addLayer", layer });
    return added.ok && what === "shape" ? editComposition(added.props, { op: "restackLayer", id: layer.id, to: "back" }) : added;
  });
}

// Turns a banner into layers. It keeps its id and its place, so the links to it still work.
export function customizeSection(snapshot: StoreSnapshot, id: string, productIds: readonly string[], language: Language = "en"): EditResult {
  const copy = MANUAL_EDITS_COPY[language];
  const section = snapshot.sections.find((item) => item.id === id);
  if (section === undefined) return { ok: false, reason: copy.noLongerInStore };
  if (section.type !== "HeroBanner") return { ok: false, reason: copy.notAllowed };
  return replaceSection(snapshot, { id, type: "Composition", props: compositionFromHero(section.props, snapshot.theme) }, productIds);
}

function changeLayers(
  snapshot: StoreSnapshot,
  sectionId: string,
  productIds: readonly string[],
  language: Language,
  change: (props: CompositionProps) => CompositionEditResult,
): EditResult {
  const copy = MANUAL_EDITS_COPY[language];
  const section = snapshot.sections.find(({ id }) => id === sectionId);
  if (section === undefined) return { ok: false, reason: copy.noLongerInStore };
  if (section.type !== "Composition") return { ok: false, reason: copy.mismatch };
  const result = change(section.props);
  if (result.ok) return setSectionProps(snapshot, sectionId, "Composition", result.props, productIds, language);
  const reasons = { missing: copy.layerGone, full: copy.maxLayers(MAX_LAYERS), empty: copy.lastLayer, invalid: copy.notAllowed };
  return { ok: false, reason: reasons[result.reason] };
}
