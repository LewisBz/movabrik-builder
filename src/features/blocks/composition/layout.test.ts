import { describe, expect, it } from "vitest";
import type { CompositionProps, GroundColor, Layer, Place } from "@/contract";
import { layoutComposition, type PlacedLayer } from "./layout";

const place = (col: number, row: number, w: number, h: number): Place => ({ col, row, w, h });

function text(id: string, at: Place, more: Partial<Extract<Layer, { kind: "text" }>> = {}): Layer {
  return { id, kind: "text", style: "body", text: "Hola", size: 3, color: "text", align: "start", at, ...more };
}
function image(id: string, at: Place, more: Partial<Extract<Layer, { kind: "image" }>> = {}): Layer {
  return { id, kind: "image", assetId: "perfume-gold-02", at, ...more };
}
function shape(id: string, at: Place, more: Partial<Extract<Layer, { kind: "shape" }>> = {}): Layer {
  return { id, kind: "shape", form: "box", color: "primary", at, ...more };
}

function layout(layers: Layer[], background: GroundColor = "background") {
  const props: CompositionProps = { rows: 14, background, layers };
  const result = layoutComposition(props);
  const byId = new Map(result.layers.map((item) => [item.layer.id, item]));
  const get = (id: string): PlacedLayer => {
    const found = byId.get(id);
    if (!found) throw new Error(`${id} is not in the layout`);
    return found;
  };
  return { ...result, get, order: result.layers.map((item) => item.layer.id) };
}

const rowsOf = ({ phone }: PlacedLayer) => {
  if (!phone) throw new Error("Not on phones");
  return { first: phone.at.row, last: phone.at.row + phone.at.h - 1 };
};

describe("on wide screens", () => {
  it("puts each layer where the owner put it, the first one at the back", () => {
    const { get } = layout([image("photo", place(7, 2, 6, 12)), text("title", place(2, 3, 5, 4))]);
    expect(get("photo")).toMatchObject({ depth: 0, wide: { at: place(7, 2, 6, 12) } });
    expect(get("title")).toMatchObject({ depth: 1, wide: { at: place(2, 3, 5, 4) } });
  });

  it("leaves out what is hidden there", () => {
    const { get, order } = layout([
      text("title", place(1, 1, 5, 2)),
      text("wide", place(1, 3, 5, 2), { phone: { hidden: true } }),
      text("phone", place(1, 5, 5, 2), { hidden: true, phone: { hidden: false } }),
      text("nowhere", place(1, 7, 5, 2), { hidden: true }),
    ]);
    expect(get("wide").phone).toBeNull();
    expect(get("phone").wide).toBeNull();
    expect(order).toEqual(["title", "wide", "phone"]);
  });
});

describe("on phones", () => {
  it("stacks the layers in one column, by row and then by column", () => {
    const { get, order } = layout([
      text("right", place(7, 1, 5, 2)),
      text("below", place(1, 5, 5, 2)),
      text("left", place(1, 1, 5, 2)),
    ]);
    expect(order).toEqual(["left", "right", "below"]);
    expect(rowsOf(get("left")).last).toBeLessThan(rowsOf(get("right")).first);
    expect(rowsOf(get("right")).last).toBeLessThan(rowsOf(get("below")).first);
    for (const id of order) expect(get(id).phone?.at).toMatchObject({ col: 1, w: 12 });
  });

  it("follows the order that the owner gave", () => {
    const { order } = layout([
      text("one", place(1, 1, 5, 2)),
      text("two", place(1, 3, 5, 2)),
      text("three", place(1, 5, 5, 2), { phone: { order: 1 } }),
    ]);
    expect(order).toEqual(["three", "one", "two"]);
  });

  it("keeps a text on the picture it was put on", () => {
    const { get, order } = layout([
      image("photo", place(1, 1, 12, 14)),
      text("title", place(2, 3, 5, 3)),
      text("outside", place(1, 14, 5, 1), { phone: { order: 12 } }),
    ]);
    expect(order[0]).toBe("photo");
    expect(rowsOf(get("title")).first).toBeGreaterThan(rowsOf(get("photo")).first);
    expect(rowsOf(get("title")).last).toBeLessThan(rowsOf(get("photo")).last);
  });

  it("lets go of a text with less than half of it on the picture", () => {
    const { get } = layout([image("photo", place(7, 1, 6, 10)), text("title", place(2, 1, 8, 2))]);
    // 3 of its 8 columns are on the picture.
    expect(rowsOf(get("title")).last).toBeLessThan(rowsOf(get("photo")).first);
  });

  it("never puts two texts of a picture in the same place", () => {
    const { get } = layout([
      image("photo", place(1, 1, 12, 14)),
      text("left", place(1, 3, 6, 3)),
      text("right", place(7, 3, 6, 3)),
      text("over", place(1, 4, 12, 3)),
    ]);
    const spans = ["left", "right", "over"].map((id) => rowsOf(get(id))).sort((a, b) => a.first - b.first);
    expect(spans[0]?.last).toBeLessThan(spans[1]?.first ?? 0);
    expect(spans[1]?.last).toBeLessThan(spans[2]?.first ?? 0);
  });

  it("keeps a card together: a shape with a picture and texts on it", () => {
    const { get, phoneRows } = layout([
      shape("card", place(1, 1, 12, 14)),
      image("photo", place(7, 2, 5, 12)),
      text("title", place(2, 3, 4, 3)),
    ]);
    const card = rowsOf(get("card"));
    for (const id of ["photo", "title"]) {
      expect(rowsOf(get(id)).first).toBeGreaterThan(card.first);
      expect(rowsOf(get(id)).last).toBeLessThan(card.last);
    }
    expect(card).toEqual({ first: 1, last: phoneRows.length });
  });

  it("shows two pictures one after the other, never one on top of the other", () => {
    const { get } = layout([image("big", place(1, 1, 12, 14)), image("small", place(8, 8, 4, 5))]);
    expect(rowsOf(get("big")).last).toBeLessThan(rowsOf(get("small")).first);
  });

  it("leaves out a shape with nothing on it, unless the owner set it for phones", () => {
    const title = text("title", place(1, 8, 12, 2));
    expect(layout([shape("dot", place(1, 1, 3, 3)), title]).get("dot").phone).toBeNull();
    expect(layout([shape("dot", place(1, 1, 3, 3), { phone: { height: 4 } }), title]).get("dot").phone).not.toBeNull();
  });

  it("frees the texts of a picture that is hidden there", () => {
    const { get } = layout([
      image("photo", place(1, 1, 12, 14), { phone: { hidden: true } }),
      text("title", place(2, 3, 5, 3)),
    ]);
    expect(get("photo").phone).toBeNull();
    expect(get("title").phone?.at).toMatchObject({ col: 1, w: 12 });
  });

  it("gives a picture the height that the owner chose, in tenths of its width", () => {
    const small = layout([image("photo", place(1, 1, 6, 10), { phone: { height: 2 } })]).phoneRows;
    const large = layout([image("photo", place(1, 1, 6, 10), { phone: { height: 16 } })]).phoneRows;
    // The whole width is 90 hundredths of the block, so a tenth is 9.
    expect(small).toEqual(["18cqi"]);
    expect(large).toEqual(["144cqi"]);
  });
});

describe("what lies below a text", () => {
  const title = text("title", place(2, 3, 4, 2));
  const wideGround = (layers: Layer[], background?: GroundColor) => layout(layers, background).get("title").wide?.ground;
  const phoneGround = (layers: Layer[], background?: GroundColor) => layout(layers, background).get("title").phone?.ground;

  it("is the colour of the block when there is nothing else", () => {
    expect(wideGround([title], "primary")).toBe("primary");
    expect(phoneGround([title], "primary")).toBe("primary");
  });

  it("is the colour of the shape that holds it", () => {
    const layers = [shape("card", place(1, 1, 6, 6)), title];
    expect(wideGround(layers)).toBe("primary");
    expect(phoneGround(layers)).toBe("primary");
  });

  it("is mixed on a picture, unless a shape covers the picture there", () => {
    const photo = image("photo", place(1, 1, 12, 14));
    expect(wideGround([photo, title])).toBe("mixed");
    expect(phoneGround([photo, title])).toBe("mixed");
    expect(wideGround([photo, shape("card", place(1, 2, 6, 5)), title])).toBe("primary");
    expect(phoneGround([photo, shape("card", place(1, 2, 6, 5)), title])).toBe("primary");
  });

  it("is mixed when only a part of the text is on the shape", () => {
    const layers = [shape("band", place(1, 1, 3, 14)), title];
    expect(wideGround(layers)).toBe("mixed");
    // The same colour twice is one colour.
    expect(wideGround(layers, "primary")).toBe("primary");
  });

  it("is mixed at the corners of an ellipse, and its colour in the middle", () => {
    const corner = shape("dot", place(2, 3, 5, 4), { form: "ellipse" });
    const around = shape("dot", place(1, 1, 8, 7), { form: "ellipse" });
    expect(wideGround([corner, title])).toBe("mixed");
    expect(wideGround([around, title])).toBe("primary");
  });

  it("treats the background and the surface as one, because every text colour is readable on both", () => {
    expect(wideGround([shape("band", place(1, 1, 3, 14), { color: "surface" }), title])).toBe("background");
  });

  it("ignores what is in front, hidden or somewhere else", () => {
    const box = place(1, 1, 6, 6);
    expect(wideGround([title, shape("front", box)])).toBe("background");
    expect(wideGround([shape("hidden", box, { hidden: true }), title])).toBe("background");
    expect(wideGround([shape("away", place(8, 1, 5, 14)), title])).toBe("background");
  });
});
