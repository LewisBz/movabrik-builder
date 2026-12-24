import { describe, expect, it } from "vitest";
import { createDefaultSnapshot } from "./default-template";
import { LIMITS } from "./limits";
import { SectionSchema, StoreSnapshotSchema, ThemeSchema, validateSnapshot } from "./index";

const PRODUCT_IDS = ["prod_01", "prod_02", "prod_03"];

function base(): Record<string, unknown> {
  return createDefaultSnapshot("Casa Prueba") as unknown as Record<string, unknown>;
}

function sections(snapshot: Record<string, unknown>): Record<string, unknown>[] {
  return snapshot.sections as Record<string, unknown>[];
}

function withSection(section: Record<string, unknown>, snapshot = base()): Record<string, unknown> {
  return { ...snapshot, sections: [...sections(snapshot), section] };
}

describe("StoreSnapshotSchema: valid input", () => {
  it("accepts the default template", () => {
    expect(StoreSnapshotSchema.safeParse(createDefaultSnapshot("Casa Prueba")).success).toBe(true);
  });

  it("requires schemaVersion to be exactly 1.0", () => {
    expect(StoreSnapshotSchema.safeParse({ ...base(), schemaVersion: "1.1" }).success).toBe(false);
    expect(StoreSnapshotSchema.safeParse({ ...base(), schemaVersion: 1 }).success).toBe(false);
  });

  it("accepts between 1 and 10 sections", () => {
    const one = { ...base(), sections: [sections(base())[2]] };
    expect(StoreSnapshotSchema.safeParse(one).success).toBe(true);
    expect(StoreSnapshotSchema.safeParse({ ...base(), sections: [] }).success).toBe(false);

    const eleven = Array.from({ length: 11 }, (_, index) => ({
      id: `trust-${index}`,
      type: "TrustBadges",
      props: { badges: [{ icon: "secure", text: "Secure" }, { icon: "returns", text: "Returns" }] },
    }));
    expect(StoreSnapshotSchema.safeParse({ ...base(), sections: eleven }).success).toBe(false);
  });
});

describe("StoreSnapshotSchema: strictness", () => {
  it.each([
    ["snapshot", (s: Record<string, unknown>) => ({ ...s, colors: {} })],
    ["theme", (s: Record<string, unknown>) => ({ ...s, theme: { ...(s.theme as object), colors: {} } })],
    ["section", (s: Record<string, unknown>) => ({ ...s, sections: [{ ...sections(s)[0], extra: 1 }, ...sections(s).slice(1)] })],
    ["props", (s: Record<string, unknown>) => ({ ...s, sections: [{ ...sections(s)[0], props: { ...(sections(s)[0]?.props as object), imageUrl: "https://example.test/a.png" } }, ...sections(s).slice(1)] })],
  ])("rejects unknown keys at the %s level", (_, mutate) => {
    expect(StoreSnapshotSchema.safeParse(mutate(base())).success).toBe(false);
  });

  it("rejects an unknown block type", () => {
    const snapshot = withSection({ id: "x1", type: "Carousel", props: {} });
    expect(StoreSnapshotSchema.safeParse(snapshot).success).toBe(false);
  });

  it("rejects a free colour in the theme and any palette outside the closed list", () => {
    const theme = base().theme as Record<string, unknown>;
    expect(ThemeSchema.safeParse({ ...theme, colors: { primary: "#FF3000" } }).success).toBe(false);
    expect(ThemeSchema.safeParse({ ...theme, paletteId: "neon-pink" }).success).toBe(false);
    expect(ThemeSchema.safeParse({ ...theme, headingFont: "Comic Sans MS" }).success).toBe(false);
  });

  it("rejects an assetId that does not exist and any URL in its place", () => {
    const hero = { id: "hero", type: "HeroBanner", props: { ...heroProps(), assetId: "not-in-manifest" } };
    expect(StoreSnapshotSchema.safeParse({ ...base(), sections: [hero] }).success).toBe(false);

    const url = { id: "hero", type: "HeroBanner", props: { ...heroProps(), assetId: "https://cdn.example.test/a.jpg" } };
    expect(StoreSnapshotSchema.safeParse({ ...base(), sections: [url] }).success).toBe(false);
  });
});

describe("StoreSnapshotSchema: section rules", () => {
  it("rejects duplicate section ids", () => {
    const list = sections(base());
    const duplicated = { ...base(), sections: [...list, { ...list[2], id: list[0]?.id }] };
    expect(StoreSnapshotSchema.safeParse(duplicated).success).toBe(false);
  });

  it("allows at most one Navbar, placed first", () => {
    const navbar = sections(base())[0];
    const twice = { ...base(), sections: [navbar, navbar] };
    expect(StoreSnapshotSchema.safeParse(twice).success).toBe(false);

    const misplaced = { ...base(), sections: [sections(base())[2], navbar] };
    expect(StoreSnapshotSchema.safeParse(misplaced).success).toBe(false);
  });

  it("allows at most one Footer, placed last", () => {
    const footer = sections(base())[4];
    const misplaced = { ...base(), sections: [footer, sections(base())[2]] };
    expect(StoreSnapshotSchema.safeParse(misplaced).success).toBe(false);
  });

  it("rejects navigation links that point to a missing section", () => {
    const snapshot = base();
    const navbar = sections(snapshot)[0] as { props: { links: { label: string; targetSectionId: string }[] } };
    navbar.props.links[0] = { label: "Missing", targetSectionId: "no-such-section" };
    expect(StoreSnapshotSchema.safeParse(snapshot).success).toBe(false);
  });
});

describe("section props", () => {
  it("accepts 2, 3 or 4 product columns only", () => {
    const grid = (columns: number) => ({
      id: "grid",
      type: "ProductGrid",
      props: { title: "Products", columns, showPrice: true, filter: "all", featuredProductIds: [] },
    });
    expect(SectionSchema.safeParse(grid(3)).success).toBe(true);
    expect(SectionSchema.safeParse(grid(1)).success).toBe(false);
    expect(SectionSchema.safeParse(grid(5)).success).toBe(false);
  });

  it("limits featured products to 12 and their ids to be unique", () => {
    const ids = (count: number) => Array.from({ length: count }, (_, i) => `prod_${i}`);
    const grid = (featuredProductIds: string[]) => ({
      id: "grid",
      type: "ProductGrid",
      props: { title: "Products", columns: 2, showPrice: false, filter: "featured", featuredProductIds },
    });
    expect(SectionSchema.safeParse(grid(ids(12))).success).toBe(true);
    expect(SectionSchema.safeParse(grid(ids(13))).success).toBe(false);
    expect(SectionSchema.safeParse(grid(["prod_1", "prod_1"])).success).toBe(false);
  });

  it("limits navbar and footer links to four", () => {
    const links = Array.from({ length: 5 }, (_, i) => ({ label: `Link ${i}`, targetSectionId: "hero" }));
    const navbar = { id: "nav", type: "Navbar", props: { storeName: "Store", links, showCart: true } };
    expect(SectionSchema.safeParse(navbar).success).toBe(false);
  });

  it("requires 2 to 4 trust badges with an icon from the closed list", () => {
    const badges = (count: number, icon = "secure") =>
      Array.from({ length: count }, () => ({ icon, text: "Badge" }));
    const section = (list: unknown[]) => ({ id: "trust", type: "TrustBadges", props: { badges: list } });
    expect(SectionSchema.safeParse(section(badges(1))).success).toBe(false);
    expect(SectionSchema.safeParse(section(badges(2))).success).toBe(true);
    expect(SectionSchema.safeParse(section(badges(4))).success).toBe(true);
    expect(SectionSchema.safeParse(section(badges(5))).success).toBe(false);
    expect(SectionSchema.safeParse(section(badges(2, "fireworks"))).success).toBe(false);
  });

  it("accepts only left or center alignment for the hero", () => {
    const hero = (alignment: string) => ({ id: "hero", type: "HeroBanner", props: { ...heroProps(), alignment } });
    expect(SectionSchema.safeParse(hero("left")).success).toBe(true);
    expect(SectionSchema.safeParse(hero("right")).success).toBe(false);
  });
});

describe("text limits", () => {
  it("trims text and rejects blank strings", () => {
    const parsed = SectionSchema.parse({
      id: "hero",
      type: "HeroBanner",
      props: { ...heroProps(), headline: "  Fragrances  " },
    });
    expect(parsed.type === "HeroBanner" && parsed.props.headline).toBe("Fragrances");
    expect(SectionSchema.safeParse({ id: "hero", type: "HeroBanner", props: { ...heroProps(), headline: "   " } }).success).toBe(false);
  });

  it("accepts the maximum headline length and rejects one character more", () => {
    const at = "a".repeat(LIMITS.headline.max);
    const over = "a".repeat(LIMITS.headline.max + 1);
    expect(SectionSchema.safeParse({ id: "hero", type: "HeroBanner", props: { ...heroProps(), headline: at } }).success).toBe(true);
    expect(SectionSchema.safeParse({ id: "hero", type: "HeroBanner", props: { ...heroProps(), headline: over } }).success).toBe(false);
  });
});

describe("validateSnapshot", () => {
  it("returns ok with the typed snapshot for valid input", () => {
    const result = validateSnapshot(createDefaultSnapshot("Casa Prueba"), PRODUCT_IDS);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.schemaVersion).toBe("1.0");
  });

  it("rejects featured products that are not in the catalogue", () => {
    const snapshot = base();
    const grid = sections(snapshot)[2] as { props: { filter: string; featuredProductIds: string[] } };
    grid.props.filter = "featured";
    grid.props.featuredProductIds = ["prod_01", "prod_foreign"];
    const result = validateSnapshot(snapshot, PRODUCT_IDS);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues.some((issue) => issue.message.includes("prod_foreign"))).toBe(true);
    }
  });

  it("returns issues instead of throwing for garbage input", () => {
    for (const input of [null, undefined, 42, "snapshot", [], { schemaVersion: "1.0" }]) {
      const result = validateSnapshot(input, PRODUCT_IDS);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.issues.length).toBeGreaterThan(0);
    }
  });

  it("accepts any iterable of product ids", () => {
    const grid = sections(base())[2] as { props: { filter: string; featuredProductIds: string[] } };
    grid.props.featuredProductIds = ["prod_02"];
    const result = validateSnapshot(base(), new Set(PRODUCT_IDS));
    expect(result.ok).toBe(true);
  });
});

function heroProps(): Record<string, unknown> {
  return {
    headline: "Fragrances that define you",
    subheadline: "Long-lasting scents, delivered to your door",
    ctaText: "Shop now",
    assetId: "perfume-dark-01",
    alignment: "left",
  };
}
