import { COMPOSITION_ROWS, type CompositionProps, type Layer, type Place } from "@/contract";
import { isArea } from "./layout";

// The space that stays free between two layers, when there was any.
const GAP = 1;

const lastRow = ({ row, h }: Place) => row + h - 1;
const sharesColumns = (a: Place, b: Place) => a.col < b.col + b.w && b.col < a.col + a.w;
const holds = (ground: Place, at: Place) =>
  ground.col <= at.col && ground.col + ground.w >= at.col + at.w && ground.row <= at.row && lastRow(ground) >= lastRow(at);

// A layer that grew down may reach the ones below it. They go down just enough, in the same order, and the picture or the
// shape that they are on grows with them. Null when the block has no more rows to give.
export function makeRoom(before: CompositionProps, after: CompositionProps, id: string): CompositionProps | null {
  const was = before.layers.find((layer) => layer.id === id)?.at;
  const is = after.layers.find((layer) => layer.id === id)?.at;
  if (was === undefined || is === undefined || lastRow(is) <= lastRow(was)) return after;

  // Whatever is below it, or below something that moves.
  const moving: Place[] = [is];
  const below = after.layers
    .filter((layer) => layer.id !== id && layer.at.row > lastRow(was))
    .sort((a, b) => a.at.row - b.at.row)
    .filter(({ at }) => moving.some((place) => sharesColumns(place, at)) && moving.push(at) > 0);
  const [first] = below;
  const by = first === undefined ? 0 : Math.max(0, lastRow(is) + 1 + Math.min(GAP, first.at.row - lastRow(was) - 1) - first.at.row);
  const pushed = new Set(below.map((layer) => layer.id));

  const placed = after.layers.map((layer) => (pushed.has(layer.id) ? withRows(layer, layer.at.row + by, layer.at.h) : layer));
  const layers = placed.map((layer) => {
    if (layer.id === id || pushed.has(layer.id) || !isArea(layer) || !holds(layer.at, was)) return layer;
    const onIt = before.layers.filter((item) => item.id !== layer.id && holds(layer.at, item.at));
    const names = new Set(onIt.map((item) => item.id));
    const free = lastRow(layer.at) - Math.max(...onIt.map((item) => lastRow(item.at)));
    const end = Math.max(...placed.filter((item) => names.has(item.id)).map((item) => lastRow(item.at))) + Math.min(GAP, free);
    return withRows(layer, layer.at.row, Math.max(layer.at.h, end - layer.at.row + 1));
  });

  const free = before.rows - Math.max(...before.layers.map(({ at }) => lastRow(at)));
  const rows = Math.max(after.rows, Math.max(...layers.map(({ at }) => lastRow(at))) + Math.min(GAP, free));
  return rows > COMPOSITION_ROWS.max ? null : { ...after, rows, layers };
}

function withRows(layer: Layer, row: number, h: number): Layer {
  return { ...layer, at: { ...layer.at, row, h } };
}
