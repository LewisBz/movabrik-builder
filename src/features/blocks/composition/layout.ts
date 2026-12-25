import { GRID_COLUMNS, isLayerVisible, type CompositionProps, type GroundColor, type Layer, type LayerOf, type Place } from "@/contract";

// Where every layer goes, on wide screens and on phones, and what lies below it. The owner draws only the wide design;
// the one for phones comes from it with the rules below. It is a pure function that runs while the page is rendered, so
// the store needs no layout script and nothing jumps.

// mixed: a picture, or colours that no single text colour can be read on.
export type Ground = GroundColor | "mixed";

export interface Spot {
  readonly at: Place;
  readonly ground: Ground;
}

export interface PlacedLayer {
  readonly layer: Layer;
  // Place in the stack: a higher one is in front.
  readonly depth: number;
  readonly wide: Spot | null;
  readonly phone: Spot | null;
  // Other layers sit on this one.
  readonly carries: boolean;
}

export interface CompositionLayout {
  // In reading order. Only layers that show somewhere.
  readonly layers: readonly PlacedLayer[];
  // Height of each row of the grid for phones.
  readonly phoneRows: readonly string[];
}

export type Area = LayerOf<"image" | "shape">;

interface Node {
  readonly layer: Layer;
  readonly children: readonly Node[];
}

export function layoutComposition({ layers, background }: CompositionProps): CompositionLayout {
  const wide = layers.filter((layer) => isLayerVisible(layer, "wide"));
  const phone = placeOnPhone(nestOnPhone(layers), background);
  const everywhere = nest(layers.filter((layer) => isLayerVisible(layer, "wide") || isLayerVisible(layer, "phone")));

  return {
    phoneRows: phone.rows,
    layers: flatten(everywhere)
      .map(({ layer, children }) => ({
        layer,
        depth: layers.indexOf(layer),
        wide: wide.includes(layer) ? { at: layer.at, ground: groundBelow(layer, wide, background) } : null,
        phone: phone.spots.get(layer) ?? null,
        carries: children.length > 0,
      }))
      .filter((placed) => placed.wide !== null || placed.phone !== null),
  };
}

// A layer on phones, with the ones that go inside it, from top to bottom.
export interface PhoneNode {
  readonly id: string;
  readonly children: readonly PhoneNode[];
}

export function phoneTree({ layers }: CompositionProps): readonly PhoneNode[] {
  const shown = (nodes: readonly Node[]): readonly PhoneNode[] =>
    nodes.filter(isShownOnPhone).map(({ layer, children }) => ({ id: layer.id, children: shown(children) }));
  return shown(nestOnPhone(layers));
}

// --- What sits on what -------------------------------------------------------------------------------------------

// A layer belongs to the picture or shape right below it when at least half of it lies there. On phones they stay
// together, so a title does not leave its photo. A picture never belongs to another picture: it would cover it.
function nest(layers: readonly Layer[]): readonly Node[] {
  const holders = new Map(layers.map((layer, index) => [layer, layers.slice(0, index).findLast((below) => holds(below, layer))]));
  const position = new Map([...layers].sort(byPlace).map((layer, index) => [layer, index + 1]));
  // The owner's order wins over the calculated one, also when both give the same number.
  const orderOf = (layer: Layer) => (layer.phone?.order === undefined ? (position.get(layer) ?? 0) + 0.5 : layer.phone.order);
  const childrenOf = (holder: Layer | undefined): readonly Node[] =>
    layers
      .filter((layer) => holders.get(layer) === holder)
      .sort((a, b) => orderOf(a) - orderOf(b) || byPlace(a, b))
      .map((layer) => ({ layer, children: childrenOf(layer) }));
  return childrenOf(undefined);
}

function nestOnPhone(layers: readonly Layer[]): readonly Node[] {
  return nest(layers.filter((layer) => isLayerVisible(layer, "phone")));
}

function holds(below: Layer, layer: Layer): boolean {
  if (!isArea(below) || (below.kind === "image" && layer.kind === "image")) return false;
  return overlap(below.at, layer.at) * 2 >= layer.at.w * layer.at.h;
}

function byPlace(a: Layer, b: Layer): number {
  return a.at.row - b.at.row || a.at.col - b.at.col;
}

function flatten(nodes: readonly Node[]): readonly Node[] {
  return nodes.flatMap((node) => [node, ...flatten(node.children)]);
}

export function isArea(layer: Layer): layer is Area {
  return layer.kind === "image" || layer.kind === "shape";
}

// --- Phones ------------------------------------------------------------------------------------------------------

const ROOT_GAP = "1.25rem";
const EDGE_GAP = 1.25;
const INNER_GAP = 0.75;
// The content is 90 hundredths of the block wide, so a tenth of the width of one column is this many of them.
const TENTH_OF_COLUMN = 90 / GRID_COLUMNS / 10;
// On wide screens a column is about 96 px and a row 36 px.
const ROW_TO_COLUMN = 36 / 96;
const AUTOMATIC_HEIGHT = { min: 6, max: 12 };

// One column, one layer after another. A picture or shape that holds others is as tall as in the design, or as tall as
// they need, and they go inside it in the same way. Two layers never share a row, so a text cannot cover another.
function placeOnPhone(roots: readonly Node[], background: GroundColor) {
  const rows: string[] = [];
  const spots = new Map<Layer, Spot>();

  const put = ({ layer, children }: Node, col: number, w: number, ground: Ground, minimum: number): void => {
    const row = rows.length + 1;
    if (!isArea(layer)) {
      rows.push(minimum > 0 ? `minmax(${cqi(minimum)}, auto)` : "auto");
      spots.set(layer, { at: { col, row, w, h: 1 }, ground });
      return;
    }
    const height = heightOnPhone(layer) * w * TENTH_OF_COLUMN;
    if (children.length === 0) {
      rows.push(cqi(height));
    } else {
      const perRow = height / layer.at.h;
      const inside: Ground = layer.kind === "image" ? "mixed" : layer.color;
      const [innerCol, innerWidth] = w > 4 ? [col + 1, w - 2] : [col, w];
      let reached = layer.at.row;
      children.filter(isShownOnPhone).forEach((child, index) => {
        const { at } = child.layer;
        rows.push(gap(index === 0 ? EDGE_GAP : INNER_GAP, (at.row - reached) * perRow));
        put(child, innerCol, innerWidth, inside, at.h * perRow);
        reached = Math.max(reached, at.row + at.h);
      });
      rows.push(gap(EDGE_GAP, (layer.at.row + layer.at.h - reached) * perRow));
    }
    spots.set(layer, { at: { col, row, w, h: rows.length - row + 1 }, ground });
  };

  roots.filter(isShownOnPhone).forEach((node, index) => {
    if (index > 0) rows.push(ROOT_GAP);
    put(node, 1, GRID_COLUMNS, background, 0);
  });
  return { rows, spots };
}

// A shape with nothing on it is decoration for the wide design. It stays when the owner set it up for phones.
function isShownOnPhone({ layer, children }: Node): boolean {
  return layer.kind !== "shape" || children.length > 0 || layer.phone !== undefined;
}

// In tenths of the width: the proportions of the design, within what is comfortable on a phone.
export function heightOnPhone({ at, phone }: Area): number {
  const automatic = Math.round((10 * at.h * ROW_TO_COLUMN) / at.w);
  return phone?.height ?? Math.min(AUTOMATIC_HEIGHT.max, Math.max(AUTOMATIC_HEIGHT.min, automatic));
}

function gap(minimumRem: number, height: number): string {
  return height > 0 ? `max(${minimumRem}rem, ${cqi(height)})` : `${minimumRem}rem`;
}

function cqi(value: number): string {
  return `${Number(value.toFixed(2))}cqi`;
}

// --- What lies below a layer ---------------------------------------------------------------------------------------

function groundBelow(layer: Layer, visible: readonly Layer[], background: GroundColor): Ground {
  const found = new Set<GroundColor>();
  for (const below of visible.slice(0, visible.indexOf(layer)).reverse()) {
    if (!isArea(below) || overlap(below.at, layer.at) === 0) continue;
    if (below.kind === "image") return "mixed";
    found.add(below.color);
    if (covers(below, layer.at)) return single(found);
  }
  return single(found.add(background));
}

function single(colours: ReadonlySet<GroundColor>): Ground {
  const [first, ...others] = colours;
  if (first !== undefined && others.length === 0) return first;
  // Every text colour is readable on both of these.
  return colours.has("primary") ? "mixed" : "background";
}

function covers({ at, form }: LayerOf<"shape">, target: Place): boolean {
  if (overlap(at, target) < target.w * target.h) return false;
  if (form === "box") return true;
  // An ellipse covers a rectangle when the four corners are inside it.
  const corner = (edge: number, start: number, length: number) => ((edge - start - length / 2) / (length / 2)) ** 2;
  const x = Math.max(corner(target.col, at.col, at.w), corner(target.col + target.w, at.col, at.w));
  const y = Math.max(corner(target.row, at.row, at.h), corner(target.row + target.h, at.row, at.h));
  return x + y <= 1;
}

// Cells that two places share.
function overlap(a: Place, b: Place): number {
  const columns = Math.min(a.col + a.w, b.col + b.w) - Math.max(a.col, b.col);
  const rows = Math.min(a.row + a.h, b.row + b.h) - Math.max(a.row, b.row);
  return Math.max(0, columns) * Math.max(0, rows);
}
