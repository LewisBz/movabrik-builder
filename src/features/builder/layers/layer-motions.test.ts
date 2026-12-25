import { describe, expect, it } from "vitest";
import type { CompositionProps, Layer } from "@/contract";
import type { Box } from "./grid-lines";
import { phoneMotion } from "./layer-motions";

const text = (id: string, row: number): Layer => ({ id, kind: "text", text: id, style: "body", color: "text", align: "start", size: 3, at: { col: 1, row, w: 5, h: 2 } });
const photo: Layer = { id: "photo", kind: "image", assetId: "neutral-texture-01", at: { col: 1, row: 7, w: 6, h: 12 } };
const props: CompositionProps = { rows: 20, background: "background", layers: [text("a", 1), text("b", 4), photo] };

// On a phone, 300 px wide: two short texts and a tall picture, 20 px apart.
const BOXES: ReadonlyMap<string, Box> = new Map([
  ["a", { left: 0, top: 0, width: 300, height: 40 }],
  ["b", { left: 0, top: 60, width: 300, height: 40 }],
  ["photo", { left: 0, top: 120, width: 300, height: 240 }],
]);

describe("dragging on the phone design", () => {
  it("changes places with a neighbour once it is over its middle", () => {
    const { edits } = phoneMotion(props, "a", null, BOXES);
    expect(edits({ x: 0, y: 30 })).toEqual([]);
    expect(edits({ x: 0, y: 45 })).toEqual([{ op: "setPhone", id: "a", phone: { order: 3 } }]);
    expect(edits({ x: 0, y: 190 })).toEqual([{ op: "setPhone", id: "a", phone: { order: 3 } }]);
    expect(edits({ x: 0, y: 205 })).toEqual([{ op: "setPhone", id: "a", phone: { order: 4 } }]);
  });

  it("takes along what sits on it", () => {
    const onPhoto: CompositionProps = { ...props, layers: [photo, text("title", 8)] };
    expect(phoneMotion(onPhoto, "photo", null, BOXES).carried).toEqual(["photo", "title"]);
    expect(phoneMotion(props, "photo", "s", BOXES).carried).toEqual([]);
  });

  it("changes the height of a picture in tenths of its width", () => {
    const { edits } = phoneMotion(props, "photo", "s", BOXES);
    expect(edits({ x: 0, y: 5 })).toEqual([]);
    expect(edits({ x: 0, y: 62 })).toEqual([{ op: "setPhone", id: "photo", phone: { height: 10 } }]);
    expect(edits({ x: 0, y: -900 })).toEqual([{ op: "setPhone", id: "photo", phone: { height: 2 } }]);
  });
});
