"use client";

import { memo, useDeferredValue, useEffect, useMemo, useRef, type MouseEvent } from "react";
import { StorePreview, type StorePreviewProps } from "@/features/store-preview/store-preview";

// Drawing the store is the heaviest work of the editor, so it is only done again when something it shows changes.
const Store = memo(StorePreview);

export interface SelectablePreviewProps extends StorePreviewProps {
  // The block the editor is on. It is outlined and brought into view.
  readonly selectedId: string | null;
  // Reports a click on a block. Undefined when the preview is only shown, for an earlier version.
  readonly onPick: ((sectionId: string) => void) | undefined;
  // Changes when the preview comes on screen, so the selection is brought into view then.
  readonly pane: string;
  // Names the version on show. A change of it is drawn at once, together with the lists that name it.
  readonly version: string;
}

// The editor's preview: the public preview plus block selection. It lives in the builder only, so the public store
// renders without any of this code. The wrapper has no box of its own, so the layout is the preview's.
export function SelectablePreview({ selectedId, onPick, pane, version, className, ...preview }: SelectablePreviewProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  // While the merchant types, the letter comes first and the store follows when the device has time for it.
  const { snapshot, store, products, revealKey } = preview;
  const newest = useMemo(() => ({ version, drawn: { snapshot, store, products, revealKey } }), [version, snapshot, store, products, revealKey]);
  const later = useDeferredValue(newest);
  const shown = later.version === version ? later.drawn : newest.drawn;

  // Brings the selection into view once. A block that was just added is not in the store on screen yet, so it is
  // looked for again when the store follows.
  const sought = useRef<string | null>(null);
  useEffect(() => {
    const selection = `${pane}:${selectedId}`;
    if (selectedId === null) sought.current = null;
    if (selectedId === null || wrapper.current === null || sought.current === selection) return;
    const frame = wrapper.current.querySelector<HTMLElement>("[data-store-frame]");
    const block = frame?.querySelector<HTMLElement>(`[data-block][id="${selectedId}"]`);
    if (!frame || !block || frame.clientHeight === 0) return;
    sought.current = selection;
    const area = frame.getBoundingClientRect();
    const target = block.getBoundingClientRect();
    // A block already on screen stays put: the store never jumps under a click.
    const visible = Math.min(target.bottom, area.bottom) - Math.max(target.top, area.top);
    if (visible >= Math.min(target.height, area.height) * 0.9) return;
    const offset =
      target.height > area.height ? target.top - area.top : target.top - area.top - (area.height - target.height) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.scrollTo({ top: frame.scrollTop + offset, behavior: reduce ? "auto" : "smooth" });
  }, [selectedId, pane, shown]);

  function pick(event: MouseEvent<HTMLDivElement>) {
    if (onPick === undefined || wrapper.current === null) return;
    const { clientX: x, clientY: y } = event;
    for (const block of wrapper.current.querySelectorAll<HTMLElement>("[data-store-canvas] [data-block][id]")) {
      const area = block.getBoundingClientRect();
      if (x >= area.left && x <= area.right && y >= area.top && y <= area.bottom) {
        onPick(block.id);
        return;
      }
    }
  }

  return (
    <div ref={wrapper} className={`contents ${onPick === undefined ? "" : "*:cursor-pointer"}`} onClick={onPick === undefined ? undefined : pick}>
      {selectedId === null ? null : <style>{selectionCss(selectedId)}</style>}
      <Store {...preview} {...shown} className={className} />
    </div>
  );
}

// Drawn over the block and inside its edges, so the frame cannot clip it. Ink with a white line inside reads on a
// light palette and on a dark one.
function selectionCss(sectionId: string): string {
  const block = `[data-store-canvas] [data-block][id="${sectionId}"]`;
  return `${block} { position: relative; isolation: isolate; } ${block}::after { content: ""; position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 0 4px #14201C, inset 0 0 0 7px #FFFFFF; }`;
}
