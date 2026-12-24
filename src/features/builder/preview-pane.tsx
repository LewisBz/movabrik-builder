import type { ReactNode } from "react";
import { Button, CheckIcon, Notice } from "@/components/ui";
import type { PublicProduct, PublicStore, StoreSnapshot } from "@/contract";
import { useCopy } from "@/i18n/language-context";
import { LayerBar } from "./layers/layer-bar";
import type { LayerTools } from "./layers/layer-tools";
import { PREVIEW_COPY } from "./preview-copy";
import { SelectablePreview } from "./selectable-preview";
import type { DeviceChoice } from "./editor-workspace";

const DEVICE = "mx-auto flex min-h-0 w-full flex-1 flex-col overflow-hidden border-ink bg-ink";
// The body of a phone and of a tablet around their screens. The store is drawn 1200 px wide at most, so on a wider screen
// the desktop stays in the middle.
const SHELL: Record<DeviceChoice, string> = {
  phone: `${DEVICE} max-w-[25rem] rounded-[2.25rem] border-[10px]`,
  tablet: `${DEVICE} max-w-[49.5rem] rounded-[1.75rem] border-[12px]`,
  desktop: "mx-auto flex min-h-0 w-full max-w-[76.5rem] flex-1 flex-col",
};

export function PreviewPane({
  className,
  snapshot,
  store,
  products,
  device,
  busy,
  revealKey,
  notice,
  onSeeResult,
  viewingBar,
  selectedId,
  onPick,
  layers,
  pane,
  version,
}: {
  readonly className: string;
  // Null when the version on show cannot be previewed.
  readonly snapshot: StoreSnapshot | null;
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly device: DeviceChoice;
  // What is being done to the store on screen, or null.
  readonly busy: string | null;
  readonly revealKey: string | undefined;
  readonly notice: string | null;
  readonly onSeeResult: () => void;
  // The bar of an earlier version, above the preview. Null while the draft is shown.
  readonly viewingBar: ReactNode;
  // The block the editor is on, and the click on a block in the preview.
  readonly selectedId: string | null;
  readonly onPick: ((sectionId: string, layerId: string | null) => void) | undefined;
  readonly layers: LayerTools | null;
  // Which pane a narrow screen shows: a hidden preview cannot scroll to the selection until it is shown.
  readonly pane: string;
  readonly version: string;
}) {
  const copy = useCopy(PREVIEW_COPY);
  const dimmed = busy !== null;
  return (
    <section aria-label={copy.panel} className={`flex min-h-0 flex-col bg-canvas ${className}`}>
      {/* On a wide screen the result is already in the panel beside the preview. */}
      {notice !== null && viewingBar === null ? (
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-1 text-xs text-fg lg:sr-only">
          <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-success-text" />
          <p className="line-clamp-2 min-w-0 flex-1" title={notice}>
            {notice}
          </p>
          <Button variant="ghost" size="sm" className="shrink-0 lg:hidden" onClick={onSeeResult}>
            {copy.seeResult}
          </Button>
        </div>
      ) : null}

      {viewingBar}

      {snapshot === null ? (
        <div className="p-4 sm:p-6">
          <Notice tone="warning" title={copy.cannotTitle}>
            {copy.cannotText}
          </Notice>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col p-2" aria-busy={dimmed || undefined}>
          <div className={`relative flex min-h-0 flex-1 flex-col transition-opacity duration-base ease-out ${dimmed ? "opacity-50" : "opacity-100"}`}>
            {dimmed ? (
              <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-sm text-fg-muted shadow-float">
                {busy}
              </div>
            ) : null}
            {/* Keyed by size, so each one starts from the top with its own measures. */}
            <div key={device} className={SHELL[device]}>
              <SelectablePreview
                snapshot={snapshot}
                store={store}
                products={products}
                device={device}
                fit="scroll"
                label={copy.storeLabel}
                revealKey={revealKey}
                selectedId={selectedId}
                onPick={onPick}
                layers={layers}
                pane={pane}
                version={version}
                className={device === "desktop" ? "min-h-0 flex-1 rounded-card border border-border bg-surface" : "min-h-0 flex-1"}
              />
            </div>
            {layers === null ? null : <LayerBar tools={layers} />}
          </div>
        </div>
      )}
    </section>
  );
}
