// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type PublishedStore, type StoreSnapshot } from "@/contract";
import { verifyPublished } from "./published";
import { buildStoreMetadata } from "./store-metadata";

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
