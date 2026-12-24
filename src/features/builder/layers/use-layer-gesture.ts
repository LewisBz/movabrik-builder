import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { CompositionEdit, CompositionProps, Place, Theme } from "@/contract";
import { scrollStep } from "../drag-math";
import { applyEdit } from "../layer-edits";
import { drawLayers, layerElement } from "./draw-layers";
import { movedPlace, resizedPlace, type GridLines, type Handle } from "./grid-lines";
import type { LayerTools } from "./layer-tools";

interface Live {
  readonly id: string;
  // Null while the whole layer moves.
  readonly handle: Handle | null;
  readonly pointerId: number;
  readonly target: HTMLElement;
  readonly grid: HTMLElement;
  // The grid as it was when the drag began. Rows can grow meanwhile, and the layer must not run from the pointer.
  readonly lines: GridLines;
  readonly before: CompositionProps;
  readonly at: Place;
  readonly start: { readonly x: number; readonly y: number };
  readonly scrolled: { readonly x: number; readonly y: number };
  pointer: { x: number; y: number };
  after: CompositionProps;
  to: Place;
  moving: boolean;
  frame: number;
}

export interface LayerGesture {
  readonly id: string;
  readonly handle: Handle | null;
  readonly to: Place;
}

// A press that moves less than this is a click.
const THRESHOLD = 4;
const SETTLE_MS = 160;

// Moving or resizing a layer with a mouse, a finger or a pen. The layer follows the pointer without a render: React hears
// about it when the place where it would land changes, and the store when it is let go. Escape puts everything back.
export function useLayerGesture({
  scroller,
  props,
  theme,
  tools,
}: {
  readonly scroller: HTMLElement;
  // The layers as they are on screen.
  readonly props: CompositionProps;
  readonly theme: Theme;
  readonly tools: LayerTools;
}) {
  const live = useRef<Live | null>(null);
  const [gesture, setGesture] = useState<LayerGesture | null>(null);

  function follow() {
    const now = live.current;
    if (now === null) return;
    const by = {
      x: now.pointer.x - now.start.x + scroller.scrollLeft - now.scrolled.x,
      y: now.pointer.y - now.start.y + scroller.scrollTop - now.scrolled.y,
    };
    if (!now.moving) {
      if (Math.hypot(by.x, by.y) < THRESHOLD) return;
      now.moving = true;
      now.frame = requestAnimationFrame(scrollAtEdges);
      tools.select(now.id);
      setGesture({ id: now.id, handle: now.handle, to: now.at });
    }
    if (now.handle === null) shift(now, by);
    const landed = applyEdit(now.before, editOf(now, by), theme);
    const to = landed.ok ? landed.props.layers.find(({ id }) => id === now.id)?.at : undefined;
    if (!landed.ok || to === undefined || samePlace(to, now.to)) return;
    now.to = to;
    now.after = landed.props;
    // A layer that changes its size shows it at once: a text takes other lines and other letters.
    if (now.handle !== null) drawLayers(now.grid, now.after, theme);
    setGesture({ id: now.id, handle: now.handle, to });
  }

  function scrollAtEdges() {
    const now = live.current;
    if (now === null) return;
    const step = scrollStep(now.pointer.y, scroller.getBoundingClientRect());
    if (step !== 0) {
      scroller.scrollBy(0, step);
      follow();
    }
    now.frame = requestAnimationFrame(scrollAtEdges);
  }

  // The browser lets the pointer go by itself when the button goes up. After Escape it stays held until then: let go here,
  // that release would count as a click on whatever is below and open another section.
  function end(drop: boolean) {
    const now = live.current;
    if (now === null) return;
    live.current = null;
    cancelAnimationFrame(now.frame);
    if (!now.moving) return;
    const { id, to, handle, grid } = now;
    const element = layerElement(grid, id);
    const from = element?.getBoundingClientRect();
    shift(now, null);
    const changed = drop && !samePlace(to, now.at);
    const done = changed && (handle === null ? tools.move(id, () => to) : tools.resize(id, () => to)).ok;
    // React draws the store a moment later. Until then it shows what the drag left, never the old place.
    drawLayers(grid, done ? now.after : now.before, theme);
    if (element !== null && from !== undefined && handle === null) settle(element, from);
    setGesture(null);
  }

  const cancel = useRef(() => {});
  useEffect(() => {
    cancel.current = () => end(false);
  });
  const active = gesture !== null;
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      event.preventDefault();
      cancel.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);
  useEffect(
    () => () => {
      if (live.current !== null) cancelAnimationFrame(live.current.frame);
      live.current = null;
    },
    [],
  );

  // Only the finger that took the layer can let it go.
  const letGo = (event: PointerEvent<HTMLElement>, drop: boolean) => {
    if (live.current?.pointerId === event.pointerId) end(drop);
  };

  return {
    gesture,
    start(event: PointerEvent<HTMLElement>, id: string, handle: Handle | null, grid: HTMLElement, lines: GridLines) {
      const at = props.layers.find((layer) => layer.id === id)?.at;
      if (event.button !== 0 || live.current !== null || at === undefined) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const pointer = { x: event.clientX, y: event.clientY };
      live.current = {
        id,
        handle,
        pointerId: event.pointerId,
        target: event.currentTarget,
        grid,
        lines,
        before: props,
        at,
        start: pointer,
        scrolled: { x: scroller.scrollLeft, y: scroller.scrollTop },
        pointer,
        after: props,
        to: at,
        moving: false,
        frame: 0,
      };
    },
    follow: {
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (live.current?.pointerId !== event.pointerId) return;
        live.current.pointer = { x: event.clientX, y: event.clientY };
        follow();
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => letGo(event, true),
      onPointerCancel: (event: PointerEvent<HTMLElement>) => letGo(event, false),
      onLostPointerCapture: (event: PointerEvent<HTMLElement>) => letGo(event, false),
    },
  };
}

function editOf({ id, handle, at, lines }: Live, by: { readonly x: number; readonly y: number }): CompositionEdit {
  return handle === null ? { op: "moveLayer", id, ...movedPlace(at, lines, by) } : { op: "resizeLayer", id, at: resizedPlace(at, lines, handle, by) };
}

function samePlace(a: Place, b: Place): boolean {
  return a.col === b.col && a.row === b.row && a.w === b.w && a.h === b.h;
}

// Takes the frame and the layer below it along with the pointer. The store can be drawn smaller than it is, and a
// distance inside it shrinks with it.
function shift({ target, grid, id, lines }: Live, by: { readonly x: number; readonly y: number } | null) {
  target.style.transform = by === null ? "" : `translate(${by.x}px, ${by.y}px)`;
  const element = layerElement(grid, id);
  if (element === null) return;
  const scale = (lines.columns.at(-1) ?? 0) / grid.offsetWidth || 1;
  element.style.transform = by === null ? "" : `translate(${by.x / scale}px, ${by.y / scale}px)`;
}

// The layer glides from where it was let go to its cell.
function settle(element: HTMLElement, from: DOMRect) {
  if (typeof element.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = element.getBoundingClientRect();
  const scale = to.width > 0 && element.offsetWidth > 0 ? to.width / element.offsetWidth : 1;
  const [x, y] = [(from.left - to.left) / scale, (from.top - to.top) / scale];
  element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: SETTLE_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
}
