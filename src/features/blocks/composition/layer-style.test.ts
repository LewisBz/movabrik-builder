import { describe, expect, it } from "vitest";
import type { Layer, Theme } from "@/contract";
import { fontSize, paint } from "./layer-style";

const THEME: Theme = { paletteId: "ivory-ink", headingFont: "Playfair Display", bodyFont: "Inter", scale: "md", radius: "md" };
const TITLE: Extract<Layer, { kind: "text" }> = {
  id: "title",
  kind: "text",
  style: "heading",
  text: "Fragancias que te definen",
  size: 7,
  color: "accent",
  align: "start",
  at: { col: 1, row: 1, w: 6, h: 3 },
};
const CTA: Extract<Layer, { kind: "button" }> = { id: "cta", kind: "button", text: "Ver", size: 2, color: "primary", align: "start", at: { col: 1, row: 4, w: 3, h: 2 } };

// The largest size that the columns allow, as a multiple of the content width, and the pixels kept for rounding.
function limitOf(rule: string): { readonly share: number; readonly spare: number } {
  const [, share, spare, needed] = /\* ([\d.]+) - (\d+)px\) \/ ([\d.]+)\)\)$/.exec(rule) ?? [];
  return { share: Number(share) / Number(needed), spare: Number(spare) };
}

describe("fontSize", () => {
  it("grows with the step and with the scale of the store", () => {
    const wide = (size: number, scale: Theme["scale"] = "md") => fontSize({ ...TITLE, size }, { width: 6, screen: "wide", plate: false }, { ...THEME, scale });
    expect(wide(7)).toContain("52px");
    expect(wide(8)).toContain("64px");
    expect(wide(8, "lg")).toContain("73.6px");
  });

  it("never goes under 13 px", () => {
    for (const screen of ["phone", "wide"] as const) {
      expect(fontSize({ ...TITLE, size: 0 }, { width: 12, screen, plate: false }, { ...THEME, scale: "sm" })).toMatch(/^max\(13px, /);
    }
  });

  it("uses the size that the owner chose for phones, only there", () => {
    const layer = { ...TITLE, phone: { size: 3 } };
    const spot = { width: 12, plate: false } as const;
    expect(fontSize(layer, { ...spot, screen: "phone" }, THEME)).toBe(fontSize({ ...TITLE, size: 3 }, { ...spot, screen: "phone" }, THEME));
    expect(fontSize(layer, { ...spot, screen: "wide" }, THEME)).toBe(fontSize(TITLE, { ...spot, screen: "wide" }, THEME));
  });

  it("leaves room for the longest word in the columns of the layer", () => {
    const limit = (layer: Layer & { kind: "text" | "button" }, width: number, plate = false) => limitOf(fontSize(layer, { width, screen: "wide", plate }, THEME)).share;
    // "Fragancias" in Playfair Display is about 5.2 times the font size.
    expect(limit(TITLE, 12)).toBeCloseTo(1 / 5.5, 1);
    expect(limit(TITLE, 6)).toBeCloseTo(limit(TITLE, 12) / 2, 3);
    expect(limit(TITLE, 12, true)).toBeLessThan(limit(TITLE, 12));
    // A button also needs its padding.
    expect(limit(CTA, 12)).toBeLessThan(1 / 4);
  });

  // Windows and Linux draw letters on whole pixels, so each one can take one pixel more than the font says.
  it("keeps a pixel for each letter of the longest word", () => {
    expect(limitOf(fontSize(TITLE, { width: 6, screen: "wide", plate: false }, THEME)).spare).toBe("Fragancias".length);
  });
});

describe("paint", () => {
  it("uses the colour of the role on the background and on the surface", () => {
    for (const ground of ["background", "surface"] as const) expect(paint(TITLE, ground, ground)).toEqual({ ink: "var(--store-primary-text)", fill: null });
  });

  it("uses the only colour that is readable on the main colour, whatever the role", () => {
    expect(paint(TITLE, "primary", "background")).toEqual({ ink: "var(--store-on-primary)", fill: null });
    expect(paint({ ...TITLE, color: "muted" }, "primary", "background")).toEqual({ ink: "var(--store-on-primary)", fill: null });
  });

  it("puts a plate behind a text on a picture, in the colour of the block when the text can be read on it", () => {
    expect(paint(TITLE, "mixed", "background")).toEqual({ ink: "var(--store-primary-text)", fill: "var(--store-background)" });
    expect(paint(TITLE, "mixed", "surface")).toEqual({ ink: "var(--store-primary-text)", fill: "var(--store-surface)" });
    expect(paint(TITLE, "mixed", "primary")).toEqual({ ink: "var(--store-primary-text)", fill: "var(--store-background)" });
  });

  it("turns a button around when it would disappear on its own colour", () => {
    expect(paint(CTA, "background", "background")).toEqual({ ink: "var(--store-on-primary)", fill: "var(--store-primary)" });
    expect(paint(CTA, "primary", "background")).toEqual({ ink: "var(--store-primary)", fill: "var(--store-on-primary)" });
    expect(paint({ ...CTA, color: "surface" }, "mixed", "background")).toEqual({ ink: "var(--store-text)", fill: "var(--store-surface)" });
  });
});
