import { describe, expect, it } from "vitest";
import { LANGUAGES, SECTION_TYPES, SectionSchema, createDefaultSnapshot, type Section } from "@/contract";
import { BLOCK_REGISTRY } from "./block-registry";

const { theme } = createDefaultSnapshot("Casa Prueba");

describe("BLOCK_REGISTRY", () => {
  it("has an entry for every section type", () => {
    expect(Object.keys(BLOCK_REGISTRY).sort()).toEqual([...SECTION_TYPES].sort());
  });

  it("gives every entry a short one-line label and description", () => {
    for (const type of SECTION_TYPES) {
      const entry = BLOCK_REGISTRY[type];
      expect(entry.label.trim().length, type).toBeGreaterThan(0);
      expect(entry.description.trim().length, type).toBeGreaterThan(0);
      expect(entry.description.includes("\n"), type).toBe(false);
      expect(entry.description.length, type).toBeLessThanOrEqual(120);
    }
  });

  it("keeps the Navbar first and single, and the Footer last and single", () => {
    expect(BLOCK_REGISTRY.Navbar.placement).toBe("first");
    expect(BLOCK_REGISTRY.Navbar.repeatable).toBe(false);
    expect(BLOCK_REGISTRY.Footer.placement).toBe("last");
    expect(BLOCK_REGISTRY.Footer.repeatable).toBe(false);
  });

  it("lets the other blocks sit anywhere and repeat", () => {
    for (const type of ["HeroBanner", "ProductGrid", "TrustBadges"] as const) {
      expect(BLOCK_REGISTRY[type].placement, type).toBe("any");
      expect(BLOCK_REGISTRY[type].repeatable, type).toBe(true);
    }
  });

  it.each(LANGUAGES.flatMap((language) => SECTION_TYPES.map((type) => [language, type] as const)))(
    "creates props that pass the schema for %s %s",
    (language, type) => {
      const props = BLOCK_REGISTRY[type].createProps(language, theme);
      const parsed = BLOCK_REGISTRY[type].propsSchema.safeParse(props);
      expect(parsed.success).toBe(true);
      const section: Section = { id: `${type.toLowerCase()}-1`, type, props } as Section;
      expect(SectionSchema.safeParse(section).success).toBe(true);
    },
  );

  it("creates Spanish default texts for Spanish stores", () => {
    const hero = BLOCK_REGISTRY.HeroBanner.createProps("es", theme);
    const english = BLOCK_REGISTRY.HeroBanner.createProps("en", theme);
    expect(hero.ctaText).not.toBe(english.ctaText);
    expect(hero.headline).not.toBe(english.headline);
  });

  it("returns a fresh object from every factory call", () => {
    const first = BLOCK_REGISTRY.TrustBadges.createProps("en", theme);
    first.badges.length = 0;
    expect(BLOCK_REGISTRY.TrustBadges.createProps("en", theme).badges.length).toBeGreaterThan(0);
  });
});
