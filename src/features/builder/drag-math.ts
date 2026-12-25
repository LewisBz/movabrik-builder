export interface Row {
  readonly top: number;
  readonly height: number;
}

export interface Range {
  readonly first: number;
  readonly last: number;
}

// The place a row takes when it is let go: it passes a neighbour once its leading edge is beyond the middle of it, so
// rows of different heights change places where the eye expects. It never leaves the range.
export function placeOf(rows: readonly Row[], from: number, offset: number, range: Range): number {
  const dragged = rows[from];
  if (dragged === undefined) return from;
  const top = dragged.top + offset;
  const bottom = top + dragged.height;
  let place = from;
  for (let index = from + 1; index <= range.last; index += 1) {
    const row = rows[index];
    if (row !== undefined && bottom > row.top + row.height / 2) place = index;
  }
  for (let index = from - 1; index >= range.first; index -= 1) {
    const row = rows[index];
    if (row !== undefined && top < row.top + row.height / 2) place = index;
  }
  return place;
}

// How far every other row steps aside to open the gap at `to`.
export function shiftOf(index: number, from: number, to: number, step: number): number {
  if (index > from && index <= to) return -step;
  if (index < from && index >= to) return step;
  return 0;
}

// Beyond the first and the last place the row follows the pointer less and less, instead of hitting a wall.
export function withFriction(offset: number, min: number, max: number): number {
  if (offset < min) return min - Math.sqrt(min - offset) * 2;
  if (offset > max) return max + Math.sqrt(offset - max) * 2;
  return offset;
}

const EDGE = 48;
const FASTEST = 12;

// How many pixels to scroll in one frame while something is dragged near the top or the bottom of what scrolls.
export function scrollStep(pointer: number, { top, bottom }: { readonly top: number; readonly bottom: number }): number {
  const over = Math.max(0, pointer - (bottom - EDGE)) - Math.max(0, top + EDGE - pointer);
  return Math.sign(over) * Math.min(FASTEST, Math.abs(over) / 4);
}
