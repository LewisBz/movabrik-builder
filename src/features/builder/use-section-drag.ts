import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { placeOf, shiftOf, withFriction, type Range, type Row } from "./drag-math";

interface Live {
  readonly id: string;
  readonly from: number;
  readonly pointerId: number;
  readonly handle: HTMLElement;
  readonly startY: number;
  readonly rows: readonly Row[];
  readonly scroller: HTMLElement | null;
  readonly startScroll: number;
  pointerY: number;
  to: number;
  frame: number;
}

export interface SectionDrag {
  readonly draggedId: string | null;
  readonly row: (id: string) => (element: HTMLElement | null) => void;
  readonly styleOf: (index: number) => CSSProperties | undefined;
  readonly handle: (id: string) => {
    readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    readonly onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
    readonly onLostPointerCapture: (event: PointerEvent<HTMLElement>) => void;
  };
}

const SETTLE_MS = 180;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const EDGE = 48;

// Dragging a row of a vertical list with the pointer, mouse or finger. The row follows the pointer without a render;
// React only hears about it when the place it would take changes. Arrows remain the way to do it with a keyboard.
export function useSectionDrag({
  ids,
  range,
  enabled,
  onDrop,
}: {
  readonly ids: readonly string[];
  // The places a row can take.
  readonly range: Range;
  readonly enabled: boolean;
  readonly onDrop: (id: string, to: number) => void;
}): SectionDrag {
  const elements = useRef(new Map<string, HTMLElement>());
  const live = useRef<Live | null>(null);
  const [drag, setDrag] = useState<{ readonly id: string; readonly from: number; readonly to: number; readonly step: number } | null>(null);
  // Where every row was on screen just before the list changed, so each one can travel from there.
  const before = useRef<ReadonlyMap<string, number> | null>(null);

  function follow() {
    const now = live.current;
    if (now === null) return;
    const scrolled = (now.scroller?.scrollTop ?? 0) - now.startScroll;
    const [first, last, own] = [now.rows[range.first], now.rows[range.last], now.rows[now.from]];
    if (first === undefined || last === undefined || own === undefined) return;
    const offset = now.pointerY - now.startY + scrolled;
    const shown = withFriction(offset, first.top - own.top, last.top + last.height - own.top - own.height);
    const element = elements.current.get(now.id);
    if (element !== undefined) element.style.transform = `translateY(${shown}px)`;
    const to = placeOf(now.rows, now.from, offset, range);
    if (to !== now.to) {
      now.to = to;
      setDrag((current) => (current === null ? null : { ...current, to }));
    }
  }

  // Near the top or the bottom of the panel the list scrolls by itself.
  function scrollAtEdges() {
    const now = live.current;
    if (now === null) return;
    if (now.scroller !== null) {
      const area = now.scroller.getBoundingClientRect();
      const over = Math.max(0, now.pointerY - (area.bottom - EDGE)) - Math.max(0, area.top + EDGE - now.pointerY);
      if (over !== 0) {
        now.scroller.scrollTop += Math.sign(over) * Math.min(12, Math.abs(over) / 4);
        follow();
      }
    }
    now.frame = requestAnimationFrame(scrollAtEdges);
  }

  function end(drop: boolean) {
    const now = live.current;
    if (now === null) return;
    live.current = null;
    cancelAnimationFrame(now.frame);
    if (now.handle.hasPointerCapture(now.pointerId)) now.handle.releasePointerCapture(now.pointerId);
    before.current = new Map(Array.from(elements.current, ([id, element]) => [id, element.getBoundingClientRect().top]));
    setDrag(null);
    if (drop && now.to !== now.from) onDrop(now.id, now.to);
  }

  // Only the finger that took the row can let it go.
  function letGo(event: PointerEvent<HTMLElement>, drop: boolean) {
    if (live.current?.pointerId === event.pointerId) end(drop);
  }

  // The rows are already in their new places here, so each one starts where it was and moves to where it belongs.
  useLayoutEffect(() => {
    const was = before.current;
    if (was === null || drag !== null) return;
    before.current = null;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? true;
    for (const [id, element] of elements.current) {
      element.style.transform = "";
      const top = was.get(id);
      if (still || top === undefined || typeof element.animate !== "function") continue;
      const distance = top - element.getBoundingClientRect().top;
      if (Math.abs(distance) < 1) continue;
      element.animate([{ transform: `translateY(${distance}px)` }, { transform: "none" }], { duration: SETTLE_MS, easing: EASE });
    }
  });

  const dragging = drag !== null;
  const cancel = useRef(() => {});
  useEffect(() => {
    cancel.current = () => end(false);
  });
  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      cancel.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dragging]);
  useEffect(
    () => () => {
      if (live.current !== null) cancelAnimationFrame(live.current.frame);
      live.current = null;
    },
    [],
  );

  return {
    draggedId: drag?.id ?? null,
    row: (id) => (element) => {
      if (element === null) elements.current.delete(id);
      else elements.current.set(id, element);
    },
    styleOf: (index) => {
      if (drag === null || index === drag.from) return undefined;
      return { transform: `translateY(${shiftOf(index, drag.from, drag.to, drag.step)}px)`, transition: `transform 160ms ${EASE}` };
    },
    handle: (id) => ({
      onPointerDown: (event) => {
        // A second finger must not take the row from the first.
        if (!enabled || event.button !== 0 || live.current !== null) return;
        const from = ids.indexOf(id);
        const rows = ids.map((key) => elements.current.get(key)?.getBoundingClientRect() ?? new DOMRect());
        const own = rows[from];
        if (own === undefined || from < range.first || from > range.last) return;
        const next = rows[from + 1] ?? rows[from - 1];
        const gap = next === undefined ? 0 : Math.max(0, next.top > own.top ? next.top - own.bottom : own.top - next.bottom);
        const scroller = scrollerOf(event.currentTarget);
        event.currentTarget.setPointerCapture(event.pointerId);
        live.current = {
          id,
          from,
          pointerId: event.pointerId,
          handle: event.currentTarget,
          startY: event.clientY,
          rows,
          scroller,
          startScroll: scroller?.scrollTop ?? 0,
          pointerY: event.clientY,
          to: from,
          frame: requestAnimationFrame(scrollAtEdges),
        };
        setDrag({ id, from, to: from, step: own.height + gap });
      },
      onPointerMove: (event) => {
        if (live.current?.pointerId !== event.pointerId) return;
        live.current.pointerY = event.clientY;
        follow();
      },
      onPointerUp: (event) => letGo(event, true),
      onPointerCancel: (event) => letGo(event, false),
      onLostPointerCapture: (event) => letGo(event, false),
    }),
  };
}

function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    if (/(auto|scroll)/.test(window.getComputedStyle(parent).overflowY)) return parent;
  }
  return null;
}
