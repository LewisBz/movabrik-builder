import { MAX_LAYERS, PHONE_HEIGHTS, TEXT_SIZES, editComposition, type CompositionEdit, type CompositionProps, type Layer } from "@/contract";
import { heightOnPhone, isArea, phoneTree, type PhoneNode } from "./layout";

// The changes for phones, worked out from what the owner sees there. A change is only written where it is needed: what
// goes back to where it was becomes automatic again, and follows the design for wide screens as before.

// The layers that a layer can change places with, itself included, from top to bottom. What sits on a picture stays on it.
export function siblingsOnPhone(props: CompositionProps, id: string): readonly string[] {
  const find = (nodes: readonly PhoneNode[]): readonly PhoneNode[] | undefined =>
    nodes.some((node) => node.id === id) ? nodes : nodes.map(({ children }) => find(children)).find((found) => found !== undefined);
  return (find(phoneTree(props)) ?? []).map((node) => node.id);
}

// A layer and everything that goes with it when it moves.
export function familyOnPhone(props: CompositionProps, id: string): readonly string[] {
  const all = (nodes: readonly PhoneNode[]): readonly PhoneNode[] => nodes.flatMap((node) => [node, ...all(node.children)]);
  const own = all(phoneTree(props)).find((node) => node.id === id);
  return own === undefined ? [] : all([own]).map((node) => node.id);
}

export function isShownOnPhone(props: CompositionProps, id: string): boolean {
  return siblingsOnPhone(props, id).length > 0;
}

// Puts a layer in another place among its siblings. The first place is 0. Usually one layer changes; when there is no
// number free between its new neighbours, all of them get one.
export function moveOnPhone(props: CompositionProps, id: string, to: number): readonly CompositionEdit[] {
  const now = siblingsOnPhone(props, id);
  const from = now.indexOf(id);
  const place = Math.min(now.length - 1, Math.max(0, to));
  if (from === -1 || place === from) return [];
  const others = now.filter((item) => item !== id);
  const wanted = [...others.slice(0, place), id, ...others.slice(place)];

  for (let order = 0; order <= MAX_LAYERS; order++) {
    const edit = phoneEdit(props, id, { order: order === 0 ? undefined : order });
    const result = editComposition(props, edit);
    if (result.ok && siblingsOnPhone(result.props, id).join() === wanted.join()) return [edit];
  }
  return wanted.map((item, index) => phoneEdit(props, item, { order: index + 1 }));
}

// Shows or hides a layer on phones, whatever it does on wide screens.
export function showOnPhone(props: CompositionProps, id: string, shown: boolean): readonly CompositionEdit[] {
  if (isShownOnPhone(props, id) === shown) return [];
  const automatic = phoneEdit(props, id, { hidden: undefined });
  const result = editComposition(props, automatic);
  return [result.ok && isShownOnPhone(result.props, id) === shown ? automatic : phoneEdit(props, id, { hidden: !shown })];
}

// The step of a text, or the height of a picture or a shape in tenths of its width.
export function sizeOnPhone(layer: Layer): number {
  return isArea(layer) ? heightOnPhone(layer) : (layer.phone?.size ?? layer.size);
}

export function sizesOnPhone(layer: Layer) {
  return isArea(layer) ? PHONE_HEIGHTS : TEXT_SIZES;
}

export function resizeOnPhone(props: CompositionProps, id: string, to: number): readonly CompositionEdit[] {
  const layer = props.layers.find((item) => item.id === id);
  if (layer === undefined) return [];
  const { min, max } = sizesOnPhone(layer);
  const size = Math.min(max, Math.max(min, to));
  if (size === sizeOnPhone(layer)) return [];
  const change = (value: number | undefined) => phoneEdit(props, id, isArea(layer) ? { height: value } : { size: value });
  const automatic = editComposition(props, change(undefined));
  const after = automatic.ok ? automatic.props.layers.find((item) => item.id === id) : undefined;
  // A shape with nothing on it leaves the phone when it has no change of its own.
  const isEnough = automatic.ok && after !== undefined && sizeOnPhone(after) === size && isShownOnPhone(automatic.props, id) === isShownOnPhone(props, id);
  return [change(isEnough ? undefined : size)];
}

type PhoneChange = Extract<CompositionEdit, { op: "setPhone" }>["phone"];

// Changes some values for phones and keeps the others. An undefined value goes back to automatic.
export function phoneEdit({ layers }: CompositionProps, id: string, change: PhoneChange): CompositionEdit {
  const layer: Layer | undefined = layers.find((item) => item.id === id);
  return { op: "setPhone", id, phone: { ...layer?.phone, ...change } };
}
