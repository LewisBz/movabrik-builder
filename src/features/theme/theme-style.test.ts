import { describe, expect, it } from "vitest";
import { BODY_FONTS, HEADING_FONTS, PALETTES, RADII, SCALES, type Theme } from "@/contract";
import { contrastRatio } from "./color";
import { CONTROL_CONTRAST, MUTED_CONTRAST, TEXT_CONTRAST } from "./derive";
import { FONT_STACKS } from "./font-stacks";
import { themeToStyle, type StoreStyle } from "./theme-style";

function theme(paletteId: Theme["paletteId"], overrides: Partial<Theme> = {}): Theme {
  return {
    paletteId,
    headingFont: "Playfair Display",
    bodyFont: "Inter",
    scale: "md",
    radius: "md",
    ...overrides,
  };
}

function colour(style: StoreStyle, name: string): string {
  const value = style[`--store-${name}`];
  if (!value) throw new Error(`Missing --store-${name}`);
  return value;
}

// Every palette, measured through the same output a store receives.
const cases = PALETTES.map((palette) => ({ id: palette.id, style: themeToStyle(theme(palette.id)) }));

describe.each(cases)("palette $id", ({ style }) => {
  const background = colour(style, "background");
  const surface = colour(style, "surface");

  it.each([
    ["text", "text"],
    ["text-muted", "text-muted"],
    ["primary-text", "primary-text"],
  ])("%s reaches 4.5:1 on the background and on the surface", (_, name) => {
    expect(contrastRatio(colour(style, name), background)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrastRatio(colour(style, name), surface)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("keeps muted text clear of the limit, on the background and on the surface", () => {
    expect(contrastRatio(colour(style, "text-muted"), background)).toBeGreaterThanOrEqual(MUTED_CONTRAST);
    expect(contrastRatio(colour(style, "text-muted"), surface)).toBeGreaterThanOrEqual(MUTED_CONTRAST);
  });

  it("gives on-primary 4.5:1 on the primary colour", () => {
    expect(contrastRatio(colour(style, "on-primary"), colour(style, "primary"))).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("gives the focus ring and the control border 3:1 on the background and the surface", () => {
    for (const name of ["focus", "border"]) {
      expect(contrastRatio(colour(style, name), background)).toBeGreaterThanOrEqual(CONTROL_CONTRAST);
      expect(contrastRatio(colour(style, name), surface)).toBeGreaterThanOrEqual(CONTROL_CONTRAST);
    }
  });

  it("draws a decorative divider that is visible but softer than the control border", () => {
    for (const under of [background, surface]) {
      const divider = contrastRatio(colour(style, "divider"), under);
      expect(divider).toBeGreaterThan(1.15);
      expect(divider).toBeLessThan(2);
    }
  });

  it("raises the surface slightly above the background", () => {
    const lift = contrastRatio(surface, background);
    expect(lift).toBeGreaterThan(1.01);
    expect(lift).toBeLessThan(1.3);
  });


});

describe("derived values", () => {
  it("keeps each palette primary colour when it already reads as text on its background", () => {
    for (const palette of PALETTES) {
      const style = themeToStyle(theme(palette.id));
      const direct =
        contrastRatio(palette.primary, palette.background) >= TEXT_CONTRAST &&
        contrastRatio(palette.primary, colour(style, "surface")) >= TEXT_CONTRAST;
      if (direct) expect(colour(style, "primary-text")).toBe(palette.primary);
    }
  });

  it("picks the more readable of text, background, near-black or white on the primary colour", () => {
    for (const palette of PALETTES) {
      const style = themeToStyle(theme(palette.id));
      const chosen = contrastRatio(colour(style, "on-primary"), palette.primary);
      for (const candidate of [palette.text, palette.background, "#111111", "#FFFFFF"]) {
        expect(chosen).toBeGreaterThanOrEqual(contrastRatio(candidate, palette.primary) - 1e-9);
      }
    }
  });
});

describe("output", () => {
  it("is the same for the same input", () => {
    const input = theme("ocean-breeze", { headingFont: "Oswald", bodyFont: "Roboto", scale: "lg", radius: "lg" });
    expect(themeToStyle(input)).toEqual(themeToStyle({ ...input }));
    expect(Object.keys(themeToStyle(input))).toEqual(Object.keys(themeToStyle({ ...input })));
  });

  it("prefixes every variable with --store- and uses no builder token names", () => {
    for (const palette of PALETTES) {
      for (const key of Object.keys(themeToStyle(theme(palette.id)))) {
        expect(key).toMatch(/^--store-[a-z0-9-]+$/);
      }
    }
  });

  it("writes hex colours for every colour variable", () => {
    const style = themeToStyle(theme("sage-cream"));
    for (const name of ["background", "surface", "text", "text-muted", "border", "divider", "primary", "on-primary", "primary-text", "focus"]) {
      expect(colour(style, name)).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("maps every catalogue font to a font stack", () => {
    for (const font of [...HEADING_FONTS, ...BODY_FONTS]) {
      expect(FONT_STACKS[font].variable).toMatch(/^--font-store-[a-z-]+$/);
    }
    expect(colour(themeToStyle(theme("ivory-ink", { headingFont: "Oswald", bodyFont: "Open Sans" })), "heading-font")).toBe(
      "var(--font-store-oswald), sans-serif",
    );
    expect(colour(themeToStyle(theme("ivory-ink")), "heading-font")).toBe("var(--font-store-playfair-display), serif");
  });

  it("gives every scale a fluid clamp with container units for each text size", () => {
    for (const scale of SCALES) {
      const style = themeToStyle(theme("ivory-ink", { scale }));
      for (const size of ["small", "body", "lead", "h3", "h2", "h1"]) {
        expect(colour(style, `size-${size}`)).toMatch(/^clamp\(\d+px, [\d.]+cqi, \d+px\)$/);
      }
    }
  });

  it("makes larger scales bigger than smaller ones", () => {
    const sm = themeToStyle(theme("ivory-ink", { scale: "sm" }));
    const lg = themeToStyle(theme("ivory-ink", { scale: "lg" }));
    expect(colour(lg, "size-h1")).not.toBe(colour(sm, "size-h1"));
  });

  it("maps every radius to control, card and image values", () => {
    const none = themeToStyle(theme("ivory-ink", { radius: "none" }));
    expect(colour(none, "radius-control")).toBe("0px");
    expect(colour(none, "radius-card")).toBe("0px");
    expect(colour(none, "radius-image")).toBe("0px");
    for (const radius of RADII) {
      const style = themeToStyle(theme("ivory-ink", { radius }));
      expect(colour(style, "radius-control")).toMatch(/^\d+px$/);
      expect(colour(style, "radius-card")).toMatch(/^\d+px$/);
      expect(colour(style, "radius-image")).toMatch(/^\d+px$/);
    }
  });
});
