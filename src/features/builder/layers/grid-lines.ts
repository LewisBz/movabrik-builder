import type { Place } from "@/contract";

// Where the lines of the grid are on screen, and which cell a pointer means. The browser gives the size of every track,
// so a row that a long text made taller counts with its real height.

export interface GridLines {
  // Pixels on screen from the corner of the grid. One more than there are columns or rows.
  readonly columns: readonly number[];
  readonly rows: readonly number[];
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Distance {
  readonly x: number;
  readonly y: number;
}

// The edges that a handle moves, as points of the compass.
export type Handle = "w" | "e" | "s" | "nw" | "ne" | "sw" | "se";

// `tracks` is the used value of grid-template-columns or -rows, such as "96px 96px". The preview can draw the store
// smaller than it is, so the tracks are fitted to `length`, the size of the grid on screen.
export function linesOf(tracks: string, length: number): readonly number[] {
  const sizes = tracks.split(" ").map(parseFloat).filter(Number.isFinite);
  const total = sizes.reduce((sum, size) => sum + size, 0);
  let position = 0;
  return [0, ...sizes.map((size) => (position += size)).map((line) => (line / total) * length)];
}

export function boxOf({ col, row, w, h }: Place, { columns, rows }: GridLines): Box {
  const [left, top] = [lineAt(columns, col - 1), lineAt(rows, row - 1)];
  return { left, top, width: lineAt(columns, col - 1 + w) - left, height: lineAt(rows, row - 1 + h) - top };
}

// The place whose corner is nearest. It can be outside the grid: the contract decides where the layer stops.
export function movedPlace(at: Place, { columns, rows }: GridLines, by: Distance): Pick<Place, "col" | "row"> {
  return {
    col: nearestLine(columns, lineAt(columns, at.col - 1) + by.x) + 1,
    row: nearestLine(rows, lineAt(rows, at.row - 1) + by.y) + 1,
  };
}

export function resizedPlace(at: Place, { columns, rows }: GridLines, handle: Handle, by: Distance): Place {
  const span = (lines: readonly number[], start: number, length: number, distance: number, edge: "start" | "end" | null) => {
    const [from, to] = [start - 1, start - 1 + length];
    if (edge === "start") {
      const line = Math.min(to - 1, Math.max(0, nearestLine(lines, lineAt(lines, from) + distance)));
      return [line + 1, to - line] as const;
    }
    if (edge === "end") return [start, Math.max(from + 1, nearestLine(lines, lineAt(lines, to) + distance)) - from] as const;
    return [start, length] as const;
  };
  const [col, w] = span(columns, at.col, at.w, by.x, handle.endsWith("w") ? "start" : "end");
  const [row, h] = span(rows, at.row, at.h, by.y, handle.startsWith("n") ? "start" : handle.startsWith("s") ? "end" : null);
  return { col, row, w: Math.min(w, columns.length - col), h };
}

// Beyond the ends the lines go on at the distance of the smallest track, which is an empty row.
function lineAt(lines: readonly number[], index: number): number {
  const last = lines.length - 1;
  if (index < 0) return index * smallestTrack(lines);
  return index > last ? (lines[last] ?? 0) + (index - last) * smallestTrack(lines) : (lines[index] ?? 0);
}

function nearestLine(lines: readonly number[], position: number): number {
  const step = smallestTrack(lines);
  const last = lines.length - 1;
  const end = lines[last] ?? 0;
  if (step === 0) return 0;
  if (position < 0) return Math.round(position / step);
  if (position > end) return last + Math.round((position - end) / step);
  let nearest = 0;
  lines.forEach((line, index) => {
    if (Math.abs(line - position) < Math.abs((lines[nearest] ?? 0) - position)) nearest = index;
  });
  return nearest;
}

function smallestTrack(lines: readonly number[]): number {
  return lines.length < 2 ? 0 : Math.min(...lines.slice(1).map((line, index) => line - (lines[index] ?? 0)));
}
