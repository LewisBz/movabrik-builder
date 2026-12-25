import type { Layer } from "@/contract";
import { resolveAsset } from "@/features/assets";
import type { NewLayer } from "@/features/blocks/composition/new-layer";
import type { Language } from "@/i18n/language";
import { LAYERS_COPY } from "./layers-copy";

export function kindOf(layer: Layer): NewLayer {
  return layer.kind === "text" && layer.style === "heading" ? "title" : layer.kind;
}

// "Title: Hello", so that two layers of the same kind can be told apart.
export function layerName(layer: Layer, language: Language): string {
  const copy = LAYERS_COPY[language];
  const kind = copy.kinds[kindOf(layer)];
  const content = "text" in layer ? layer.text : layer.kind === "image" ? (resolveAsset(layer.assetId, language)?.alt ?? "") : "";
  return content === "" ? kind : copy.named(kind, content);
}
