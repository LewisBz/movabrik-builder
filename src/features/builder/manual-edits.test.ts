import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, validateSnapshot, PALETTES, HEADING_FONTS, BODY_FONTS, SCALES, RADII, SECTION_TYPES, MAX_SECTIONS, type SectionType, type StoreSnapshot } from "@/contract";
import { BLOCK_REGISTRY } from "@/features/blocks/block-registry";
import {
  addSection,
  moveBlockedReason,
  moveSection,
  nextSectionId,
  removeSection,
  sectionHint,
  setLanguage,
  setNavbarName,
  setSectionProps,
  setTheme,
  summarizeChange,
  type EditResult,
} from "./manual-edits";

const PRODUCTS = ["p-1", "p-2", "p-3"];

function base(): StoreSnapshot {
  return createDefaultSnapshot("Test store", "en");
}

function ok(result: EditResult): StoreSnapshot {
  if (!result.ok) throw new Error(`Expected success, got: ${result.reason}`);
  return result.snapshot;
}

// Small seeded generator, so every run of the property tests replays the same sequences.
function generator(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return {
    int: (max: number) => Math.floor(next() * max),
    pick: <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
    text: (length: number) => Array.from({ length }, () => String.fromCharCode(97 + Math.floor(next() * 26))).join(""),
  };
}

describe("moveSection", () => {
  it("keeps the Navbar first and the Footer last", () => {
    const snapshot = base();
    expect(moveBlockedReason(snapshot, "nav", 1)).toBe("The Header always stays first.");
    expect(moveBlockedReason(snapshot, "footer", -1)).toBe("The Footer always stays last.");
    expect(moveBlockedReason(snapshot, "hero", -1)).toBe("The Header always stays first.");
    expect(moveBlockedReason(snapshot, "products", 1)).toBeNull();
  });

  it("writes the same reasons in Spanish when asked", () => {
    expect(moveBlockedReason(base(), "nav", 1, "es")).toBe("El encabezado siempre queda primero.");
  });

  it("swaps a block with its neighbour", () => {
    const moved = ok(moveSection(base(), "products", -1, PRODUCTS));
    expect(moved.sections.map((section) => section.id)).toEqual(["nav", "products", "hero", "trust", "footer"]);
  });

  it("refuses a block that is not in the store", () => {
    const result = moveSection(base(), "missing", 1, PRODUCTS);
    expect(result.ok).toBe(false);
  });
});

describe("addSection", () => {
  it("places a new block before the Footer and gives it a free id", () => {
    const added = ok(addSection(base(), "HeroBanner", PRODUCTS));
    expect(added.sections.map((section) => section.id)).toEqual(["nav", "hero", "products", "trust", "hero-2", "footer"]);
  });

  it("refuses a second Navbar or Footer", () => {
    expect(addSection(base(), "Navbar", PRODUCTS)).toMatchObject({ ok: false, reason: "Header is already in the store." });
    expect(addSection(base(), "Footer", PRODUCTS)).toMatchObject({ ok: false, reason: "Footer is already in the store." });
  });

  it("refuses past the limit", () => {
    let snapshot = base();
    while (snapshot.sections.length < MAX_SECTIONS) snapshot = ok(addSection(snapshot, "TrustBadges", PRODUCTS));
    expect(addSection(snapshot, "HeroBanner", PRODUCTS)).toMatchObject({ ok: false, reason: `A store can have at most ${MAX_SECTIONS} sections.` });
  });
});

describe("removeSection", () => {
  it("removes the links that pointed at the removed block and counts them", () => {
    const snapshot = ok(addSection(base(), "TrustBadges", PRODUCTS));
    const result = removeSection(snapshot, "trust", PRODUCTS);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.removedLinks).toBe(1);
    const navbar = result.snapshot.sections[0];
    expect(navbar?.type === "Navbar" ? navbar.props.links.map((link) => link.targetSectionId) : []).toEqual(["products"]);
  });

  it("never leaves the store empty", () => {
    const snapshot = { ...base(), sections: [base().sections[4] as StoreSnapshot["sections"][number]] };
    expect(removeSection(snapshot, "footer", PRODUCTS)).toMatchObject({ ok: false, reason: "A store needs at least one section." });
  });
});

describe("setSectionProps, setTheme, setLanguage", () => {
  it("writes the props of a block of the same type only", () => {
    const hero = base().sections[1];
    if (hero?.type !== "HeroBanner") throw new Error("fixture");
    const edited = ok(setSectionProps(base(), "hero", "HeroBanner", { ...hero.props, headline: "New headline" }, PRODUCTS));
    expect(edited.sections[1]).toMatchObject({ props: { headline: "New headline" } });
    expect(setSectionProps(base(), "hero", "Footer", hero.props, PRODUCTS).ok).toBe(false);
  });

  it("refuses a value the contract does not allow", () => {
    const hero = base().sections[1];
    if (hero?.type !== "HeroBanner") throw new Error("fixture");
    const result = setSectionProps(base(), "hero", "HeroBanner", { ...hero.props, headline: "" }, PRODUCTS);
    expect(result.ok).toBe(false);
  });

  it("changes the theme and the language", () => {
    expect(ok(setTheme(base(), { paletteId: "ocean-breeze" }, PRODUCTS)).theme.paletteId).toBe("ocean-breeze");
    expect(ok(setLanguage(base(), "es", PRODUCTS)).language).toBe("es");
  });
});

describe("property: any sequence of manual edits keeps the snapshot valid", () => {
  for (const seed of [1, 7, 42, 2026]) {
    it(`seed ${seed}`, () => {
      const random = generator(seed);
      let snapshot = base();
      let applied = 0;

      for (let step = 0; step < 300; step += 1) {
        const before = snapshot;
        const action = random.int(6);
        let result: EditResult;

        if (action === 0) {
          const section = random.pick(snapshot.sections);
          result = moveSection(snapshot, section.id, random.pick([-1, 1] as const), PRODUCTS);
        } else if (action === 1) {
          result = addSection(snapshot, random.pick(SECTION_TYPES as readonly SectionType[]), PRODUCTS);
        } else if (action === 2) {
          const section = random.pick(snapshot.sections);
          const removed = removeSection(snapshot, section.id, PRODUCTS);
          result = removed.ok ? { ok: true, snapshot: removed.snapshot } : removed;
        } else if (action === 3) {
          const section = random.pick(snapshot.sections);
          const defaults = BLOCK_REGISTRY[section.type].createProps(snapshot.language, snapshot.theme);
          const props = editedProps(section.type, defaults, random, PRODUCTS);
          result = setSectionProps(snapshot, section.id, section.type, props, PRODUCTS);
        } else if (action === 4) {
          result = setTheme(
            snapshot,
            { paletteId: random.pick(PALETTES).id, headingFont: random.pick(HEADING_FONTS), bodyFont: random.pick(BODY_FONTS), scale: random.pick(SCALES), radius: random.pick(RADII) },
            PRODUCTS,
          );
        } else {
          result = setLanguage(snapshot, random.pick(["es", "en"] as const), PRODUCTS);
        }

        if (result.ok) {
          applied += 1;
          snapshot = result.snapshot;
        } else {
          // A refused edit changes nothing.
          expect(snapshot).toBe(before);
        }

        expect(validateSnapshot(snapshot, PRODUCTS).ok).toBe(true);
        expect(snapshot.sections.length).toBeGreaterThanOrEqual(1);
        expect(snapshot.sections.length).toBeLessThanOrEqual(MAX_SECTIONS);
        expect(snapshot.sections.filter((section) => section.type === "Navbar").length).toBeLessThanOrEqual(1);
        const navbarAt = snapshot.sections.findIndex((section) => section.type === "Navbar");
        if (navbarAt !== -1) expect(navbarAt).toBe(0);
        const footerAt = snapshot.sections.findIndex((section) => section.type === "Footer");
        if (footerAt !== -1) expect(footerAt).toBe(snapshot.sections.length - 1);
      }

      expect(applied).toBeGreaterThan(50);
    });
  }
});

// Random valid props for a block: text changed within its limits, or a list drawn from the known products.
function editedProps(type: SectionType, props: ReturnType<(typeof BLOCK_REGISTRY)[SectionType]["createProps"]>, random: ReturnType<typeof generator>, products: readonly string[]) {
  if (type === "HeroBanner" && "headline" in props) return { ...props, headline: random.text(1 + random.int(20)) };
  if (type === "ProductGrid" && "featuredProductIds" in props) {
    const count = random.int(products.length + 1);
    return { ...props, featuredProductIds: products.slice(0, count) };
  }
  return props;
}

describe("summarizeChange", () => {
  it("describes what changed in plain words", () => {
    const snapshot = base();
    const hero = snapshot.sections[1];
    if (hero?.type !== "HeroBanner") throw new Error("fixture");
    const edited = ok(setSectionProps(snapshot, "hero", "HeroBanner", { ...hero.props, headline: "Shoes" }, PRODUCTS));
    expect(summarizeChange(snapshot, edited)).toBe("Edited main banner");
    expect(summarizeChange(snapshot, ok(moveSection(snapshot, "products", -1, PRODUCTS)))).toBe("Reordered sections");
    expect(summarizeChange(snapshot, ok(setTheme(snapshot, { scale: "lg" }, PRODUCTS)))).toBe("Changed the design");
    expect(summarizeChange(snapshot, snapshot)).toBe("Manual edit");
  });

  it("stays within the version message limit", () => {
    const snapshot = base();
    let changed = snapshot;
    for (const type of ["HeroBanner", "TrustBadges", "ProductGrid", "HeroBanner", "TrustBadges"] as const) {
      changed = ok(addSection(changed, type, PRODUCTS));
    }
    changed = ok(setTheme(changed, { scale: "lg" }, PRODUCTS));
    changed = ok(setLanguage(changed, "es", PRODUCTS));
    const note = summarizeChange(snapshot, changed);
    expect(note.length).toBeLessThanOrEqual(120);
    expect(note.endsWith("...")).toBe(true);
  });
});

describe("nextSectionId and sectionHint", () => {
  it("numbers a taken id", () => {
    expect(nextSectionId("Footer", base().sections)).toBe("footer-2");
    expect(nextSectionId("ProductGrid", [])).toBe("products");
  });

  it("gives the text the list shows", () => {
    expect(sectionHint(base().sections[0] as StoreSnapshot["sections"][number])).toBe("Test store");
  });
});

describe("setNavbarName", () => {
  it("writes the store name into the Navbar", () => {
    const renamed = ok(setNavbarName(base(), "Nueva tienda", PRODUCTS));
    expect(renamed.sections[0]).toMatchObject({ type: "Navbar", props: { storeName: "Nueva tienda" } });
  });

  it("refuses when the store has no Navbar", () => {
    const withoutNavbar = { ...base(), sections: base().sections.slice(1) };
    expect(setNavbarName(withoutNavbar, "Nueva", PRODUCTS).ok).toBe(false);
  });
});
