import { describe, expect, it } from "vitest";
import {
  ASSET_IDS,
  ASSET_MANIFEST,
  BODY_FONTS,
  CURRENCIES,
  HEADING_FONTS,
  NICHES,
  PALETTE_IDS,
  PALETTES,
  RADII,
  SCALES,
  TRUST_ICONS,
} from "./catalogs";

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const r = channel(parseInt(hex.slice(1, 3), 16));
  const g = channel(parseInt(hex.slice(3, 5), 16));
  const b = channel(parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

describe("palettes", () => {
  it("offers exactly eight palettes with unique ids", () => {
    expect(PALETTES).toHaveLength(8);
    expect(new Set(PALETTE_IDS).size).toBe(8);
  });

  it.each(PALETTES)("$id keeps text at WCAG AA contrast (4.5:1) on its background", (palette) => {
    expect(contrastRatio(palette.text, palette.background)).toBeGreaterThanOrEqual(4.5);
  });

  it("includes both light and dark backgrounds", () => {
    const luminances = PALETTES.map((palette) => luminance(palette.background));
    expect(luminances.some((value) => value > 0.5)).toBe(true);
    expect(luminances.some((value) => value < 0.1)).toBe(true);
  });

  it("uses hex colours only", () => {
    for (const palette of PALETTES) {
      for (const colour of [palette.primary, palette.background, palette.text]) {
        expect(colour).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });
});

describe("fonts, scales, radii and icons", () => {
  it.each([
    ["heading", HEADING_FONTS],
    ["body", BODY_FONTS],
  ])("%s fonts are a closed list of 4 to 6 names", (_, fonts) => {
    expect(fonts.length).toBeGreaterThanOrEqual(4);
    expect(fonts.length).toBeLessThanOrEqual(6);
    expect(new Set(fonts).size).toBe(fonts.length);
  });

  it("lists the approved scales, radii, trust icons and currencies", () => {
    expect(SCALES).toEqual(["sm", "md", "lg"]);
    expect(RADII).toEqual(["none", "sm", "md", "lg"]);
    expect(TRUST_ICONS).toEqual(["cash-on-delivery", "shipping", "returns", "support", "secure", "quality"]);
    expect(CURRENCIES).toEqual(["COP", "MXN", "PEN", "CLP", "USD"]);
  });
});

describe("asset manifest", () => {
  it("has 16 entries with unique ids", () => {
    expect(ASSET_MANIFEST).toHaveLength(16);
    expect(ASSET_IDS).toHaveLength(16);
    expect(new Set(ASSET_IDS).size).toBe(16);
  });

  it("covers at least four niches plus one neutral entry", () => {
    const niches = new Set(ASSET_MANIFEST.flatMap((asset) => asset.niches));
    const specific = [...niches].filter((niche) => niche !== "neutral");
    expect(specific.length).toBeGreaterThanOrEqual(4);
    expect(niches.has("neutral")).toBe(true);
    expect(NICHES).toEqual(expect.arrayContaining([...niches]));
  });

  it("gives every entry alt text, a positive size and a non-empty niche list", () => {
    for (const asset of ASSET_MANIFEST) {
      expect(asset.alt.trim().length).toBeGreaterThan(0);
      expect(Number.isInteger(asset.width) && asset.width > 0).toBe(true);
      expect(Number.isInteger(asset.height) && asset.height > 0).toBe(true);
      expect(asset.niches.length).toBeGreaterThan(0);
    }
  });

  it("contains no URLs or paths: resolving them is the asset module's job", () => {
    for (const asset of ASSET_MANIFEST) {
      expect(Object.keys(asset)).toEqual(["assetId", "alt", "width", "height", "niches"]);
      expect(JSON.stringify(asset)).not.toMatch(/https?:|\/|\\/);
    }
  });
});
