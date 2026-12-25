import type { CompositionProps, Place } from "@/contract";
import type { PropsOf } from "../block-context";
import { LONG_HEADLINE } from "../sections/hero-banner";

interface Arrangement {
  readonly rows: number;
  readonly photo: Place;
  readonly title: Place;
  readonly lead: Place;
  readonly button: Place;
}

const ARRANGEMENTS: Record<PropsOf<"HeroBanner">["alignment"], Arrangement> = {
  left: {
    rows: 14,
    photo: { col: 7, row: 2, w: 6, h: 12 },
    title: { col: 1, row: 3, w: 5, h: 5 },
    lead: { col: 1, row: 8, w: 5, h: 3 },
    button: { col: 1, row: 12, w: 5, h: 2 },
  },
  center: {
    rows: 28,
    photo: { col: 1, row: 10, w: 12, h: 18 },
    title: { col: 3, row: 2, w: 8, h: 3 },
    lead: { col: 3, row: 5, w: 8, h: 2 },
    button: { col: 3, row: 7, w: 8, h: 2 },
  },
};

// The same banner made of layers, so the owner can move every piece of it. On phones the picture goes last, as in the
// banner.
export function compositionFromHero(hero: PropsOf<"HeroBanner">): CompositionProps {
  const at = ARRANGEMENTS[hero.alignment];
  const align = hero.alignment === "center" ? "center" : "start";
  return {
    rows: at.rows,
    background: "background",
    layers: [
      { id: "image", kind: "image", assetId: hero.assetId, at: at.photo, phone: { order: 4 } },
      {
        id: "title",
        kind: "text",
        style: "heading",
        text: hero.headline,
        size: hero.headline.length > LONG_HEADLINE ? 6 : 7,
        color: "text",
        align,
        at: at.title,
        phone: { order: 1 },
      },
      { id: "lead", kind: "text", style: "body", text: hero.subheadline, size: 3, color: "text", align, at: at.lead, phone: { order: 2 } },
      { id: "button", kind: "button", text: hero.ctaText, size: 2, color: "primary", align, at: at.button, phone: { order: 3 } },
    ],
  };
}
