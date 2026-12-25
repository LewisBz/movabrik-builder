import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, validateSnapshot, type StoreSnapshot } from "@/contract";
import { customizeSection, editLayers } from "./layer-edits";
import { OFFERED_SECTION_TYPES, sectionHint, summarizeChange, type EditResult } from "./manual-edits";

const PRODUCTS = ["p-1"];

function ok(result: EditResult): StoreSnapshot {
  if (!result.ok) throw new Error(`Expected success, got: ${result.reason}`);
  return result.snapshot;
}

const base = () => createDefaultSnapshot("Test store", "en");
const customized = () => ok(customizeSection(base(), "hero", PRODUCTS));

function sectionOf(snapshot: StoreSnapshot, id: string) {
  const section = snapshot.sections.find((item) => item.id === id);
  if (!section) throw new Error(`No section ${id}`);
  return section;
}

describe("customizeSection", () => {
  it("turns a banner into layers in the same place, so the links to it still work", () => {
    const next = customized();
    expect(next.sections.map(({ id }) => id)).toEqual(base().sections.map(({ id }) => id));
    expect(sectionOf(next, "hero").type).toBe("Composition");
    expect(validateSnapshot(next, PRODUCTS).ok).toBe(true);
    for (const id of ["nav", "products", "trust", "footer"]) expect(sectionOf(next, id)).toEqual(sectionOf(base(), id));
  });

  it("refuses other sections and sections that are gone", () => {
    expect(customizeSection(base(), "products", PRODUCTS)).toEqual({ ok: false, reason: "This change is not allowed." });
    expect(customizeSection(base(), "ghost", PRODUCTS, "es")).toEqual({ ok: false, reason: "Esta sección ya no está en la tienda." });
  });
});

describe("editLayers", () => {
  it("changes one layer and nothing else in the store", () => {
    const before = customized();
    const after = ok(editLayers(before, "hero", { op: "setLayerText", id: "title", text: "Hello" }, PRODUCTS));
    const [was, is] = [sectionOf(before, "hero"), sectionOf(after, "hero")];
    if (was.type !== "Composition" || is.type !== "Composition") throw new Error("Expected layers");
    expect(is.props.layers.filter((layer, index) => JSON.stringify(layer) !== JSON.stringify(was.props.layers[index])).map(({ id }) => id)).toEqual(["title"]);
    expect({ ...after, sections: after.sections.map((section) => (section.id === "hero" ? was : section)) }).toEqual(before);
    expect(summarizeChange(before, after)).toBe("Edited free design");
  });

  it("says why a change is refused, in the language of the screen", () => {
    const store = customized();
    expect(editLayers(store, "hero", { op: "removeLayer", id: "ghost" }, PRODUCTS)).toEqual({ ok: false, reason: "This layer is no longer in the section." });
    expect(editLayers(store, "hero", { op: "setLayerText", id: "title", text: "" }, PRODUCTS, "es")).toEqual({ ok: false, reason: "Este cambio no está permitido." });
    expect(editLayers(store, "products", { op: "removeLayer", id: "title" }, PRODUCTS)).toEqual({ ok: false, reason: "The section does not match its form." });
    expect(editLayers(store, "ghost", { op: "removeLayer", id: "title" }, PRODUCTS)).toEqual({ ok: false, reason: "This section is no longer in the store." });
  });
});

it("shows the title in the list of sections", () => {
  const banner = sectionOf(base(), "hero");
  expect(sectionHint(sectionOf(customized(), "hero"))).toBe(banner.type === "HeroBanner" ? banner.props.headline : "");
});

// A deployment from before the layers cannot show them. The button comes one deployment after the code that can.
it("is not offered in the editor yet", () => {
  expect(OFFERED_SECTION_TYPES).toEqual(["Navbar", "HeroBanner", "ProductGrid", "TrustBadges", "Footer"]);
});
