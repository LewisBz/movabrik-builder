// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type CompositionProps, type PublishedStore, type Section, type StoreSnapshot } from "@/contract";
import { compositionFromHero } from "@/features/blocks/composition/from-hero";
import { verifyPublished } from "./published";
import { buildStoreMetadata, buildStoreViewport } from "./store-metadata";

const ORIGIN = "https://shop.example.test";

function found(snapshot: StoreSnapshot = createDefaultSnapshot("Casa Prueba")) {
  const published: PublishedStore = {
    store: { slug: "casa-prueba", name: "Casa Prueba", currency: "COP", whatsappPhone: null },
    snapshot,
    products: [],
  };
  const verified = verifyPublished(published);
  if (!verified) throw new Error("fixture snapshot is invalid");
  return { status: "found" as const, store: verified };
}

describe("buildStoreMetadata for a found store", () => {
  it("uses the store name as the title and the hero subheadline as the description", () => {
    const snapshot = createDefaultSnapshot("Casa Prueba");
    const hero = snapshot.sections.find((section) => section.type === "HeroBanner");
    const metadata = buildStoreMetadata("casa-prueba", found(snapshot), ORIGIN);
    expect(metadata.title).toBe("Casa Prueba");
    if (hero?.type === "HeroBanner") expect(metadata.description).toBe(hero.props.subheadline);
  });

  it("gives an absolute hero image URL in Open Graph and a canonical path", () => {
    const metadata = buildStoreMetadata("casa-prueba", found(), ORIGIN);
    const images = metadata.openGraph && "images" in metadata.openGraph ? metadata.openGraph.images : undefined;
    const first = Array.isArray(images) ? images[0] : undefined;
    const url = typeof first === "object" && first !== null && "url" in first ? String(first.url) : "";
    expect(url.startsWith(`${ORIGIN}/assets/`)).toBe(true);
    expect(metadata.alternates?.canonical).toBe("/s/casa-prueba");
  });

  it("reads them from the layers when the owner customized the banner", () => {
    const snapshot = createDefaultSnapshot("Casa Prueba");
    const customized = {
      ...snapshot,
      sections: snapshot.sections.map((section): Section =>
        section.type === "HeroBanner" ? { id: section.id, type: "Composition", props: compositionFromHero(section.props, snapshot.theme) } : section,
      ),
    };
    expect(buildStoreMetadata("casa-prueba", found(customized), ORIGIN)).toEqual(buildStoreMetadata("casa-prueba", found(snapshot), ORIGIN));
  });

  it("leaves out the layers that nobody sees", () => {
    const base = createDefaultSnapshot("Casa Prueba");
    const at = { col: 1, row: 1, w: 12, h: 2 };
    const text = { kind: "text", style: "body", size: 3, color: "text", align: "start", at } as const;
    const props: CompositionProps = {
      rows: 4,
      background: "background",
      layers: [
        { ...text, id: "old", text: "Old offer", hidden: true },
        { ...text, id: "new", text: "New offer" },
      ],
    };
    const metadata = buildStoreMetadata("casa-prueba", found({ ...base, sections: [{ id: "design", type: "Composition", props }] }), ORIGIN);
    expect(metadata.description).toBe("New offer");
    expect(metadata.openGraph).toMatchObject({ images: undefined });
  });

  it("is indexable", () => {
    const metadata = buildStoreMetadata("casa-prueba", found(), ORIGIN);
    expect(metadata.robots).toBeUndefined();
  });
});

describe("buildStoreMetadata for a missing store", () => {
  it("is not indexed and carries no store data", () => {
    const metadata = buildStoreMetadata("nope", { status: "missing" }, ORIGIN);
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.openGraph).toBeUndefined();
    expect(metadata.title).toBe("Store not available");
  });
});

describe("the bars of a phone's browser", () => {
  it("take the background of the store, and its light or dark scheme", () => {
    const snapshot = createDefaultSnapshot("Casa Prueba");
    const dark = buildStoreViewport(found({ ...snapshot, theme: { ...snapshot.theme, paletteId: "midnight-gold" } }));
    const light = buildStoreViewport(found({ ...snapshot, theme: { ...snapshot.theme, paletteId: "ivory-ink" } }));
    expect(dark.colorScheme).toBe("dark");
    expect(light.colorScheme).toBe("light");
    expect(dark.themeColor).toMatch(/^#[0-9a-f]{6}$/i);
    expect(dark.themeColor).not.toBe(light.themeColor);
  });

  it("stay as they are for a store that does not exist", () => {
    expect(buildStoreViewport({ status: "missing" })).toEqual({});
  });
});
