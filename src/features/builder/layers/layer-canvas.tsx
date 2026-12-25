"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type DOMAttributes, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AlertIcon } from "@/components/ui";
import { cn } from "@/components/ui/cn";
import type { CompositionProps, Layer, Place, StoreSnapshot } from "@/contract";
import { layoutComposition } from "@/features/blocks/composition/layout";
import { isText } from "@/features/blocks/composition/text-rows";
import type { Language } from "@/i18n/language";
import { useCopy, useLanguage } from "@/i18n/language-context";
import { drawLayers } from "./draw-layers";
import { boxOf, type Box, type Handle } from "./grid-lines";
import { layerName } from "./layer-names";
import type { LayerTools } from "./layer-tools";
import { LAYERS_COPY } from "./layers-copy";
import { useGridArea } from "./use-grid-area";
import { useLayerGesture } from "./use-layer-gesture";

const STEPS: Readonly<Record<string, { readonly x: number; readonly y: number }>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

// The height of a text comes from its words, so only its sides can be dragged.
const TEXT_HANDLES: readonly Handle[] = ["w", "e"];
const AREA_HANDLES: readonly Handle[] = ["nw", "ne", "sw", "se"];
const HANDLE_PLACE: Record<Handle, string> = {
  w: "top-1/2 left-0 cursor-ew-resize",
  e: "top-1/2 left-full cursor-ew-resize",
  nw: "top-0 left-0 cursor-nwse-resize",
  ne: "top-0 left-full cursor-nesw-resize",
  sw: "top-full left-0 cursor-nesw-resize",
  se: "top-full left-full cursor-nwse-resize",
};
// Below this size the handles would cover the layer, and only the last one stays.
const ROOM_FOR_HANDLES = { fine: 56, coarse: 100 };

export interface LayerCanvasProps {
  // The scrolling frame of the preview.
  readonly frame: HTMLElement;
  // The layers that the preview has drawn.
  readonly shown: CompositionProps;
  readonly tools: LayerTools;
  // The layer that takes the focus once its frame is there.
  readonly focusOnRef: RefObject<string | null>;
  readonly version: unknown;
}

// What happened to a layer, written in the language of the screen when it is read out.
type Say = (language: Language) => string;

// The frames over the layers of the open section. The store below is only a picture of itself: these are the buttons
// that a mouse, a finger, a keyboard and a screen reader use. They live in the frame of the preview, so they scroll with
// it, and never in the public store.
export function LayerCanvas({ frame, shown, tools, focusOnRef, version }: LayerCanvasProps) {
  const copy = useCopy(LAYERS_COPY);
  const language = useLanguage();
  const keysId = useId();
  const root = useRef<HTMLDivElement>(null);
  const placed = useMemo(() => layoutComposition(shown).layers, [shown]);
  const texts = useMemo(() => placed.flatMap(({ layer }) => (isText(layer) ? [layer.id] : [])), [placed]);
  const area = useGridArea(frame, tools.sectionId, texts, version);
  const { theme, layerId, canPlace, locked } = tools;
  const { gesture, start, follow } = useLayerGesture({ scroller: frame, props: shown, theme, tools });
  const [said, setSaid] = useState<Say | null>(null);

  // A drag writes on the store by itself. Once the store is drawn again, what it shows is what is kept.
  const grid = area?.grid;
  useLayoutEffect(() => {
    if (grid !== undefined && canPlace) drawLayers(grid, shown, theme);
  }, [grid, shown, theme, canPlace]);

  useEffect(() => {
    const wanted = focusOnRef.current;
    if (wanted === null || area === null) return;
    const button = root.current?.querySelector<HTMLElement>(`[data-layer-frame="${wanted}"]`);
    if (!button) return;
    focusOnRef.current = null;
    button.focus({ preventScroll: true });
  });

  if (area === null) return null;
  const lines = area.lines;
  const frames = placed.flatMap(({ layer, depth, wide, phone }) => {
    const spot = canPlace ? wide : phone;
    if (spot === null || !area.drawn.has(layer.id)) return [];
    const resized = gesture?.id === layer.id && gesture.handle !== null;
    return [{ layer, depth, box: boxOf(resized ? gesture.to : spot.at, lines) }];
  });
  const chosen = frames.find(({ layer }) => layer.id === layerId);
  const moving = gesture !== null && gesture.handle === null;
  const crossedId = chosen === undefined || gesture !== null ? undefined : area.crossed.get(chosen.layer.id);
  const crossed = frames.find(({ layer }) => layer.id === crossedId);

  function onKeyDown(event: KeyboardEvent, layer: Layer) {
    if (locked || event.ctrlKey || event.metaKey || event.altKey) return;
    const name = (lang: Language) => layerName(layer, lang);
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      tools.remove(layer.id);
      setSaid(() => (lang: Language) => LAYERS_COPY[lang].removed(name(lang)));
      root.current?.focus({ preventScroll: true });
      return;
    }
    if (event.key === "Escape" && layer.id === layerId) {
      event.preventDefault();
      tools.select(null);
      return;
    }
    const step = STEPS[event.key];
    if (step === undefined) return;
    // The arrows would scroll the preview.
    event.preventDefault();
    tools.select(layer.id);
    if (!canPlace) {
      setSaid(() => (lang: Language) => LAYERS_COPY[lang].automatic);
      return;
    }
    const result = event.shiftKey
      ? tools.resize(layer.id, (at) => ({ ...at, w: Math.max(1, at.w + step.x), h: Math.max(1, at.h + step.y) }))
      : tools.move(layer.id, (at) => ({ col: at.col + step.x, row: at.row + step.y }));
    const at = result.ok ? placeOf(result.snapshot, tools.sectionId, layer.id) : undefined;
    if (at === undefined) return;
    const { shiftKey } = event;
    setSaid(() => (lang: Language) =>
      shiftKey ? LAYERS_COPY[lang].sizedTo(name(lang), at.w, at.h) : LAYERS_COPY[lang].movedTo(name(lang), at.col, at.row),
    );
  }

  return createPortal(
    <div
      ref={root}
      role="group"
      aria-label={copy.canvas}
      tabIndex={-1}
      data-layer-canvas
      className="pointer-events-none absolute z-20 overflow-x-clip outline-none"
      style={styleOf(area.block)}
      // A click here chose a layer. The preview below would choose the section again.
      onClick={(event) => event.stopPropagation()}
    >
      <p id={keysId} className="sr-only">
        {canPlace ? copy.keys : copy.automatic}
      </p>
      <div className="absolute" style={{ left: area.left, top: area.top }}>
        {gesture === null ? null : <Guides columns={lines.columns} rows={lines.rows} />}
        {moving ? <div className="absolute rounded-[3px] border-2 border-dashed border-ink ring-2 ring-white" style={styleOf(boxOf(gesture.to, lines))} /> : null}
        {frames.map(({ layer, depth, box }) => {
          const pressed = layer.id === layerId;
          const mixed = gesture === null && area.crossed.has(layer.id);
          return (
            <button
              key={layer.id}
              type="button"
              data-layer-frame={layer.id}
              data-crossed={mixed || undefined}
              aria-label={layerName(layer, language)}
              aria-pressed={pressed}
              aria-describedby={keysId}
              onClick={(event) => {
                // Safari does not give the focus to a button that is clicked.
                event.currentTarget.focus({ preventScroll: true });
                // Enter on the chosen layer goes on to its settings.
                if (pressed && event.detail === 0) tools.openSettings();
                else tools.select(layer.id);
              }}
              onDoubleClick={() => tools.openSettings()}
              onKeyDown={(event) => onKeyDown(event, layer)}
              onPointerDown={(event) => {
                if (locked || !canPlace) return;
                // A finger that has not chosen the layer yet may only want to scroll.
                if (event.pointerType === "touch" && !pressed) return;
                start(event, layer.id, null, area.grid, lines);
              }}
              {...follow}
              className={cn(
                "pointer-events-auto absolute rounded-[3px] select-none [-webkit-touch-callout:none]",
                // White between the store and the ring of the editor, so that it is seen on a dark palette.
                "focus-visible:ring-2 focus-visible:ring-white",
                canPlace && !locked ? (moving ? "cursor-grabbing" : "cursor-grab") : "cursor-pointer",
                pressed ? "border-2 ring-2 ring-white" : mixed ? "border-2 ring-1 ring-white" : "border hover:ring-1 hover:ring-white",
                mixed ? "border-dashed border-danger" : pressed ? "border-ink" : "border-transparent hover:border-ink",
                pressed && canPlace && "touch-none",
                gesture !== null && !pressed && "invisible",
              )}
              style={{ ...styleOf(box), zIndex: depth }}
            >
              <Reach box={box} />
            </button>
          );
        })}
        {chosen === undefined || !canPlace || locked || moving ? null : (
          <Handles box={chosen.box} handles={isText(chosen.layer) ? TEXT_HANDLES : AREA_HANDLES}>
            {(handle) => ({
              onPointerDown: (event) => start(event, chosen.layer.id, handle, area.grid, lines),
              ...follow,
            })}
          </Handles>
        )}
        <div role="status">
          {chosen === undefined || crossed === undefined ? null : (
            <CrossedNotice box={around(chosen.box, crossed.box)} gridTop={area.block.top + area.top} middle={(lines.columns.at(-1) ?? 0) / 2}>
              <span className="line-clamp-2 font-medium">{copy.crossed(layerName(crossed.layer, language))}</span>
              {copy.crossedHint}
            </CrossedNotice>
          )}
        </div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {said === null ? "" : said(language)}
      </p>
    </div>,
    frame,
  );
}

// The smallest side that a finger can hit. A store that is drawn small has lower buttons than that.
const SMALLEST = 24;

// Takes the touches around a small layer. It is wider than the layer and not drawn, so the frame still fits it.
function Reach({ box }: { readonly box: Box }) {
  // It starts inside the border of the frame.
  const [x, y] = [box.width, box.height].map((side) => (side < SMALLEST ? (side - SMALLEST) / 2 - 2 : 0)) as [number, number];
  return x === 0 && y === 0 ? null : <span aria-hidden="true" className="absolute" style={{ inset: `${y}px ${x}px` }} />;
}

// The height that the notice takes with its two sentences.
const NOTICE_ROOM = 110;

// Says that the chosen text is on another one. It goes above the two texts, or below them near the top of the store.
function CrossedNotice({ box, gridTop, middle, children }: { readonly box: Box; readonly gridTop: number; readonly middle: number; readonly children: ReactNode }) {
  const below = gridTop + box.top < NOTICE_ROOM;
  return (
    <div className="absolute z-50" style={styleOf(box)}>
      <p
        data-crossed-text
        className={cn(
          "absolute flex w-60 gap-2 rounded-card border border-danger bg-surface p-2 text-xs text-fg shadow-float",
          below ? "top-full mt-3" : "bottom-full mb-3",
          box.left > middle ? "right-0" : "left-0",
        )}
      >
        <AlertIcon aria-hidden="true" className="size-4 shrink-0 text-danger-text" />
        <span>{children}</span>
      </p>
    </div>
  );
}

type PointerHandlers = Pick<
  DOMAttributes<HTMLElement>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel" | "onLostPointerCapture"
>;

// For the pointer only. A keyboard has Shift with the arrows, and the panel has a button for every direction.
function Handles({ box, handles, children }: { readonly box: Box; readonly handles: readonly Handle[]; readonly children: (handle: Handle) => PointerHandlers }) {
  const room = handles === TEXT_HANDLES ? box.width : Math.min(box.width, box.height);
  const last = handles.at(-1);
  return (
    <div aria-hidden="true" className="absolute z-50" style={styleOf(box)}>
      {handles.map((handle) => (
        <span
          key={handle}
          data-handle={handle}
          {...children(handle)}
          className={cn(
            "pointer-events-auto absolute grid size-6 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center select-none pointer-coarse:size-11",
            HANDLE_PLACE[handle],
            handle !== last && room < ROOM_FOR_HANDLES.fine && "hidden",
            handle !== last && room < ROOM_FOR_HANDLES.coarse && "pointer-coarse:hidden",
          )}
        >
          <span className="size-3 rounded-pill border-2 border-ink bg-white shadow-float pointer-coarse:size-4" />
        </span>
      ))}
    </div>
  );
}

// The columns and the rows, shown while a layer is dragged. Grey in the middle, so they are seen on any palette.
function Guides({ columns, rows }: { readonly columns: readonly number[]; readonly rows: readonly number[] }) {
  const [width, height] = [columns.at(-1) ?? 0, rows.at(-1) ?? 0];
  return (
    <svg aria-hidden="true" className="absolute top-0 left-0 overflow-visible" width={width} height={height} stroke="#808080" strokeOpacity={0.55} shapeRendering="crispEdges">
      <path d={[...columns.map((x) => `M${x} 0V${height}`), ...rows.map((y) => `M0 ${y}H${width}`)].join("")} />
    </svg>
  );
}

// The smallest box with both inside.
function around(a: Box, b: Box): Box {
  const [left, top] = [Math.min(a.left, b.left), Math.min(a.top, b.top)];
  return { left, top, width: Math.max(a.left + a.width, b.left + b.width) - left, height: Math.max(a.top + a.height, b.top + b.height) - top };
}

function styleOf({ left, top, width, height }: Box) {
  return { left, top, width, height };
}

function placeOf({ sections }: StoreSnapshot, sectionId: string, id: string): Place | undefined {
  const section = sections.find((item) => item.id === sectionId);
  return section?.type === "Composition" ? section.props.layers.find((layer) => layer.id === id)?.at : undefined;
}
