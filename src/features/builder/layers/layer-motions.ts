import type { CompositionEdit, CompositionProps } from "@/contract";
import { familyOnPhone, moveOnPhone, resizeOnPhone, siblingsOnPhone } from "@/features/blocks/composition/phone-order";
import { placeOf } from "../drag-math";
import { movedPlace, resizedPlace, type Box, type Distance, type GridLines, type Handle } from "./grid-lines";

// What a drag means. The gesture knows about pointers, and this about the two designs: on wide screens a layer goes to a
// cell of the grid, and on phones it takes another place in the column.
export interface Motion {
  readonly id: string;
  // Null while the whole layer moves.
  readonly handle: Handle | null;
  // The layers that follow the pointer. None while a size changes.
  readonly carried: readonly string[];
  readonly sideways: boolean;
  // The changes for a pointer that went this far, counted from the layers as they were at the start.
  readonly edits: (by: Distance) => readonly CompositionEdit[];
}

export function wideMotion({ layers }: CompositionProps, id: string, handle: Handle | null, lines: GridLines): Motion {
  const at = layers.find((layer) => layer.id === id)?.at;
  return {
    id,
    handle,
    carried: handle === null ? [id] : [],
    sideways: true,
    edits(by) {
      if (at === undefined) return [];
      return [handle === null ? { op: "moveLayer", id, ...movedPlace(at, lines, by) } : { op: "resizeLayer", id, at: resizedPlace(at, lines, handle, by) }];
    },
  };
}

// `boxes` is where every layer is on screen.
export function phoneMotion(props: CompositionProps, id: string, handle: Handle | null, boxes: ReadonlyMap<string, Box>): Motion {
  const own = boxes.get(id);
  const siblings = siblingsOnPhone(props, id);
  const rows = siblings.map((sibling) => boxes.get(sibling) ?? { top: 0, height: 0 });
  const from = siblings.indexOf(id);
  // The pointer moves much more often than the place changes.
  const known = new Map<number, readonly CompositionEdit[]>();
  const once = (value: number, work: (value: number) => readonly CompositionEdit[]) => {
    const edits = known.get(value) ?? work(value);
    known.set(value, edits);
    return edits;
  };
  return {
    id,
    handle,
    carried: handle === null ? familyOnPhone(props, id) : [],
    sideways: false,
    edits(by) {
      if (own === undefined || from === -1) return [];
      if (handle !== null) return once(Math.round((10 * (own.height + by.y)) / own.width), (height) => resizeOnPhone(props, id, height));
      return once(placeOf(rows, from, by.y, { first: 0, last: rows.length - 1 }), (to) => moveOnPhone(props, id, to));
    },
  };
}

// Where the line goes that shows the new place of a layer among its siblings: in the middle of the gap that opens there.
// Null while it stays where it was.
export function landingLine(props: CompositionProps, after: CompositionProps, id: string, boxes: ReadonlyMap<string, Box>): Box | null {
  const siblings = siblingsOnPhone(props, id);
  const [from, to] = [siblings.indexOf(id), siblingsOnPhone(after, id).indexOf(id)];
  const own = boxes.get(id);
  if (from === to || own === undefined) return null;
  const [above, below] = (to > from ? [to, to + 1] : [to - 1, to]).map((index) => boxes.get(siblings[index] ?? "")) as [Box | undefined, Box | undefined];
  const edges = [...(above === undefined ? [] : [above.top + above.height]), ...(below === undefined ? [] : [below.top])];
  return { left: own.left, top: edges.reduce((sum, edge) => sum + edge, 0) / edges.length, width: own.width, height: 0 };
}
