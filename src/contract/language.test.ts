import { describe, expect, it } from "vitest";
import { createDefaultSnapshot } from "./default-template";
import { LANGUAGES } from "./catalogs";
import { summarizeDiff } from "./diff";
import { StoreSnapshotSchema } from "./snapshot";

function base(): Record<string, unknown> {
  return createDefaultSnapshot("Casa Prueba") as unknown as Record<string, unknown>;
}

describe("store language", () => {
  it("is a closed list of Spanish and English", () => {
    expect([...LANGUAGES]).toEqual(["es", "en"]);
  });

  it("is required in the snapshot and must come from the closed list", () => {
    const withoutLanguage = base();
    delete withoutLanguage.language;
    expect(StoreSnapshotSchema.safeParse(withoutLanguage).success).toBe(false);
    expect(StoreSnapshotSchema.safeParse({ ...base(), language: "fr" }).success).toBe(false);
    expect(StoreSnapshotSchema.safeParse({ ...base(), language: "es" }).success).toBe(true);
    expect(StoreSnapshotSchema.safeParse({ ...base(), language: "en" }).success).toBe(true);
  });

  it("keeps the schema version at 1.0", () => {
    expect(base().schemaVersion).toBe("1.0");
  });
});

describe("createDefaultSnapshot language", () => {
  it("defaults to English", () => {
    expect(createDefaultSnapshot("Casa Prueba").language).toBe("en");
  });

  it("writes the fixed store texts in Spanish when asked", () => {
    const snapshot = createDefaultSnapshot("Casa Prueba", "es");
    expect(snapshot.language).toBe("es");
    expect(StoreSnapshotSchema.safeParse(snapshot).success).toBe(true);
    const hero = snapshot.sections.find((section) => section.type === "HeroBanner");
    expect(hero?.type === "HeroBanner" && hero.props.ctaText).toBe("Ver colección");
  });

  it("returns a fresh object on every call", () => {
    const first = createDefaultSnapshot("Casa Prueba", "es");
    first.sections.length = 0;
    expect(createDefaultSnapshot("Casa Prueba", "es").sections).toHaveLength(5);
  });
});

describe("summarizeDiff language", () => {
  it("reports a language change", () => {
    const before = createDefaultSnapshot("Casa Prueba", "en");
    expect(summarizeDiff(before, { ...before, language: "es" })).toBe("Language changed");
  });

  it("reports nothing when the language stays the same", () => {
    const before = createDefaultSnapshot("Casa Prueba", "es");
    expect(summarizeDiff(before, createDefaultSnapshot("Casa Prueba", "es"))).toBe("No changes");
  });
});
