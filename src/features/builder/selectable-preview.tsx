"use client";

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { StoreSnapshot } from "@/contract";
import { StorePreview, type StorePreviewProps } from "@/features/store-preview/store-preview";
import type { LayerTools } from "./layers/layer-tools";
import { areaInFrame, contains, pointInFrame } from "./layers/store-area";
import { layerEditor } from "./layers/late-layer-editor";
import { useLateCode } from "@/features/late-code/late-code";

// Drawing the store is the heaviest work of the editor, so it is only done again when something it shows changes.
const Store = memo(StorePreview);

export interface SelectablePreviewProps extends StorePreviewProps {
  readonly snapshot: StoreSnapshot;
  // The block the editor is on. It is outlined and brought into view.
  readonly selectedId: string | null;
  // Reports a click on a block, and on which of its layers when it has them. Undefined when the preview is only shown,
  // for an earlier version.
  readonly onPick: ((sectionId: string, layerId: string | null) => void) | undefined;
  // The tools of the selected block when it is made of layers.
  readonly layers: LayerTools | null;
  // Changes when the preview comes on screen, so the selection is brought into view then.
  readonly pane: string;
  // Names the version on show. A change of it is drawn at once, together with the lists that name it.
  readonly version: string;
}

// The editor's preview: the public preview plus block selection. It lives in the builder only, so the public store
// renders without any of this code. The wrapper has no box of its own, so the layout is the preview's.
export function SelectablePreview({ selectedId, onPick, layers, pane, version, className, ...preview }: SelectablePreviewProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<HTMLElement | null>(null);
  const attach = useCallback((element: HTMLDivElement | null) => {
    wrapper.current = element;
    setFrame(element?.querySelector<HTMLElement>("[data-store-frame]") ?? null);
  }, []);
  // A layer that was picked here gets the focus, so the arrow keys move it right away.
  const focusOnRef = useRef<string | null>(null);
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
    if (onPick === undefined || frame === null) return;
    const point = pointInFrame(frame, event);
    const under = (selector: string, within: Element) =>
      Array.from(within.querySelectorAll<HTMLElement>(selector)).filter((element) => contains(areaInFrame(frame, element), point));
    const [block] = under("[data-store-canvas] [data-block][id]", frame);
    if (block === undefined) return;
    // The one in front.
    const layer = under("[data-layer]", block).reduce<HTMLElement | null>(
      (front, element) => (front === null || Number(element.style.zIndex) >= Number(front.style.zIndex) ? element : front),
      null,
    );
    focusOnRef.current = layer?.dataset.layer ?? null;
    onPick(block.id, layer?.dataset.layer ?? null);
  }

  const { code: editor } = useLateCode(layerEditor, selectedId !== null);
  const drawn = layers === null ? undefined : shown.snapshot.sections.find(({ id }) => id === layers.sectionId);

  return (
    <div ref={attach} className={`contents ${onPick === undefined ? "" : "*:cursor-pointer"}`} onClick={onPick === undefined ? undefined : pick}>
      {selectedId === null ? null : <style>{selectionCss(selectedId)}</style>}
      <Store {...preview} {...shown} className={className} />
      {frame === null || layers === null || editor === null || drawn?.type !== "Composition" ? null : (
        <editor.LayerCanvas frame={frame} shown={drawn.props} tools={layers} focusOnRef={focusOnRef} version={shown} />
      )}
    </div>
  );
}

// Drawn over the block and inside its edges, so the frame cannot clip it. Ink with a white line inside reads on a
// light palette and on a dark one.
function selectionCss(sectionId: string): string {
  const block = `[data-store-canvas] [data-block][id="${sectionId}"]`;
  return `${block} { position: relative; isolation: isolate; } ${block}::after { content: ""; position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 0 4px #14201C, inset 0 0 0 7px #FFFFFF; }`;
}
