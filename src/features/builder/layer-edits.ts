import { MAX_LAYERS, editComposition, type CompositionEdit, type StoreSnapshot } from "@/contract";
import { compositionFromHero } from "@/features/blocks/composition/from-hero";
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
  const copy = MANUAL_EDITS_COPY[language];
  const section = snapshot.sections.find(({ id }) => id === sectionId);
  if (section === undefined) return { ok: false, reason: copy.noLongerInStore };
  if (section.type !== "Composition") return { ok: false, reason: copy.mismatch };
  const result = editComposition(section.props, edit);
  if (result.ok) return setSectionProps(snapshot, sectionId, "Composition", result.props, productIds, language);
  const reasons = { missing: copy.layerGone, full: copy.maxLayers(MAX_LAYERS), empty: copy.lastLayer, invalid: copy.notAllowed };
  return { ok: false, reason: reasons[result.reason] };
}

// Turns a banner into layers. It keeps its id and its place, so the links to it still work.
export function customizeSection(snapshot: StoreSnapshot, id: string, productIds: readonly string[], language: Language = "en"): EditResult {
  const copy = MANUAL_EDITS_COPY[language];
  const section = snapshot.sections.find((item) => item.id === id);
  if (section === undefined) return { ok: false, reason: copy.noLongerInStore };
  if (section.type !== "HeroBanner") return { ok: false, reason: copy.notAllowed };
  return replaceSection(snapshot, { id, type: "Composition", props: compositionFromHero(section.props) }, productIds);
}
