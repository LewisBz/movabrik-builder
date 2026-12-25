import { describe, expect, it } from "vitest";
import { MAX_LAYERS, createDefaultSnapshot, validateSnapshot, type CompositionProps, type Place, type StoreSnapshot } from "@/contract";
import { NEW_LAYERS, type NewLayer } from "@/features/blocks/composition/new-layer";
import { rowsOf, isText } from "@/features/blocks/composition/text-rows";
import { addLayer, customizeSection, editLayers } from "./layer-edits";
import { addSection, sectionHint, summarizeChange, type EditResult } from "./manual-edits";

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

function layersOf(snapshot: StoreSnapshot): CompositionProps {
  const section = sectionOf(snapshot, "hero");
  if (section.type !== "Composition") throw new Error("Expected layers");
  return section.props;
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
  it("applies several changes as one, or none of them", () => {
    const store = customized();
    const after = layersOf(ok(editLayers(store, "hero", [{ op: "setPhone", id: "title", phone: { order: 2 } }, { op: "setPhone", id: "lead", phone: { order: 1 } }], PRODUCTS)));
    const orderOf = (wanted: string) => after.layers.find(({ id }) => id === wanted)?.phone?.order;
    expect([orderOf("lead"), orderOf("title")]).toEqual([1, 2]);
    expect(editLayers(store, "hero", [{ op: "setPhone", id: "title", phone: { order: 2 } }, { op: "removeLayer", id: "ghost" }], PRODUCTS).ok).toBe(false);
    expect(ok(editLayers(store, "hero", [], PRODUCTS))).toEqual(store);
  });

  it("changes one layer and nothing else in the store", () => {
    const before = customized();
    const after = ok(editLayers(before, "hero", [{ op: "setLayerText", id: "title", text: "Hello" }], PRODUCTS));
    const [was, is] = [sectionOf(before, "hero"), sectionOf(after, "hero")];
    if (was.type !== "Composition" || is.type !== "Composition") throw new Error("Expected layers");
    expect(is.props.layers.filter((layer, index) => JSON.stringify(layer) !== JSON.stringify(was.props.layers[index])).map(({ id }) => id)).toEqual(["title"]);
    expect({ ...after, sections: after.sections.map((section) => (section.id === "hero" ? was : section)) }).toEqual(before);
    expect(summarizeChange(before, after)).toBe("Edited free design");
  });

  it("gives the text that changed the rows it needs, so a long one does not stretch the picture beside it", () => {
    const store = customized();
    const text = "Una casa llena de aromas que cuentan la historia de tu familia y de tu ciudad";
    const after = layersOf(ok(editLayers(store, "hero", [{ op: "setLayerText", id: "title", text }], PRODUCTS)));
    const title = after.layers.find(({ id }) => id === "title");
    if (title === undefined || !isText(title)) throw new Error("No title");
    expect(title.at.h).toBe(rowsOf(title, store.theme));
    expect(title.at.h).toBeGreaterThan(layersOf(store).layers.find(({ id }) => id === "title")?.at.h ?? 0);
  });

  it("says why a change is refused, in the language of the screen", () => {
    const store = customized();
    expect(editLayers(store, "hero", [{ op: "removeLayer", id: "ghost" }], PRODUCTS)).toEqual({ ok: false, reason: "This layer is no longer in the section." });
    expect(editLayers(store, "hero", [{ op: "setLayerText", id: "title", text: "" }], PRODUCTS, "es")).toEqual({ ok: false, reason: "Este cambio no está permitido." });
    expect(editLayers(store, "products", [{ op: "removeLayer", id: "title" }], PRODUCTS)).toEqual({ ok: false, reason: "This section has no layers. Customize it first." });
    expect(editLayers(store, "ghost", [{ op: "removeLayer", id: "title" }], PRODUCTS)).toEqual({ ok: false, reason: "This section is no longer in the store." });
  });
});

describe("addLayer", () => {
  const added = (store: StoreSnapshot, what: NewLayer) => {
    const before = layersOf(store).layers.map(({ id }) => id);
    const next = ok(addLayer(store, "hero", what, PRODUCTS));
    const layer = layersOf(next).layers.find(({ id }) => !before.includes(id));
    if (layer === undefined) throw new Error("Nothing was added");
    return { next, layer };
  };
  const apart = (a: Place, b: Place) => a.col + a.w <= b.col || b.col + b.w <= a.col || a.row + a.h <= b.row || b.row + b.h <= a.row;

  it.each(NEW_LAYERS)("adds a %s that shows from the first moment", (what) => {
    const { next, layer } = added(customized(), what);
    expect(layer.kind).toBe(what === "title" ? "text" : what);
    expect(validateSnapshot(next, PRODUCTS).ok).toBe(true);
  });

  it("puts it where nothing is covered, when there is such a place", () => {
    const store = ok(editLayers(customized(), "hero", [{ op: "removeLayer", id: "image" }], PRODUCTS));
    const { next, layer } = added(store, "badge");
    for (const other of layersOf(next).layers) if (other.id !== layer.id) expect(apart(other.at, layer.at), other.id).toBe(true);
  });

  it("puts a shape behind everything and the rest in front", () => {
    expect(layersOf(added(customized(), "shape").next).layers[0]?.kind).toBe("shape");
    expect(layersOf(added(customized(), "text").next).layers.at(-1)?.id).toBe("text");
  });

  it("writes in the language of the store, not of the screen", () => {
    const spanish = ok(customizeSection(createDefaultSnapshot("Tienda", "es"), "hero", PRODUCTS));
    expect(added(spanish, "text").layer).toMatchObject({ text: "Escribe aquí" });
    expect(added(customized(), "text").layer).toMatchObject({ text: "Write here" });
  });

  it("says when there is no room for another one", () => {
    let store = customized();
    while (layersOf(store).layers.length < MAX_LAYERS) store = added(store, "badge").next;
    expect(addLayer(store, "hero", "text", PRODUCTS, "es")).toEqual({ ok: false, reason: `Una sección puede tener como máximo ${MAX_LAYERS} capas.` });
  });
});

it("shows the title in the list of sections", () => {
  const banner = sectionOf(base(), "hero");
  expect(sectionHint(sectionOf(customized(), "hero"))).toBe(banner.type === "HeroBanner" ? banner.props.headline : "");
});

it("can be added like any other section", () => {
  const after = ok(addSection(base(), "Composition", PRODUCTS));
  expect(sectionOf(after, "design").type).toBe("Composition");
});
