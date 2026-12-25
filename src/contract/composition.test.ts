import { describe, expect, it } from "vitest";
import {
  COMPOSITION_ROWS,
  CompositionPropsSchema,
  GRID_COLUMNS,
  MAX_LAYERS,
  createDefaultSnapshot,
  validateSnapshot,
  type CompositionProps,
  type Layer,
} from "./index";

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
const PHOTO: Layer = { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 6, h: 12 } };
const PLATE: Layer = { id: "plate", kind: "shape", form: "box", color: "primary", at: { col: 1, row: 1, w: 12, h: 14 } };

function composition(...layers: Layer[]): CompositionProps {
  return { rows: 14, background: "background", layers };
}

function problems(props: unknown): string[] {
  const parsed = CompositionPropsSchema.safeParse(props);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.path.join("."));
}

describe("CompositionPropsSchema", () => {
  it("accepts layers of every kind", () => {
    const cta: Layer = { id: "cta", kind: "button", text: "Shop now", size: 2, color: "primary", align: "start", at: { col: 2, row: 9, w: 3, h: 2 } };
    const tag: Layer = { id: "tag", kind: "badge", text: "New", size: 1, color: "surface", align: "center", at: { col: 7, row: 2, w: 2, h: 1 } };
    expect(problems(composition(PLATE, PHOTO, TITLE, cta, tag))).toEqual([]);
  });

  it("keeps every layer inside the columns", () => {
    expect(problems(composition({ ...TITLE, at: { col: 8, row: 1, w: 5, h: 1 } }))).toEqual([]);
    expect(problems(composition({ ...TITLE, at: { col: 9, row: 1, w: 5, h: 1 } }))).toEqual(["layers.0.at.w"]);
    expect(problems(composition({ ...TITLE, at: { col: 0, row: 1, w: 5, h: 1 } }))).toEqual(["layers.0.at.col"]);
    expect(problems(composition({ ...TITLE, at: { col: 1.5, row: 1, w: 5, h: 1 } }))).toEqual(["layers.0.at.col"]);
    expect(problems(composition({ ...TITLE, at: { col: 1, row: 1, w: GRID_COLUMNS + 1, h: 1 } }))).toContain("layers.0.at.w");
  });

  it("keeps every layer inside the rows of the block", () => {
    expect(problems({ ...composition(TITLE), rows: 6 })).toEqual([]);
    expect(problems({ ...composition(TITLE), rows: 5 })).toEqual(["layers.0.at.h"]);
    expect(problems({ ...composition(TITLE), rows: COMPOSITION_ROWS.max + 1 })).toEqual(["rows"]);
  });

  it("refuses two layers with the same id", () => {
    expect(problems(composition(TITLE, { ...TITLE }))).toEqual(["layers.1.id"]);
  });

  it("holds from one layer to the maximum", () => {
    const many = (count: number) => composition(...Array.from({ length: count }, (_, index) => ({ ...TITLE, id: `title-${index}` })));
    expect(problems(composition())).toContain("layers");
    expect(problems(many(MAX_LAYERS))).toEqual([]);
    expect(problems(many(MAX_LAYERS + 1))).toContain("layers");
  });

  it("refuses a block that would show nothing on a phone or on a computer", () => {
    expect(problems(composition({ ...TITLE, hidden: true }))).toEqual(["layers", "layers"]);
    expect(problems(composition({ ...TITLE, phone: { hidden: true } }))).toEqual(["layers"]);
    expect(problems(composition({ ...TITLE, hidden: true, phone: { hidden: false } }))).toEqual(["layers"]);
    expect(problems(composition({ ...TITLE, phone: { hidden: true } }, PHOTO))).toEqual([]);
    // A shape alone is decoration: nothing to read or look at.
    expect(problems(composition(PLATE))).toEqual(["layers", "layers"]);
  });

  it("refuses anything that is not a role, a step or a known field", () => {
    expect(problems(composition({ ...TITLE, color: "#ff0000" } as unknown as Layer))).toEqual(["layers.0.color"]);
    expect(problems(composition({ ...TITLE, size: 11 }))).toEqual(["layers.0.size"]);
    expect(problems(composition({ ...TITLE, style: "script" } as unknown as Layer))).toEqual(["layers.0.style"]);
    expect(problems(composition({ ...PHOTO, assetId: "https://example.com/a.png" } as unknown as Layer))).toEqual(["layers.0.assetId"]);
    expect(problems(composition({ ...PHOTO, className: "fixed" } as unknown as Layer))).toEqual(["layers.0"]);
  });
});

describe("a snapshot with a composition", () => {
  it("is valid next to the other blocks, with the same schema version", () => {
    const snapshot = createDefaultSnapshot("Esencia", "es");
    const section = { id: "layers", type: "Composition", props: composition(PHOTO, TITLE) };
    const sections = [snapshot.sections[0], section, ...snapshot.sections.slice(1)];
    expect(snapshot.schemaVersion).toBe("1.0");
    expect(validateSnapshot({ ...snapshot, sections }, [])).toMatchObject({ ok: true });
  });
});
