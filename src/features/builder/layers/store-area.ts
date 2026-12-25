import type { Box } from "./grid-lines";

// Where a part of the store is inside the frame that shows it, in pixels on screen and with what is scrolled counted.
// The frame draws the store smaller with `zoom`, and browsers from before 2024 report the parts of a zoomed element in
// its own pixels. What surrounds the store is not zoomed, so its height tells which kind of pixels these are.
export function areaInFrame(frame: HTMLElement, part: Element): Box | null {
  const store = frame.querySelector<HTMLElement>("[data-store-canvas]");
  const holder = store?.parentElement;
  if (!store || !holder) return null;
  const [outer, around, whole, box] = [frame, holder, store, part].map((element) => element.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect, DOMRect];
  const ratio = whole.height > 0 ? around.height / whole.height : 1;
  return {
    left: around.left - outer.left - frame.clientLeft + frame.scrollLeft + (box.left - whole.left) * ratio,
    top: around.top - outer.top - frame.clientTop + frame.scrollTop + (box.top - whole.top) * ratio,
    width: box.width * ratio,
    height: box.height * ratio,
  };
}

// The same for a pointer.
export function pointInFrame(frame: HTMLElement, { clientX, clientY }: { readonly clientX: number; readonly clientY: number }) {
  const outer = frame.getBoundingClientRect();
  return { x: clientX - outer.left - frame.clientLeft + frame.scrollLeft, y: clientY - outer.top - frame.clientTop + frame.scrollTop };
}

export function contains(box: Box | null, { x, y }: { readonly x: number; readonly y: number }): boolean {
  return box !== null && x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height;
}
