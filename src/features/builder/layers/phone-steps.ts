import { TEXT_SIZES, type CompositionProps, type Layer } from "@/contract";
import { moveOnPhone, resizeOnPhone, showOnPhone, siblingsOnPhone, sizeOnPhone } from "@/features/blocks/composition/phone-order";
import { isText } from "@/features/blocks/composition/text-rows";
import type { Language } from "@/i18n/language";
import type { EditResult } from "../manual-edits";
import type { LayerTools } from "./layer-tools";
import { LAYERS_COPY } from "./layers-copy";

// One step of what can be changed on the phone design. The keys, the panel and the bar of a narrow screen take the same.

type Change = Pick<LayerTools, "change">;

export function stepOnPhone({ change }: Change, id: string, by: number): EditResult {
  return change((props) => moveOnPhone(props, id, siblingsOnPhone(props, id).indexOf(id) + by));
}

export function growOnPhone({ change }: Change, id: string, by: number): EditResult {
  return change((props) => {
    const layer = props.layers.find((item) => item.id === id);
    return layer === undefined ? [] : resizeOnPhone(props, id, sizeOnPhone(layer) + by);
  });
}

export function setShownOnPhone({ change }: Change, id: string, shown: boolean): EditResult {
  return change((props) => showOnPhone(props, id, shown));
}

export interface PhonePlace {
  // Counted from 1. 0 when phones do not show the layer.
  readonly place: number;
  readonly total: number;
}

export function phonePlace(props: CompositionProps, id: string): PhonePlace {
  const siblings = siblingsOnPhone(props, id);
  return { place: siblings.indexOf(id) + 1, total: siblings.length };
}

// A step of the scale for the letters, and a part of the width for a picture.
export function phoneSizeText(layer: Layer, language: Language): string {
  const [copy, size] = [LAYERS_COPY[language], sizeOnPhone(layer)];
  return isText(layer) ? copy.sizeStep(size + 1, TEXT_SIZES.max + 1) : copy.height(size * 10);
}
