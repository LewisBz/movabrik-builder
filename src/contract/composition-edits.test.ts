import { describe, expect, it } from "vitest";
import {
  ASSET_IDS,
  COMPOSITION_ROWS,
  CompositionEditSchema,
  CompositionPropsSchema,
  FILL_COLORS,
  LAYER_KINDS,
  MAX_LAYERS,
  SCREENS,
  editComposition,
  isLayerVisible,
  nextLayerId,
  type CompositionEdit,
  type CompositionProps,
  type Layer,
} from "./index";

const PHOTO: Layer = { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 6, h: 12 } };
const TITLE: Layer = {
  id: "title",
  kind: "text",
  style: "heading",
  text: "Fragrances that define you",
  size: 7,
  color: "text",
  align: "start",
  at: { col: 2, row: 3, w: 5, h: 4 },
};
const CTA: Layer = { id: "cta", kind: "button", text: "Shop now", size: 2, color: "primary", align: "start", at: { col: 2, row: 9, w: 3, h: 2 } };
const BASE: CompositionProps = { rows: 14, background: "background", layers: [PHOTO, TITLE, CTA] };

function edited(props: CompositionProps, edit: CompositionEdit): CompositionProps {
  const result = editComposition(props, edit);
  if (!result.ok) throw new Error(`Refused: ${result.reason}`);
  return result.props;
}

function layer(props: CompositionProps, id: string): Layer {
  const found = props.layers.find((item) => item.id === id);
  if (!found) throw new Error(`No layer ${id}`);
  return found;
}

const idsOf = (props: CompositionProps) => props.layers.map(({ id }) => id);

describe("moving and resizing", () => {
  it("moves a layer and leaves the others alone", () => {
    const next = edited(BASE, { op: "moveLayer", id: "title", col: 1, row: 5 });
    expect(layer(next, "title").at).toEqual({ col: 1, row: 5, w: 5, h: 4 });
    expect(layer(next, "photo")).toEqual(PHOTO);
    expect(layer(next, "cta")).toEqual(CTA);
  });

  it("stops at the edges instead of failing", () => {
    expect(layer(edited(BASE, { op: "moveLayer", id: "title", col: -3, row: -9 }), "title").at).toEqual({ col: 1, row: 1, w: 5, h: 4 });
    expect(layer(edited(BASE, { op: "moveLayer", id: "title", col: 30, row: 1 }), "title").at).toEqual({ col: 8, row: 1, w: 5, h: 4 });
    const wide = edited(BASE, { op: "resizeLayer", id: "title", at: { col: 4, row: 3, w: 40, h: 0 } });
    expect(layer(wide, "title").at).toEqual({ col: 4, row: 3, w: 9, h: 1 });
    // Pulling the top left corner out of the block leaves the opposite corner where it was.
    const pulled = edited(BASE, { op: "resizeLayer", id: "title", at: { col: -1, row: 0, w: 8, h: 7 } });
    expect(layer(pulled, "title").at).toEqual({ col: 1, row: 1, w: 6, h: 6 });
  });

  it("makes the block taller when a layer goes below its last row, up to the maximum", () => {
    expect(edited(BASE, { op: "moveLayer", id: "cta", col: 2, row: 20 }).rows).toBe(21);
    const last = edited(BASE, { op: "moveLayer", id: "cta", col: 2, row: 500 });
    expect(last.rows).toBe(COMPOSITION_ROWS.max);
    expect(layer(last, "cta").at.row).toBe(COMPOSITION_ROWS.max - 1);
  });

  it("changes the height of the block, never above its layers", () => {
    expect(edited(BASE, { op: "setBlock", rows: 18 }).rows).toBe(18);
    expect(edited(BASE, { op: "setBlock", rows: 3 }).rows).toBe(13);
    expect(edited(BASE, { op: "setBlock", background: "primary" })).toEqual({ ...BASE, background: "primary" });
  });
});

describe("adding, copying and removing", () => {
  it("adds a layer in front of the others", () => {
    const next = edited(BASE, { op: "addLayer", layer: { ...CTA, id: "cta-2" } });
    expect(idsOf(next)).toEqual(["photo", "title", "cta", "cta-2"]);
  });

  it("copies a layer just in front of it, one cell away, with its own id", () => {
    const next = edited(BASE, { op: "duplicateLayer", id: "title" });
    expect(idsOf(next)).toEqual(["photo", "title", "text", "cta"]);
    expect(layer(next, "text")).toEqual({ ...TITLE, id: "text", at: { col: 3, row: 4, w: 5, h: 4 } });
  });

  it("refuses more layers than the maximum", () => {
    const full: CompositionProps = { ...BASE, layers: Array.from({ length: MAX_LAYERS }, (_, index) => ({ ...TITLE, id: `t${index}` })) };
    expect(editComposition(full, { op: "duplicateLayer", id: "t0" })).toEqual({ ok: false, reason: "full" });
    expect(editComposition(full, { op: "addLayer", layer: CTA })).toEqual({ ok: false, reason: "full" });
  });

  it("removes a layer, but never the last one that shows something", () => {
    expect(idsOf(edited(BASE, { op: "removeLayer", id: "photo" }))).toEqual(["title", "cta"]);
    const single: CompositionProps = { ...BASE, layers: [TITLE] };
    expect(editComposition(single, { op: "removeLayer", id: "title" })).toEqual({ ok: false, reason: "empty" });
    expect(editComposition(single, { op: "setHidden", id: "title", hidden: true })).toEqual({ ok: false, reason: "empty" });
    expect(editComposition(single, { op: "setPhone", id: "title", phone: { hidden: true } })).toEqual({ ok: false, reason: "empty" });
  });

  it("says when the layer is not there, or the id is taken", () => {
    expect(editComposition(BASE, { op: "removeLayer", id: "ghost" })).toEqual({ ok: false, reason: "missing" });
    expect(editComposition(BASE, { op: "addLayer", layer: CTA })).toEqual({ ok: false, reason: "invalid" });
  });

  it("numbers the ids", () => {
    expect(nextLayerId([], "image")).toBe("image");
    expect(nextLayerId([{ id: "image" }, { id: "image-2" }], "image")).toBe("image-3");
  });
});

describe("stacking", () => {
  it.each([
    ["front", ["title", "cta", "photo"]],
    ["forward", ["title", "photo", "cta"]],
    ["backward", ["photo", "title", "cta"]],
    ["back", ["photo", "title", "cta"]],
  ] as const)("sends the layer at the back %s", (to, expected) => {
    expect(idsOf(edited(BASE, { op: "restackLayer", id: "photo", to }))).toEqual(expected);
  });
});

describe("what a layer says and how it looks", () => {
  it("changes the text and trims it", () => {
    expect(layer(edited(BASE, { op: "setLayerText", id: "title", text: "  Hola  " }), "title")).toEqual({ ...TITLE, text: "Hola" });
    expect(editComposition(BASE, { op: "setLayerText", id: "title", text: "   " })).toEqual({ ok: false, reason: "invalid" });
    expect(editComposition(BASE, { op: "setLayerText", id: "photo", text: "Hola" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("changes only the given parts of the style", () => {
    const next = edited(BASE, { op: "setLayerStyle", id: "title", size: 9, color: "accent" });
    expect(layer(next, "title")).toEqual({ ...TITLE, size: 9, color: "accent" });
  });

  it("refuses a style that the layer does not have", () => {
    expect(editComposition(BASE, { op: "setLayerStyle", id: "photo", size: 4 })).toEqual({ ok: false, reason: "invalid" });
    expect(editComposition(BASE, { op: "setLayerStyle", id: "cta", color: "muted" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("changes the picture", () => {
    expect(layer(edited(BASE, { op: "setLayerImage", id: "photo", assetId: "neutral-texture-01" }), "photo")).toEqual({ ...PHOTO, assetId: "neutral-texture-01" });
    expect(editComposition(BASE, { op: "setLayerImage", id: "title", assetId: "neutral-texture-01" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("keeps what changes on phones, and goes back to automatic", () => {
    const next = edited(BASE, { op: "setPhone", id: "title", phone: { order: 1, size: 5 } });
    expect(layer(next, "title")).toEqual({ ...TITLE, phone: { order: 1, size: 5 } });
    expect(edited(next, { op: "setPhone", id: "title", phone: {} })).toEqual(BASE);
  });

  it("hides and shows a layer without losing it", () => {
    const next = edited(BASE, { op: "setHidden", id: "photo", hidden: true });
    expect(isLayerVisible(layer(next, "photo"), "wide")).toBe(false);
    expect(edited(next, { op: "setHidden", id: "photo", hidden: false })).toEqual(BASE);
  });
});

it("never changes the composition it receives", () => {
  const before = structuredClone(BASE);
  editComposition(BASE, { op: "moveLayer", id: "cta", col: 9, row: 30 });
  editComposition(BASE, { op: "restackLayer", id: "photo", to: "front" });
  expect(BASE).toEqual(before);
});

// A small generator with a seed, so a failure can be repeated.
function randomSource(seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
  return {
    whole: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
  };
}

function randomLayer(random: ReturnType<typeof randomSource>, id: string): Layer {
  const kind = random.pick(LAYER_KINDS);
  const w = random.whole(1, 12);
  const h = random.whole(1, 8);
  const at = { col: random.whole(1, 13 - w), row: random.whole(1, 20), w, h };
  const words = { text: random.pick(["Hola", "Envío gratis", "Shop now"]), size: random.whole(0, 10), align: "center" } as const;
  switch (kind) {
    case "text":
      return { id, kind, at, ...words, style: "body", color: "muted" };
    case "button":
    case "badge":
      return { id, kind, at, ...words, color: random.pick(FILL_COLORS) };
    case "image":
      return { id, kind, at, assetId: random.pick(ASSET_IDS) };
    case "shape":
      return { id, kind, at, form: "ellipse", color: random.pick(FILL_COLORS) };
  }
}

function randomEdit(random: ReturnType<typeof randomSource>, props: CompositionProps): CompositionEdit {
  const id = random.whole(0, 20) === 0 ? "ghost" : random.pick(props.layers).id;
  const far = () => random.whole(-60, 60);
  return random.pick<CompositionEdit>([
    { op: "addLayer", layer: randomLayer(random, nextLayerId(props.layers, "text")) },
    { op: "removeLayer", id },
    { op: "duplicateLayer", id },
    { op: "moveLayer", id, col: far(), row: far() },
    { op: "resizeLayer", id, at: { col: far(), row: far(), w: far(), h: far() } },
    { op: "restackLayer", id, to: random.pick(["front", "forward", "backward", "back"]) },
    { op: "setLayerText", id, text: random.pick(["", "Hola", "x".repeat(200)]) },
    { op: "setLayerStyle", id, size: random.whole(0, 10) },
    { op: "setLayerImage", id, assetId: random.pick(ASSET_IDS) },
    { op: "setHidden", id, hidden: random.pick([true, false]) },
    { op: "setPhone", id, phone: random.pick([{}, { order: 2 }, { hidden: true }, { size: 3 }, { height: 6 }]) },
    { op: "setBlock", rows: far() },
  ]);
}

it("ends in a valid composition after any list of edits", () => {
  let applied = 0;
  let refused = 0;
  for (let seed = 1; seed <= 200; seed += 1) {
    const random = randomSource(seed);
    let props = BASE;
    for (let step = 0; step < 40; step += 1) {
      const edit = randomEdit(random, props);
      expect(CompositionEditSchema.safeParse(edit).success).toBe(true);
      const result = editComposition(props, edit);
      if (result.ok) {
        props = result.props;
        applied += 1;
      } else refused += 1;
    }
    expect(CompositionPropsSchema.safeParse(props).error).toBeUndefined();
    for (const screen of SCREENS) expect(props.layers.some((item) => isLayerVisible(item, screen))).toBe(true);
  }
  // Both ways are exercised, or the test proves nothing.
  expect(applied).toBeGreaterThan(1000);
  expect(refused).toBeGreaterThan(200);
});
