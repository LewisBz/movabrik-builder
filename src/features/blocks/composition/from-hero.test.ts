import { describe, expect, it } from "vitest";
import { CompositionPropsSchema, LIMITS, createDefaultSnapshot, type LayerOf } from "@/contract";
import type { PropsOf } from "../block-context";
import { compositionFromHero } from "./from-hero";
import { layoutComposition } from "./layout";

function hero(change: Partial<PropsOf<"HeroBanner">> = {}): PropsOf<"HeroBanner"> {
  const section = createDefaultSnapshot("Casa Prueba").sections.find((item) => item.type === "HeroBanner");
  if (section?.type !== "HeroBanner") throw new Error("The template has no hero");
  return { ...section.props, ...change };
}

describe("compositionFromHero", () => {
  it.each(["left", "center"] as const)("keeps the texts, the button and the picture: %s", (alignment) => {
    const source = hero({ alignment, headline: "x".repeat(LIMITS.headline.max), subheadline: "y".repeat(LIMITS.subheadline.max), ctaText: "z".repeat(LIMITS.ctaText.max) });
    const props = compositionFromHero(source);
    expect(CompositionPropsSchema.safeParse(props).error).toBeUndefined();
    const texts = props.layers.flatMap((layer) => ("text" in layer ? [layer.text] : []));
    expect(texts).toEqual([source.headline, source.subheadline, source.ctaText]);
    expect(props.layers.flatMap((layer) => (layer.kind === "image" ? [layer.assetId] : []))).toEqual([source.assetId]);
  });

  it.each(["left", "center"] as const)("reads like the hero on phones, with the picture last: %s", (alignment) => {
    const order = layoutComposition(compositionFromHero(hero({ alignment }))).layers.map(({ layer }) => layer.kind);
    expect(order).toEqual(["text", "text", "button", "image"]);
  });

  it("follows the alignment", () => {
    const aligned = (alignment: "left" | "center") => compositionFromHero(hero({ alignment })).layers.flatMap((layer) => ("align" in layer ? [layer.align] : []));
    expect(aligned("left")).toEqual(["start", "start", "start"]);
    expect(aligned("center")).toEqual(["center", "center", "center"]);
  });

  it("makes a long headline smaller, like the hero", () => {
    const sizeOf = (headline: string) => (compositionFromHero(hero({ headline })).layers.find((layer) => layer.kind === "text") as LayerOf<"text">).size;
    expect(sizeOf("x".repeat(60))).toBeLessThan(sizeOf("Short"));
  });
});
