import { useState } from "react";
import type { CompositionEdit, CompositionProps, Screen, StoreSnapshot } from "@/contract";
import type { Language } from "@/i18n/language";
import { addLayer, editLayers } from "../layer-edits";
import type { EditResult } from "../manual-edits";
import { MANUAL_EDITS_COPY } from "../manual-edits-copy";
import type { LayerTools } from "./layer-tools";

interface Options {
  readonly snapshot: StoreSnapshot;
  // The open section, or null.
  readonly sectionId: string | null;
  readonly productIds: readonly string[];
  readonly language: Language;
  readonly locked: boolean;
  readonly screen: Screen;
  readonly edit: (compute: (current: StoreSnapshot) => EditResult) => EditResult;
  // Says why a change was refused.
  readonly onRefused: (reason: string) => void;
  // The wrong texts of a layer that is gone.
  readonly onRemoved: (sectionId: string, layerId: string) => void;
  readonly openSettings: () => void;
}

// Which layer is chosen, and the tools of the open section when it is made of layers. The choice names its section, so
// another section never starts with a layer that it does not have.
export function useLayerTools(options: Options) {
  const [chosen, setChosen] = useState<{ readonly sectionId: string; readonly layerId: string } | null>(null);
  const { snapshot, sectionId, productIds, language, locked, screen, edit, onRefused, onRemoved, openSettings } = options;
  const props = sectionId === null ? null : compositionOf(snapshot, sectionId);

  function choose(section: string, layerId: string | null) {
    setChosen(layerId === null ? null : { sectionId: section, layerId });
  }

  if (sectionId === null || props === null) return { tools: null, choose };

  const layerId = chosen?.sectionId === sectionId && props.layers.some(({ id }) => id === chosen.layerId) ? chosen.layerId : null;
  const told = (result: EditResult) => {
    if (!result.ok) onRefused(result.reason);
    return result;
  };
  const change = (compute: (current: CompositionProps) => readonly CompositionEdit[] | null) =>
    edit((current) => {
      const layers = compositionOf(current, sectionId);
      const wanted = layers === null ? null : compute(layers);
      return wanted === null
        ? { ok: false, reason: MANUAL_EDITS_COPY[language].layerGone }
        : editLayers(current, sectionId, wanted, productIds, language);
    });
  const placeOf = ({ layers }: CompositionProps, id: string) => layers.find((layer) => layer.id === id)?.at;
  // The layer that was not there before is the one to go on with.
  const chooseNew = (result: EditResult, before: CompositionProps) => {
    const after = result.ok ? compositionOf(result.snapshot, sectionId) : null;
    const added = after?.layers.find(({ id }) => !before.layers.some((layer) => layer.id === id));
    if (added !== undefined) choose(sectionId, added.id);
  };

  const tools: LayerTools = {
    sectionId,
    props,
    theme: snapshot.theme,
    layerId,
    locked,
    screen,
    select: (id) => choose(sectionId, id),
    run: (wanted) => {
      const result = change(() => [wanted]);
      // The field of a text shows its own problem.
      return wanted.op === "setLayerText" ? result : told(result);
    },
    change: (compute) => told(change(compute)),
    move: (id, to) =>
      told(
        change((layers) => {
          const at = placeOf(layers, id);
          return at === undefined ? null : [{ op: "moveLayer", id, col: to(at).col, row: to(at).row }];
        }),
      ),
    resize: (id, to) =>
      told(
        change((layers) => {
          const at = placeOf(layers, id);
          return at === undefined ? null : [{ op: "resizeLayer", id, at: to(at) }];
        }),
      ),
    add: (what) => chooseNew(told(edit((current) => addLayer(current, sectionId, what, productIds, language))), props),
    duplicate: (id) => chooseNew(told(change(() => [{ op: "duplicateLayer", id }])), props),
    remove: (id) => {
      if (!told(change(() => [{ op: "removeLayer", id }])).ok) return;
      onRemoved(sectionId, id);
      if (layerId === id) choose(sectionId, null);
    },
    openSettings,
  };
  return { tools, choose };
}

function compositionOf({ sections }: StoreSnapshot, id: string): CompositionProps | null {
  const section = sections.find((item) => item.id === id);
  return section?.type === "Composition" ? section.props : null;
}
