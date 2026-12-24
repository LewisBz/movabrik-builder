import { describe, expect, it } from "vitest";
import { CompositionPropsSchema, LIMITS, createDefaultSnapshot, type LayerOf } from "@/contract";
import type { PropsOf } from "../block-context";
import { compositionFromHero } from "./from-hero";
import { layoutComposition } from "./layout";
import { isText, rowsOf } from "./text-rows";

const THEME = createDefaultSnapshot("Casa Prueba").theme;

function hero(change: Partial<PropsOf<"HeroBanner">> = {}): PropsOf<"HeroBanner"> {
  const section = createDefaultSnapshot("Casa Prueba").sections.find((item) => item.type === "HeroBanner");
  if (section?.type !== "HeroBanner") throw new Error("The template has no hero");
  return { ...section.props, ...change };
}

describe("compositionFromHero", () => {
  it.each(["left", "center"] as const)("keeps the texts, the button and the picture: %s", (alignment) => {
    const source = hero({ alignment, headline: "x".repeat(LIMITS.headline.max), subheadline: "y".repeat(LIMITS.subheadline.max), ctaText: "z".repeat(LIMITS.ctaText.max) });
    const props = compositionFromHero(source, THEME);
    expect(CompositionPropsSchema.safeParse(props).error).toBeUndefined();
    const texts = props.layers.flatMap((layer) => ("text" in layer ? [layer.text] : []));
    expect(texts).toEqual([source.headline, source.subheadline, source.ctaText]);
    expect(props.layers.flatMap((layer) => (layer.kind === "image" ? [layer.assetId] : []))).toEqual([source.assetId]);
  });

  it.each(["left", "center"] as const)("reads like the hero on phones, with the picture last: %s", (alignment) => {
    const order = layoutComposition(compositionFromHero(hero({ alignment }), THEME)).layers.map(({ layer }) => layer.kind);
    expect(order).toEqual(["text", "text", "button", "image"]);
  });

  it("follows the alignment", () => {
    const aligned = (alignment: "left" | "center") => compositionFromHero(hero({ alignment }), THEME).layers.flatMap((layer) => ("align" in layer ? [layer.align] : []));
    expect(aligned("left")).toEqual(["start", "start", "start"]);
    expect(aligned("center")).toEqual(["center", "center", "center"]);
  });

  it("makes a long headline smaller, like the hero", () => {
    const sizeOf = (headline: string) => (compositionFromHero(hero({ headline }), THEME).layers.find((layer) => layer.kind === "text") as LayerOf<"text">).size;
    expect(sizeOf("x".repeat(60))).toBeLessThan(sizeOf("Short"));
  });

  it.each([
    ["left", "Short", "Short"],
    ["left", "Una casa llena de aromas que cuentan la historia de tu familia", "y ".repeat(80)],
    ["center", "Short", "Short"],
    ["center", "Una casa llena de aromas que cuentan la historia de tu familia", "y ".repeat(80)],
  ] as const)("gives each text the rows it needs, one below the other: %s, %s", (alignment, headline, subheadline) => {
    const { layers } = compositionFromHero(hero({ alignment, headline, subheadline: subheadline.trim() }), THEME);
    const texts = layers.filter(isText);
    expect(texts.map(({ at }) => at.h)).toEqual(texts.map((layer) => rowsOf(layer, THEME)));
    texts.slice(1).forEach(({ at }, index) => expect(at.row).toBe((texts[index]?.at.row ?? 0) + (texts[index]?.at.h ?? 0) + 1));
  });

  it("puts the texts in the middle of the picture beside them", () => {
    const { layers } = compositionFromHero(hero({ alignment: "left", headline: "Short", subheadline: "Short" }), THEME);
    const photo = layers.find(({ kind }) => kind === "image")?.at ?? { row: 0, h: 0 };
    const texts = layers.filter(isText);
    const above = (texts[0]?.at.row ?? 0) - photo.row;
    const below = photo.row + photo.h - (texts[2]?.at.row ?? 0) - (texts[2]?.at.h ?? 0);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
  });
});
