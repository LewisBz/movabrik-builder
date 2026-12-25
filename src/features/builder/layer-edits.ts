import { MAX_LAYERS, editComposition, type CompositionEdit, type CompositionEditResult, type CompositionProps, type StoreSnapshot, type Theme } from "@/contract";
import { compositionFromHero } from "@/features/blocks/composition/from-hero";
import { newLayer, type NewLayer } from "@/features/blocks/composition/new-layer";
import { fitText } from "@/features/blocks/composition/text-rows";
import type { Language } from "@/i18n/language";
import { replaceSection, setSectionProps, type EditResult } from "./manual-edits";
import { MANUAL_EDITS_COPY } from "./manual-edits-copy";

// Applies changes to the layers of a section, all of them or none. The contract decides what a change does; this puts the
// result in the store and says why it is refused.
export function editLayers(
  snapshot: StoreSnapshot,
  sectionId: string,
  edits: readonly CompositionEdit[],
  productIds: readonly string[],
  language: Language = "en",
): EditResult {
  return changeLayers(snapshot, sectionId, productIds, language, (props) => applyEdits(props, edits, snapshot.theme));
}

// The layers after a change. A drag asks for it all the time, to show where the layer would land.
export function applyEdits(props: CompositionProps, edits: readonly CompositionEdit[], theme: Theme): CompositionEditResult {
  let now = props;
  for (const edit of edits) {
    const result = editComposition(now, edit);
    if (!result.ok) return result;
    now = "id" in edit ? fitText(result.props, edit.id, theme) : result.props;
  }
  return { ok: true, props: now };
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
  if (section.type !== "Composition") return { ok: false, reason: copy.noLayers };
  const result = change(section.props);
  if (result.ok) return setSectionProps(snapshot, sectionId, "Composition", result.props, productIds, language);
  const reasons = { missing: copy.layerGone, full: copy.maxLayers(MAX_LAYERS), empty: copy.lastLayer, invalid: copy.notAllowed };
  return { ok: false, reason: reasons[result.reason] };
}
