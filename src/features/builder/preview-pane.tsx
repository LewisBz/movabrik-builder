import { Button, CheckIcon } from "@/components/ui";
import type { PublicProduct, PublicStore, StoreSnapshot } from "@/contract";
import { StorePreview } from "@/features/store-preview/store-preview";
import type { DeviceChoice } from "./editor-workspace";

export function PreviewPane({
  className,
  snapshot,
  store,
  products,
  device,
  dimmed,
  revealKey,
  notice,
  onSeeResult,
}: {
  readonly className: string;
  readonly snapshot: StoreSnapshot;
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  readonly device: DeviceChoice;
  readonly dimmed: boolean;
  readonly revealKey: string | undefined;
  readonly notice: string | null;
  readonly onSeeResult: () => void;
}) {
  return (
    <section aria-label="Preview" className={`flex min-h-0 flex-col bg-canvas ${className}`}>
      {/* On a wide screen the result is already in the panel beside the preview. */}
      {notice !== null ? (
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-1 text-xs text-fg lg:sr-only">
          <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-success-text" />
          <p className="line-clamp-2 min-w-0 flex-1" title={notice}>
            {notice}
          </p>
          <Button variant="ghost" size="sm" className="shrink-0 lg:hidden" onClick={onSeeResult}>
            See result
          </Button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col p-2" aria-busy={dimmed || undefined}>
        <div className={`relative flex min-h-0 flex-1 flex-col transition-opacity duration-base ease-out ${dimmed ? "opacity-50" : "opacity-100"}`}>
          {dimmed ? (
            <div className="absolute top-3 right-3 z-10 inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1 text-sm text-fg-muted shadow-float">
              Building
            </div>
          ) : null}
          {device === "phone" ? (
            <div className="mx-auto flex min-h-0 w-full max-w-[25rem] flex-1 flex-col overflow-hidden rounded-[2.25rem] border-[10px] border-ink bg-ink">
              <StorePreview
                snapshot={snapshot}
                store={store}
                products={products}
                device="phone"
                fit="scroll"
                label="Store preview. Use the arrow keys to scroll."
                revealKey={revealKey}
                className="min-h-0 flex-1"
              />
            </div>
          ) : (
            <StorePreview
              snapshot={snapshot}
              store={store}
              products={products}
              device="desktop"
              fit="scroll"
              label="Store preview. Use the arrow keys to scroll."
              revealKey={revealKey}
              className="min-h-0 flex-1 rounded-card border border-border bg-surface"
            />
          )}
        </div>
      </div>
    </section>
  );
}
