import type { CompositionEdit, CompositionProps, Place, Theme } from "@/contract";
import type { NewLayer } from "@/features/blocks/composition/new-layer";
import type { EditResult } from "../manual-edits";

// What the preview, the side panel and the bar of a narrow screen can do with the layers of the open section. All of them
// use the same tools, so a drag, a button and a key do exactly the same.
export interface LayerTools {
  readonly sectionId: string;
  // The newest layers. The preview can be a moment behind them.
  readonly props: CompositionProps;
  readonly theme: Theme;
  readonly layerId: string | null;
  readonly locked: boolean;
  // Layers can be placed on the design for wide screens. On phones they are placed by the rules of the renderer.
  readonly canPlace: boolean;
  readonly select: (id: string | null) => void;
  readonly run: (edit: CompositionEdit) => EditResult;
  // `change` receives the newest place, so that keys pressed in a row add up.
  readonly move: (id: string, change: (at: Place) => Pick<Place, "col" | "row">) => EditResult;
  readonly resize: (id: string, change: (at: Place) => Place) => EditResult;
  readonly add: (what: NewLayer) => void;
  readonly duplicate: (id: string) => void;
  readonly remove: (id: string) => void;
  // Shows the settings of the chosen layer, ready to write.
  readonly openSettings: () => void;
}
