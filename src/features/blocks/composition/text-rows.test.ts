import { describe, expect, it } from "vitest";
import { LIMITS, TEXT_SIZES, type CompositionProps, type LayerOf, type Theme } from "@/contract";
import { fitText, rowsOf } from "./text-rows";

const THEME: Theme = { paletteId: "ivory-ink", headingFont: "Playfair Display", bodyFont: "Inter", scale: "md", radius: "md" };
const TITLE: LayerOf<"text"> = {
  id: "title",
  kind: "text",
  style: "heading",
  text: "Fragancias que te definen",
  size: 7,
  color: "text",
  align: "start",
  at: { col: 1, row: 3, w: 6, h: 1 },
};
const LEAD: LayerOf<"text"> = { ...TITLE, id: "lead", style: "body", size: 3, text: "Perfumes hechos a mano.", at: { col: 1, row: 9, w: 6, h: 5 } };
const CTA: LayerOf<"button"> = { id: "cta", kind: "button", text: "Ver productos", size: 2, color: "primary", align: "start", at: { col: 1, row: 14, w: 5, h: 1 } };

describe("rowsOf", () => {
  it("counts the rows that the lines of a text take on a computer", () => {
    // 52 px letters: one line is 57 px and a row is 35 px.
    expect(rowsOf({ ...TITLE, text: "Hola" }, THEME)).toBe(2);
    expect(rowsOf(TITLE, THEME)).toBe(4);
    expect(rowsOf(LEAD, THEME)).toBe(1);
  });

  it("needs more rows in fewer columns, and with larger letters", () => {
    const text = "Perfumes de nicho hechos a mano en Bogotá, en lotes pequeños y numerados.";
    const rows = (w: number, size = 3) => rowsOf({ ...LEAD, text, size, at: { ...LEAD.at, w } }, THEME);
    expect(rows(3)).toBeGreaterThan(rows(6));
    expect(rows(6, 8)).toBeGreaterThan(rows(6));
  });

  it("gives a button the height of a finger", () => {
    expect(rowsOf({ ...CTA, size: 0 }, THEME)).toBe(2);
  });

  it("always fits in a block", () => {
    const text = "W".repeat(LIMITS.layerText.max);
    for (let size = TEXT_SIZES.min; size <= TEXT_SIZES.max; size += 1) {
      const rows = rowsOf({ ...TITLE, text, size, at: { ...TITLE.at, w: 1 } }, { ...THEME, scale: "lg" });
      expect(rows).toBeGreaterThanOrEqual(1);
      expect(rows).toBeLessThanOrEqual(40);
    }
  });
});

describe("fitText", () => {
  const block: CompositionProps = { rows: 15, background: "background", layers: [{ id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 2, w: 6, h: 12 } }, TITLE, LEAD, CTA] };

  it("gives one text the rows it needs and leaves the rest alone", () => {
    const fitted = fitText(block, "title", THEME);
    expect(fitted.layers[1]).toEqual({ ...TITLE, at: { ...TITLE.at, h: 4 } });
    expect(fitted.layers.filter(({ id }) => id !== "title")).toEqual(block.layers.filter(({ id }) => id !== "title"));
  });

  it("makes the block taller when the text needs it", () => {
    expect(fitText(block, "cta", THEME)).toMatchObject({ rows: 15 });
    expect(fitText({ ...block, rows: 14 }, "cta", THEME)).toMatchObject({ rows: 15 });
  });

  it("leaves a picture and an unknown layer as they are", () => {
    expect(fitText(block, "photo", THEME)).toBe(block);
    expect(fitText(block, "ghost", THEME)).toBe(block);
  });
});
