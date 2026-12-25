import type { Box } from "./grid-lines";

// The words of a layer as they are on screen: a box around the letters of each line, and a single one for a button or a
// badge.
export interface Words {
  readonly id: string;
  readonly lines: readonly Box[];
}

// Lines of the same text leave a tenth of their size between their letters. With less than that, two texts touch.
const GAP = 0.09;

// Which texts are on top of each other, both ways. The rules of the store keep a text readable on a picture, on a shape
// and on a phone. Only the owner can say where two texts go on a wide screen, so there they are told.
export function crossedTexts(all: readonly Words[]): ReadonlyMap<string, string> {
  const crossed = new Map<string, string>();
  all.forEach((one, index) => {
    for (const other of all.slice(index + 1)) {
      if (!one.lines.some((line) => other.lines.some((against) => cross(line, against)))) continue;
      if (!crossed.has(one.id)) crossed.set(one.id, other.id);
      if (!crossed.has(other.id)) crossed.set(other.id, one.id);
    }
  });
  return crossed;
}

function cross(a: Box, b: Box): boolean {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return width > 0 && height > -GAP * Math.min(a.height, b.height);
}

// Reads them from the grid. `offsetLeft` and `offsetTop` leave out the glide of a layer that was just let go, so this is
// where it will be.
export function wordsOn(grid: HTMLElement, ids: readonly string[]): readonly Words[] {
  return ids.flatMap((id) => {
    const element = grid.querySelector<HTMLElement>(`[data-layer="${id}"]`);
    if (element === null || element.offsetWidth === 0) return [];
    const box = element.getBoundingClientRect();
    const scale = box.width / element.offsetWidth;
    const { fontSize, paddingLeft } = getComputedStyle(element);
    // A button or a badge has a ground of its own, and that covers as much as its words.
    const lines = paddingLeft === "0px" ? linesOfText(element) : [box];
    // Each font leaves its own room above and below the letters. They are about as tall as the size of the text.
    const letters = paddingLeft === "0px" ? parseFloat(fontSize) : box.height / scale;
    return [
      {
        id,
        lines: lines.map((line) => ({
          left: element.offsetLeft + (line.left - box.left) / scale,
          top: element.offsetTop + ((line.top + line.bottom) / 2 - box.top) / scale - letters / 2,
          width: line.width / scale,
          height: letters,
        })),
      },
    ];
  });
}

function linesOfText(element: HTMLElement): readonly DOMRect[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  return Array.from(range.getClientRects());
}
