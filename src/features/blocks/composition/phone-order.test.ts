import { describe, expect, it } from "vitest";
import { editComposition, type CompositionEdit, type CompositionProps, type Layer } from "@/contract";
import { layoutComposition } from "./layout";
import { familyOnPhone, isShownOnPhone, moveOnPhone, resizeOnPhone, showOnPhone, siblingsOnPhone, sizeOnPhone } from "./phone-order";

const text = (id: string, row: number, more: object = {}): Layer => ({
  id,
  kind: "text",
  text: id,
  style: "body",
  color: "text",
  align: "start",
  size: 3,
  at: { col: 1, row, w: 5, h: 2 },
  ...more,
});
const image = (id: string, at: Layer["at"], more: object = {}): Layer => ({ id, kind: "image", assetId: "neutral-texture-01", at, ...more });
const shape = (id: string, at: Layer["at"], more: object = {}): Layer => ({ id, kind: "shape", form: "box", color: "primary", at, ...more });
const block = (...layers: Layer[]): CompositionProps => ({ rows: 20, background: "background", layers });

const four = () => block(text("a", 1), text("b", 4), text("c", 7), text("d", 10));
const order = (props: CompositionProps) => layoutComposition(props).layers.flatMap(({ layer, phone }) => (phone === null ? [] : [layer.id]));
const apply = (props: CompositionProps, edits: readonly CompositionEdit[]) =>
  edits.reduce((now, edit) => {
    const result = editComposition(now, edit);
    if (!result.ok) throw new Error(result.reason);
    return result.props;
  }, props);
const phoneOf = ({ layers }: CompositionProps, id: string) => layers.find((layer) => layer.id === id)?.phone;

describe("the order of the layers on phones", () => {
  it("moves a layer to any place, and only that layer changes", () => {
    for (const [id, to, wanted] of [
      ["a", 3, "bcda"],
      ["a", 1, "bacd"],
      ["d", 0, "dabc"],
      ["c", 1, "acbd"],
    ] as const) {
      const edits = moveOnPhone(four(), id, to);
      expect(edits).toHaveLength(1);
      expect(order(apply(four(), edits)).join("")).toBe(wanted);
    }
  });

  it("goes back to automatic when the layer returns to its own place", () => {
    const moved = apply(four(), moveOnPhone(four(), "a", 2));
    expect(phoneOf(moved, "a")).toEqual({ order: 4 });
    const back = apply(moved, moveOnPhone(moved, "a", 0));
    expect(order(back).join("")).toBe("abcd");
    expect(phoneOf(back, "a")).toBeUndefined();
  });

  it("keeps the other changes for phones", () => {
    const props = block(text("a", 1, { phone: { size: 6 } }), text("b", 4));
    expect(phoneOf(apply(props, moveOnPhone(props, "a", 1)), "a")).toEqual({ size: 6, order: 3 });
  });

  it("gives every layer a number when there is no room between two of them", () => {
    const props = block(text("a", 1, { phone: { order: 1 } }), text("b", 4, { phone: { order: 1 } }), text("c", 7, { phone: { order: 1 } }));
    expect(order(apply(props, moveOnPhone(props, "c", 1))).join("")).toBe("acb");
    expect(order(apply(props, moveOnPhone(props, "c", 0))).join("")).toBe("cab");
  });

  it("ends in the wanted order after any list of moves, with twelve layers", () => {
    const ids = Array.from({ length: 12 }, (_, index) => `l${index}`);
    let props = block(...ids.map((id, index) => text(id, index + 1, { at: { col: 1, row: index + 1, w: 12, h: 1 } })));
    const wanted = [...ids];
    let seed = 7;
    const random = (below: number) => (seed = (seed * 16807) % 2147483647) % below;
    for (let step = 0; step < 300; step++) {
      const [from, to] = [random(12), random(12)];
      const [id] = wanted.splice(from, 1) as [string];
      wanted.splice(to, 0, id);
      props = apply(props, moveOnPhone(props, id, to));
      expect(order(props)).toEqual(wanted);
    }
  });

  it("orders the layers of a picture among themselves", () => {
    const props = block(image("photo", { col: 1, row: 1, w: 12, h: 8 }), text("a", 2), text("b", 5), text("c", 12));
    expect(siblingsOnPhone(props, "b")).toEqual(["a", "b"]);
    expect(siblingsOnPhone(props, "photo")).toEqual(["photo", "c"]);
    expect(order(apply(props, moveOnPhone(props, "b", 0)))).toEqual(["photo", "b", "a", "c"]);
    expect(order(apply(props, moveOnPhone(props, "c", 0)))).toEqual(["c", "photo", "a", "b"]);
  });

  it("takes what sits on a picture along with it", () => {
    const props = block(image("photo", { col: 1, row: 1, w: 12, h: 8 }), text("a", 2), text("c", 12));
    expect(familyOnPhone(props, "photo")).toEqual(["photo", "a"]);
    expect(familyOnPhone(props, "a")).toEqual(["a"]);
    expect(familyOnPhone(props, "nobody")).toEqual([]);
  });

  it("changes nothing for a place that the layer already has, or a layer that is not there", () => {
    expect(moveOnPhone(four(), "b", 1)).toEqual([]);
    expect(moveOnPhone(four(), "b", -3)).toHaveLength(1);
    expect(moveOnPhone(four(), "nobody", 1)).toEqual([]);
  });
});

describe("what phones show", () => {
  it("hides a layer on phones only, and shows it again", () => {
    const hidden = apply(four(), [showOnPhone(four(), "b", false)].flat());
    expect(order(hidden).join("")).toBe("acd");
    expect(hidden.layers[1]?.hidden).toBeUndefined();
    const again = apply(hidden, showOnPhone(hidden, "b", true));
    expect(order(again).join("")).toBe("abcd");
    expect(phoneOf(again, "b")).toBeUndefined();
  });

  it("shows a layer on phones that is hidden everywhere else", () => {
    const props = block(text("a", 1), text("b", 4, { hidden: true }));
    expect(isShownOnPhone(props, "b")).toBe(false);
    const shown = apply(props, showOnPhone(props, "b", true));
    expect(isShownOnPhone(shown, "b")).toBe(true);
    expect(shown.layers[1]?.hidden).toBe(true);
  });

  it("shows a decoration that phones leave out by themselves", () => {
    const props = block(text("a", 1), shape("s", { col: 8, row: 1, w: 4, h: 4 }));
    expect(isShownOnPhone(props, "s")).toBe(false);
    const shown = apply(props, showOnPhone(props, "s", true));
    expect(isShownOnPhone(shown, "s")).toBe(true);
    expect(isShownOnPhone(apply(shown, showOnPhone(shown, "s", false)), "s")).toBe(false);
  });
});

describe("sizes on phones", () => {
  const sizeOf = (props: CompositionProps, id: string) => sizeOnPhone(props.layers.find((layer) => layer.id === id) as Layer);

  it("changes the letters of a text, and leaves the design for wide screens alone", () => {
    const props = apply(four(), resizeOnPhone(four(), "a", 5));
    expect(props.layers[0]).toMatchObject({ size: 3, phone: { size: 5 } });
    expect(sizeOf(props, "a")).toBe(5);
    expect(sizeOf(props, "b")).toBe(3);
  });

  it("changes the height of a picture, from the one that it gets by itself", () => {
    const props = block(image("photo", { col: 1, row: 1, w: 6, h: 12 }), text("a", 14));
    expect(sizeOf(props, "photo")).toBe(8);
    expect(sizeOf(apply(props, resizeOnPhone(props, "photo", 11)), "photo")).toBe(11);
  });

  it("goes back to automatic at the size that it had by itself", () => {
    const props = apply(four(), resizeOnPhone(four(), "a", 5));
    expect(phoneOf(apply(props, resizeOnPhone(props, "a", 3)), "a")).toBeUndefined();
  });

  it("stops at the smallest and at the largest", () => {
    expect(sizeOf(apply(four(), resizeOnPhone(four(), "a", 99)), "a")).toBe(10);
    expect(sizeOf(apply(four(), resizeOnPhone(four(), "a", -4)), "a")).toBe(0);
    const props = block(image("photo", { col: 1, row: 1, w: 6, h: 12 }));
    expect(sizeOf(apply(props, resizeOnPhone(props, "photo", 99)), "photo")).toBe(16);
    expect(sizeOf(apply(props, resizeOnPhone(props, "photo", 0)), "photo")).toBe(2);
    const largest = apply(four(), resizeOnPhone(four(), "a", 99));
    expect(resizeOnPhone(largest, "a", 11)).toEqual([]);
    expect(resizeOnPhone(four(), "nobody", 5)).toEqual([]);
  });

  it("never hides a decoration by giving it back its own height", () => {
    const props = block(text("a", 1), shape("s", { col: 1, row: 4, w: 6, h: 12 }, { phone: { height: 5 } }));
    const back = apply(props, resizeOnPhone(props, "s", 8));
    expect(sizeOf(back, "s")).toBe(8);
    expect(isShownOnPhone(back, "s")).toBe(true);
  });
});
