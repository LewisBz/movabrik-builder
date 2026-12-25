import { LIMITS, type CompositionProps, type Layer, type Section, type Theme } from "@/contract";
import { compositionFromHero } from "@/features/blocks/composition/from-hero";

// "layers": the hero of the store turned into layers. "layers-collage": every kind of layer, on every kind of ground.
// "layers-longest": the longest texts, in the largest size, in narrow columns.
export const LAYER_CASES = ["layers", "layers-collage", "layers-longest"] as const;
export type LayerCase = (typeof LAYER_CASES)[number];

const COLLAGE: CompositionProps = {
  rows: 17,
  background: "surface",
  layers: [
    { id: "glow", kind: "shape", form: "ellipse", color: "primary", at: { col: 6, row: 1, w: 7, h: 15 } },
    { id: "photo", kind: "image", assetId: "perfume-gold-02", at: { col: 7, row: 3, w: 5, h: 12 } },
    { id: "tag", kind: "badge", text: "Edición limitada", size: 1, color: "surface", align: "end", at: { col: 9, row: 4, w: 3, h: 1 } },
    { id: "title", kind: "text", style: "heading", text: "Fragancias que te acompañan", size: 8, color: "text", align: "start", at: { col: 1, row: 3, w: 7, h: 5 } },
    { id: "lead", kind: "text", style: "body", text: "Notas de oud, ámbar y vainilla.\nHechas a mano en lotes pequeños.", size: 3, color: "muted", align: "start", at: { col: 1, row: 9, w: 5, h: 2 } },
    { id: "cta", kind: "button", text: "Ver la colección", size: 2, color: "primary", align: "start", at: { col: 1, row: 12, w: 4, h: 2 } },
    { id: "caption", kind: "text", style: "body", text: "Oud Al Lail, 100 ml", size: 1, color: "accent", align: "end", at: { col: 9, row: 13, w: 3, h: 1 } },
  ],
};

const CARD: CompositionProps = {
  rows: 12,
  background: "background",
  layers: [
    { id: "card", kind: "shape", form: "box", color: "primary", at: { col: 1, row: 2, w: 12, h: 10 } },
    { id: "card-title", kind: "text", style: "heading", text: "Envío gratis esta semana", size: 6, color: "text", align: "center", at: { col: 2, row: 4, w: 10, h: 2 } },
    { id: "card-text", kind: "text", style: "body", text: "En compras desde $150.000, a toda Colombia.", size: 2, color: "muted", align: "center", at: { col: 2, row: 6, w: 10, h: 1 } },
    { id: "card-cta", kind: "button", text: "Comprar ahora", size: 2, color: "primary", align: "center", at: { col: 2, row: 8, w: 10, h: 2 } },
  ],
};

const WORDS = "Extraordinariamente internacionalización electrodomésticos ";
const longest = (length: number) => WORDS.repeat(length).slice(0, length);

const LONGEST: CompositionProps = {
  rows: 24,
  background: "background",
  layers: [
    { id: "wall", kind: "image", assetId: "fashion-linen-01", at: { col: 1, row: 1, w: 12, h: 12 } },
    ...([1, 5, 9] as const).map((col, index): Layer => ({
      id: `title-${index}`,
      kind: "text",
      style: "heading",
      text: longest(LIMITS.layerText.max),
      size: 10,
      color: "text",
      align: "start",
      at: { col, row: 2, w: 4, h: 4 },
    })),
    { id: "narrow", kind: "text", style: "heading", text: "Internacionalización", size: 10, color: "accent", align: "end", at: { col: 6, row: 14, w: 2, h: 2 } },
    { id: "badge", kind: "badge", text: longest(LIMITS.trustText.max), size: 10, color: "primary", align: "center", at: { col: 1, row: 17, w: 3, h: 2 } },
    { id: "cta", kind: "button", text: longest(LIMITS.ctaText.max), size: 10, color: "surface", align: "end", at: { col: 10, row: 17, w: 3, h: 2 } },
    { id: "body", kind: "text", style: "body", text: longest(LIMITS.layerText.max), size: 0, color: "muted", align: "center", at: { col: 4, row: 20, w: 6, h: 3 } },
  ],
};

export function layerSample(sampleCase: LayerCase, sections: readonly Section[], theme: Theme): Section[] {
  return sections.flatMap((section): Section[] => {
    if (section.type !== "HeroBanner") return [section];
    if (sampleCase === "layers") return [{ id: section.id, type: "Composition", props: compositionFromHero(section.props, theme) }];
    if (sampleCase === "layers-longest") return [{ id: section.id, type: "Composition", props: LONGEST }];
    return [
      { id: section.id, type: "Composition", props: COLLAGE },
      { id: "card", type: "Composition", props: CARD },
    ];
  });
}
