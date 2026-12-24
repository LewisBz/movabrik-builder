import { useLayoutEffect, useState } from "react";
import { linesOf, type Box, type GridLines } from "./grid-lines";
import { areaInFrame } from "./store-area";

export interface GridArea {
  readonly grid: HTMLElement;
  readonly block: Box;
  // The corner of the grid inside the block.
  readonly left: number;
  readonly top: number;
  readonly lines: GridLines;
  // Layers that the store has drawn. A button is missing when the store has no products to lead to.
  readonly drawn: ReadonlySet<string>;
}

const NOWHERE: Box = { left: 0, top: 0, width: 0, height: 0 };

// Where the grid of a section is on screen. It is read again when the store is drawn again (`version`) and when anything
// in it changes its size: a font that arrives, a text that grows, the window.
export function useGridArea(frame: HTMLElement, sectionId: string, version: unknown): GridArea | null {
  const [area, setArea] = useState<GridArea | null>(null);

  // An observer also reports once when it starts, after the layout and before the browser paints.
  useLayoutEffect(() => {
    const store = frame.querySelector("[data-store-canvas]");
    if (store === null) return;
    const observer = new ResizeObserver(() => {
      setArea((known) => {
        const now = read(frame, sectionId);
        return known !== null && now !== null && known.grid === now.grid && keyOf(known) === keyOf(now) ? known : now;
      });
    });
    observer.observe(frame);
    observer.observe(store);
    return () => observer.disconnect();
  }, [frame, sectionId, version]);

  return area;
}

function read(frame: HTMLElement, sectionId: string): GridArea | null {
  const section = frame.querySelector(`[data-block][id="${sectionId}"]`);
  const grid = section?.querySelector<HTMLElement>("[data-layer-grid]");
  if (!section || !grid) return null;
  const block = areaInFrame(frame, section) ?? NOWHERE;
  const box = areaInFrame(frame, grid) ?? NOWHERE;
  const { gridTemplateColumns, gridTemplateRows } = getComputedStyle(grid);
  return {
    grid,
    block,
    left: box.left - block.left,
    top: box.top - block.top,
    lines: { columns: linesOf(gridTemplateColumns, box.width), rows: linesOf(gridTemplateRows, box.height) },
    drawn: new Set(Array.from(grid.querySelectorAll<HTMLElement>("[data-layer]"), (element) => element.dataset.layer ?? "")),
  };
}

function keyOf({ block, left, top, lines, drawn }: GridArea): string {
  return JSON.stringify([block, left, top, lines, [...drawn]]);
}
