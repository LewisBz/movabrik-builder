import { Button, CopyIcon, IconButton, PencilIcon, TrashIcon } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { layerName } from "./layer-names";
import type { LayerTools } from "./layer-tools";
import { LAYERS_COPY } from "./layers-copy";

// On a narrow screen the panel is not beside the preview, so the first things that a person wants to do with a layer
// float over it, above the size switch.
export function LayerBar({ tools }: { readonly tools: LayerTools }) {
  const copy = useCopy(LAYERS_COPY);
  const language = useLanguage();
  const layer = tools.props.layers.find(({ id }) => id === tools.layerId);
  return (
    <div
      role="group"
      aria-label={copy.layers}
      tabIndex={-1}
      data-layer-bar
      className="fixed bottom-[8.25rem] left-1/2 z-20 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-card border border-border bg-surface p-1 pl-3 shadow-float outline-none lg:hidden"
    >
      <p className={cn("min-w-0 text-sm text-fg", layer === undefined ? "text-balance" : "max-w-40 truncate")}>
        {layer === undefined ? (tools.canPlace ? copy.tapOne : copy.layers) : layerName(layer, language)}
      </p>
      <Button variant="ghost" size="sm" className="shrink-0" onClick={tools.openSettings}>
        <PencilIcon className="size-4" aria-hidden="true" />
        {copy.edit}
      </Button>
      {layer === undefined ? null : (
        <>
          <IconButton size="sm" label={copy.duplicate} icon={<CopyIcon className="size-4" />} disabled={tools.locked} onClick={() => tools.duplicate(layer.id)} />
          <IconButton size="sm" label={copy.remove} icon={<TrashIcon className="size-4" />} disabled={tools.locked} onClick={() => tools.remove(layer.id)} />
        </>
      )}
    </div>
  );
}
