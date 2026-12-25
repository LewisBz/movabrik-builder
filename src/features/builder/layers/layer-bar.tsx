import { ArrowDownIcon, ArrowUpIcon, Button, CopyIcon, EyeIcon, EyeOffIcon, IconButton, PencilIcon, TrashIcon } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { layerName } from "./layer-names";
import type { LayerTools } from "./layer-tools";
import { LAYERS_COPY } from "./layers-copy";
import { phonePlace, setShownOnPhone, stepOnPhone } from "./phone-steps";

// On a narrow screen the panel is not beside the preview, so the first things that a person wants to do with a layer
// float over it, above the size switch, or beside it on a phone lying down.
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
      className="fixed bottom-[8.25rem] left-1/2 z-20 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-card border border-border bg-surface p-1 pl-3 shadow-float outline-none short:bottom-[4.5rem] short:left-3 short:translate-x-0 lg:hidden"
    >
      <p className={cn("min-w-0 text-sm text-fg", layer === undefined ? "text-balance" : "max-w-40 truncate short:max-w-28")}>
        {layer === undefined ? copy.tapOne : layerName(layer, language)}
      </p>
      <Button variant="ghost" size="sm" className="shrink-0" onClick={tools.openSettings}>
        <PencilIcon className="size-4" aria-hidden="true" />
        {copy.edit}
      </Button>
      {layer === undefined ? null : tools.screen === "phone" ? (
        <PhoneActions id={layer.id} tools={tools} />
      ) : (
        <>
          <IconButton size="sm" label={copy.duplicate} icon={<CopyIcon className="size-4" />} disabled={tools.locked} onClick={() => tools.duplicate(layer.id)} />
          <IconButton size="sm" label={copy.remove} icon={<TrashIcon className="size-4" />} disabled={tools.locked} onClick={() => tools.remove(layer.id)} />
        </>
      )}
    </div>
  );
}

function PhoneActions({ id, tools }: { readonly id: string; readonly tools: LayerTools }) {
  const copy = useCopy(LAYERS_COPY);
  const { place, total } = phonePlace(tools.props, id);
  const shown = place > 0;
  return (
    <>
      <IconButton size="sm" label={copy.up} icon={<ArrowUpIcon className="size-4" />} disabled={tools.locked || place <= 1} onClick={() => stepOnPhone(tools, id, -1)} />
      <IconButton size="sm" label={copy.down} icon={<ArrowDownIcon className="size-4" />} disabled={tools.locked || place === total} onClick={() => stepOnPhone(tools, id, 1)} />
      <IconButton
        size="sm"
        label={shown ? copy.hideHere : copy.showHere}
        icon={shown ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
        disabled={tools.locked}
        onClick={() => setShownOnPhone(tools, id, !shown)}
      />
    </>
  );
}
