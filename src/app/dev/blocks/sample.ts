import {
  BODY_FONTS,
  HEADING_FONTS,
  LANGUAGES,
  PALETTE_IDS,
  SCALES,
  toPublicProduct,
  type Language,
  type PublicProduct,
  type PublicStore,
  type Section,
  type StoreSnapshot,
} from "@/contract";
import { createElement, type ReactElement } from "react";
import { FIXTURES } from "@/mocks/fixtures";
import type { RenderMode } from "@/features/blocks";
import { LAYER_CASES, layerSample } from "./layer-sample";
import { ThrowsOnServer } from "./throws-on-server";

// "throws": the add to cart and cart slots throw while rendering. "empty": no products.
// "nohero": no hero. "bare": no hero and no navbar. "server-client" and "server-only": an element nested in the product
// grid throws while the server renders, in a client component or in a server one. The "layers" cases put blocks made of
// layers in the place of the hero.
export const SAMPLE_CASES = [
  "default",
  "max",
  "minimal",
  "broken",
  "throws",
  "server-client",
  "server-only",
  "empty",
  "nohero",
  "bare",
  ...LAYER_CASES,
] as const;
export type SampleCase = (typeof SAMPLE_CASES)[number];

export interface BlockSample {
  readonly store: PublicStore;
  readonly products: readonly PublicProduct[];
  // Typed loosely on purpose: the broken case carries a section that the renderer must reject.
  readonly snapshot: { readonly language: Language; readonly theme: StoreSnapshot["theme"]; readonly sections: readonly unknown[] };
  readonly mode: RenderMode;
  readonly sampleCase: SampleCase;
  readonly width: number | null;
}

type Params = Readonly<Record<string, string | string[] | undefined>>;

const STORE_KEYS = ["esencia", "urbano", "nido"] as const;

// Reads one query value and keeps it only when it is one of the allowed values.
function choose<T extends string>(value: string | string[] | undefined, allowed: readonly T[], fallback: T): T {
  const candidate = Array.isArray(value) ? value[0] : value;
  return allowed.find((option) => option === candidate) ?? fallback;
}

// Exactly `length` characters of readable text, so the maximum-length case really hits each limit.
function textOf(length: number, seed = "Fresh picks for every day, delivered with care "): string {
  return seed.repeat(Math.ceil(length / seed.length)).slice(0, length).trimEnd().padEnd(length, "x");
}

// Product count for the grid tests: repeats the store's products with new ids, so any count from 1 to 12 can be shown.
function countOf(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const count = Number(raw);
  return Number.isInteger(count) && count >= 1 && count <= 12 ? count : null;
}

function withCount(products: readonly PublicProduct[], count: number | null): readonly PublicProduct[] {
  if (count === null || products.length === 0) return products;
  return Array.from({ length: count }, (_, index) => {
    const source = products[index % products.length];
    if (!source) throw new Error("Sample store has no products");
    return index < products.length ? source : { ...source, id: `${source.id}-copy-${index}` };
  });
}

// Column count of the product grid, for the grid tests. Only the three values the contract allows.
function columnsOf(value: string | string[] | undefined): 2 | 3 | 4 | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "2" ? 2 : raw === "3" ? 3 : raw === "4" ? 4 : null;
}

function withGridRules(sections: readonly unknown[], columns: 2 | 3 | 4 | null, showAll: boolean): readonly unknown[] {
  return sections.map((section) => {
    if (typeof section !== "object" || section === null || !("type" in section) || section.type !== "ProductGrid") return section;
    const props = "props" in section ? section.props : undefined;
    const rules = typeof props === "object" && props !== null ? props : {};
    return {
      ...section,
      props: {
        ...rules,
        ...(columns === null ? {} : { columns }),
        ...(showAll ? { filter: "all", featuredProductIds: [] } : {}),
      },
    };
  });
}

function widthOf(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const width = Number(raw);
  return Number.isInteger(width) && width >= 280 && width <= 1280 ? width : null;
}

// Puts an element where the grid expects the first product title, so it renders nested inside the block. Only this
// sample can do it: store data is typed as text everywhere else.
function withNestedElement(products: readonly PublicProduct[], element: ReactElement): readonly PublicProduct[] {
  return products.map((product, index) => (index === 0 ? { ...product, title: element as unknown as string } : product));
}

function ThrowsInServerComponent(): never {
  throw new Error("Sample: a server component nested in a block failed");
}

function mapSections(
  sections: readonly Section[],
  change: (section: Section) => Section,
): Section[] {
  return sections.map(change);
}

function maxCase(snapshot: StoreSnapshot, products: readonly PublicProduct[]) {
  const sections = mapSections(snapshot.sections, (section) => {
    switch (section.type) {
      case "Navbar":
        return {
          ...section,
          props: {
            ...section.props,
            storeName: textOf(60),
            links: section.props.links.map((link) => ({ ...link, label: textOf(30) })).slice(0, 4),
          },
        };
      case "HeroBanner":
        return {
          ...section,
          props: { ...section.props, headline: textOf(80), subheadline: textOf(160), ctaText: textOf(30) },
        };
      // The layers have their own longest case.
      case "Composition":
        return section;
      case "ProductGrid":
        return { ...section, props: { ...section.props, title: textOf(60) } };
      case "TrustBadges":
        return {
          ...section,
          props: {
            badges: section.props.badges.map((badge) => ({ ...badge, text: textOf(40) })).slice(0, 4),
          },
        };
      case "Footer":
        return { ...section, props: { ...section.props, text: textOf(200), contact: textOf(120) } };
    }
  });
  const longProducts = products.map((product, index) => ({
    ...product,
    title: textOf(120, `Product ${index + 1} with a very long descriptive name for the catalogue `),
    category: textOf(60, "Category name "),
  }));
  return { snapshot: { ...snapshot, sections }, products: longProducts };
}

function minimalCase(snapshot: StoreSnapshot, products: readonly PublicProduct[]) {
  const sections = mapSections(snapshot.sections, (section) => {
    switch (section.type) {
      case "Navbar":
        return { ...section, props: { ...section.props, storeName: "Ab", links: [] } };
      case "HeroBanner":
        return { ...section, props: { ...section.props, headline: "A", subheadline: "B", ctaText: "C" } };
      case "Composition":
        return section;
      case "ProductGrid":
        return { ...section, props: { ...section.props, title: "P", filter: "all", featuredProductIds: [] } };
      case "TrustBadges":
        return { ...section, props: { badges: [{ icon: "secure", text: "X" }, { icon: "quality", text: "Y" }] } };
      case "Footer":
        return { ...section, props: { ...section.props, text: "Z", contact: "Q", links: [] } };
    }
  });
  return { snapshot: { ...snapshot, sections }, products: products.slice(0, 1) };
}

function brokenCase(snapshot: StoreSnapshot) {
  // The trust block has no badges, which breaks its schema. The rest of the store must still render.
  const sections: readonly unknown[] = snapshot.sections.map((section) =>
    section.type === "TrustBadges" ? { ...section, props: { badges: [] } } : section,
  );
  return { snapshot: { ...snapshot, sections } };
}

function withoutSections(snapshot: StoreSnapshot, ...types: Section["type"][]): StoreSnapshot {
  return { ...snapshot, sections: snapshot.sections.filter((section) => !types.includes(section.type)) };
}

function variantOf(sampleCase: SampleCase, base: StoreSnapshot, products: readonly PublicProduct[]) {
  switch (sampleCase) {
    case "max":
      return maxCase(base, products);
    case "minimal":
      return minimalCase(base, products);
    case "broken":
      return { snapshot: brokenCase(base).snapshot, products };
    case "empty":
      return { snapshot: base, products: [] };
    case "nohero":
      return { snapshot: withoutSections(base, "HeroBanner"), products };
    case "bare":
      return { snapshot: withoutSections(base, "HeroBanner", "Navbar"), products };
    case "server-client":
      return { snapshot: base, products: withNestedElement(products, createElement(ThrowsOnServer)) };
    case "server-only":
      return { snapshot: base, products: withNestedElement(products, createElement(ThrowsInServerComponent)) };
    case "layers":
    case "layers-collage":
    case "layers-longest":
      return { snapshot: { ...base, sections: layerSample(sampleCase, base.sections, base.theme) }, products };
    case "default":
    case "throws":
      return { snapshot: base, products };
  }
}

// Builds the sample store from the query. Unknown values fall back to safe defaults.
export function buildSample(params: Params): BlockSample {
  const entry = FIXTURES.stores.find(
    (candidate) => candidate.store.id === `store-${choose(params.store, STORE_KEYS, "esencia")}`,
  );
  if (!entry) throw new Error("Sample store fixture is missing");

  const language = choose<Language>(params.language, LANGUAGES, "en");
  const palette = choose(params.palette, PALETTE_IDS, entry.draftSnapshot.theme.paletteId);
  const alignment = choose(params.alignment, ["left", "center"] as const, "left");
  const sampleCase = choose(params.case, SAMPLE_CASES, "default");
  const mode = choose<RenderMode>(params.mode, ["preview", "live"], "preview");

  const base: StoreSnapshot = {
    ...structuredClone(entry.draftSnapshot),
    language,
    theme: {
      ...entry.draftSnapshot.theme,
      paletteId: palette,
      headingFont: choose(params.heading, HEADING_FONTS, entry.draftSnapshot.theme.headingFont),
      bodyFont: choose(params.body, BODY_FONTS, entry.draftSnapshot.theme.bodyFont),
      scale: choose(params.scale, SCALES, entry.draftSnapshot.theme.scale),
    },
    sections: entry.draftSnapshot.sections.map((section) =>
      section.type === "HeroBanner" ? { ...section, props: { ...section.props, alignment } } : section,
    ),
  };
  const products = FIXTURES.products.filter((product) => product.storeId === entry.store.id).map(toPublicProduct);

  const built = variantOf(sampleCase, base, withCount(products, countOf(params.count)));
  const columns = columnsOf(params.columns);
  // A requested count shows every product in the grid, not only the featured ones the store was saved with.
  const showAll = countOf(params.count) !== null;
  const sections = columns === null && !showAll ? built.snapshot.sections : withGridRules(built.snapshot.sections, columns, showAll);
  const shown = built.products ?? [];

  return {
    store: { slug: entry.store.slug, name: entry.store.name, currency: entry.store.currency, whatsappPhone: entry.store.whatsappPhone },
    products: shown,
    snapshot: { ...built.snapshot, sections },
    mode,
    sampleCase,
    width: widthOf(params.width),
  };
}
