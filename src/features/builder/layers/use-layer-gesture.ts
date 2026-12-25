import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { CompositionEdit, CompositionProps, Theme } from "@/contract";
import { scrollStep } from "../drag-math";
import { applyEdits } from "../layer-edits";
import { drawLayers, layerElement } from "./draw-layers";
import type { Distance, Handle } from "./grid-lines";
import type { Motion } from "./layer-motions";
import type { LayerTools } from "./layer-tools";
import type { GridArea } from "./use-grid-area";

interface Live {
  // Made when the drag began, with the grid as it was then. Rows can grow meanwhile, and the layer must not run from the
  // pointer.
  readonly motion: Motion;
  readonly pointerId: number;
  readonly target: HTMLElement;
  readonly grid: HTMLElement;
  // How much smaller than its real size the store is drawn.
  readonly scale: number;
  readonly before: CompositionProps;
  readonly start: Distance;
  readonly scrolled: Distance;
  pointer: Distance;
  after: CompositionProps;
  edits: readonly CompositionEdit[];
  moving: boolean;
  frame: number;
}

export interface LayerGesture {
  readonly id: string;
  readonly handle: Handle | null;
  // The layers as they would be if it were let go now.
  readonly after: CompositionProps;
}

// A press that moves less than this is a click.
const THRESHOLD = 4;
const SETTLE_MS = 160;
const IN_FRONT = 20;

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
    const { motion } = now;
    if (!now.moving) {
      if (Math.hypot(by.x, by.y) < THRESHOLD) return;
      now.moving = true;
      now.frame = requestAnimationFrame(scrollAtEdges);
      tools.select(motion.id);
      setGesture({ id: motion.id, handle: motion.handle, after: now.after });
    }
    shift(now, by);
    const edits = motion.edits(by);
    const landed = applyEdits(now.before, edits, theme);
    if (!landed.ok || samePlaces(landed.props, now.after)) return;
    now.edits = edits;
    now.after = landed.props;
    // A layer that changes its size shows it at once: a text takes other lines and other letters.
    if (motion.handle !== null) drawLayers(now.grid, now.after, theme);
    setGesture({ id: motion.id, handle: motion.handle, after: now.after });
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
    const { motion, grid, before, after, edits } = now;
    const from = motion.carried.flatMap((id) => {
      const element = layerElement(grid, id);
      return element === null ? [] : [{ element, box: element.getBoundingClientRect() }];
    });
    shift(now, null);
    const done = drop && !samePlaces(after, before) && tools.change(() => edits).ok;
    // React draws the store a moment later. Until then it shows what the drag left, never the old place.
    drawLayers(grid, done ? after : before, theme);
    for (const { element, box } of from) settle(element, box);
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
    start(event: PointerEvent<HTMLElement>, motion: Motion, { grid, lines }: Pick<GridArea, "grid" | "lines">) {
      if (event.button !== 0 || live.current !== null) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const pointer = { x: event.clientX, y: event.clientY };
      live.current = {
        motion,
        pointerId: event.pointerId,
        target: event.currentTarget,
        grid,
        scale: (lines.columns.at(-1) ?? 0) / grid.offsetWidth || 1,
        before: props,
        start: pointer,
        scrolled: { x: scroller.scrollLeft, y: scroller.scrollTop },
        pointer,
        after: props,
        edits: [],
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

// A drag only changes places and what phones do on their own.
function samePlaces(a: CompositionProps, b: CompositionProps): boolean {
  const key = ({ layers }: CompositionProps) => JSON.stringify(layers.map(({ at, phone }) => [at, phone]));
  return a === b || key(a) === key(b);
}

// Takes the frame and the layers below it along with the pointer. The store can be drawn smaller than it is, and a
// distance inside it shrinks with it.
function shift({ motion, target, grid, scale }: Live, by: Distance | null) {
  if (motion.carried.length === 0) return;
  const [x, y] = by === null ? [0, 0] : [motion.sideways ? by.x : 0, by.y];
  target.style.transform = by === null ? "" : `translate(${x}px, ${y}px)`;
  for (const id of motion.carried) {
    const element = layerElement(grid, id);
    if (element === null) continue;
    element.style.transform = by === null ? "" : `translate(${x / scale}px, ${y / scale}px)`;
    // On phones it passes over its neighbours, which must not show through. The store writes its own order back.
    if (by !== null && !motion.sideways) element.style.zIndex = String(IN_FRONT + motion.carried.indexOf(id));
  }
}

// The layer glides from where it was let go to its cell.
function settle(element: HTMLElement, from: DOMRect) {
  if (typeof element.animate !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = element.getBoundingClientRect();
  const scale = to.width > 0 && element.offsetWidth > 0 ? to.width / element.offsetWidth : 1;
  const [x, y] = [(from.left - to.left) / scale, (from.top - to.top) / scale];
  element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], { duration: SETTLE_MS, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
}
