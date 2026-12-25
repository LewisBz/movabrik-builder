import { describe, expect, it } from "vitest";
import {
  TEXT_SIZES,
  createDefaultSnapshot,
  validateSnapshot,
  type CompositionEdit,
  type CompositionProps,
  type Layer,
  type Place,
  type Section,
  type StoreEdit,
  type StoreSnapshot,
} from "@/contract";
import { isShownOnPhone, sizeOnPhone } from "@/features/blocks/composition/phone-order";
import { applyStoreEdits } from "./store-edits";

const PRODUCTS = ["p-1"];
const base = () => createDefaultSnapshot("Test store", "en");

function apply(snapshot: StoreSnapshot, ...edits: StoreEdit[]): StoreSnapshot {
  const result = applyStoreEdits(snapshot, edits, PRODUCTS);
  if (!result.ok) throw new Error(`Change ${result.index} refused: ${result.reason}`);
  return result.snapshot;
}

function section<T extends Section["type"]>(snapshot: StoreSnapshot, id: string, type: T): Extract<Section, { type: T }> {
  const found = snapshot.sections.find((item) => item.id === id);
  if (found?.type !== type) throw new Error(`${id} is not a ${type}`);
  return found as Extract<Section, { type: T }>;
}

const design = (snapshot: StoreSnapshot): CompositionProps => section(snapshot, "hero", "Composition").props;
const others = (snapshot: StoreSnapshot) => snapshot.sections.filter(({ id }) => id !== "hero");

function layer(snapshot: StoreSnapshot, id: string): Layer {
  const found = design(snapshot).layers.find((item) => item.id === id);
  if (!found) throw new Error(`No layer ${id}`);
  return found;
}

function sizeOf(snapshot: StoreSnapshot, id: string): number {
  const found = layer(snapshot, id);
  if (!("size" in found)) throw new Error(`${id} has no size`);
  return found.size;
}

const customize: StoreEdit = { op: "customizeSection", section: "hero" };
const scale = (id: string, by: number, on?: "phone"): StoreEdit => ({ op: "scaleLayer", section: "hero", layer: id, by, on });

function crossed(props: CompositionProps): string[] {
  const on = (a: Place, b: Place) => a.col < b.col + b.w && b.col < a.col + a.w && a.row < b.row + b.h && b.row < a.row + a.h;
  const texts = props.layers.filter((item) => "text" in item);
  return texts.flatMap((a, index) => texts.slice(index + 1).filter((b) => on(a.at, b.at)).map((b) => `${a.id} and ${b.id}`));
}

describe("make the title bigger", () => {
  it("changes the size of the title and of nothing else", () => {
    const before = apply(base(), customize);
    const after = apply(before, scale("title", 1));
    expect(sizeOf(after, "title")).toBe(sizeOf(before, "title") + 1);
    expect(sizeOf(after, "lead")).toBe(sizeOf(before, "lead"));
    expect(sizeOf(after, "button")).toBe(sizeOf(before, "button"));
    expect(layer(after, "image")).toEqual(layer(before, "image"));
    expect(others(after)).toEqual(others(before));
    expect(after.theme).toEqual(before.theme);
  });

  it("works on a plain banner, which first becomes layers", () => {
    const after = apply(base(), customize, scale("title", 1));
    expect(sizeOf(after, "title")).toBe(sizeOf(apply(base(), customize), "title") + 1);
    expect(others(after)).toEqual(others(base()));
  });

  it("turns a plain banner into layers by itself when only one of its parts changes", () => {
    const explicit = applyStoreEdits(base(), [customize, scale("title", 1)], PRODUCTS);
    expect(applyStoreEdits(base(), [scale("title", 1)], PRODUCTS)).toEqual(explicit);
    // Asking for it twice is not a mistake.
    expect(applyStoreEdits(base(), [customize, customize, scale("title", 1)], PRODUCTS)).toEqual(explicit);
  });

  it("moves down what is below, so no text ends on another", () => {
    let store = apply(base(), customize);
    for (let step = sizeOf(store, "title"); step < TEXT_SIZES.max; step += 1) {
      store = apply(store, scale("title", 1));
      expect(crossed(design(store))).toEqual([]);
    }
  });

  it("does not add space each time it goes bigger and smaller", () => {
    const once = apply(base(), customize, scale("title", 2));
    const again = apply(once, scale("title", -2), scale("title", 2));
    expect(design(again)).toEqual(design(once));
  });

  it("stops at the biggest size and says so", () => {
    const biggest = apply(base(), customize, scale("title", TEXT_SIZES.max));
    expect(sizeOf(biggest, "title")).toBe(TEXT_SIZES.max);
    expect(applyStoreEdits(biggest, [scale("title", 1)], PRODUCTS)).toEqual({ ok: false, index: 0, reason: "It is already as big as it can be." });
  });

  it("changes phones only when asked, and every screen when a phone has a size of its own", () => {
    const store = apply(base(), customize);
    const phones = apply(store, scale("title", -1, "phone"));
    expect(sizeOf(phones, "title")).toBe(sizeOf(store, "title"));
    expect(sizeOnPhone(layer(phones, "title"))).toBe(sizeOnPhone(layer(store, "title")) - 1);
    const both = apply(phones, scale("title", 1));
    expect(sizeOf(both, "title")).toBe(sizeOf(store, "title") + 1);
    expect(sizeOnPhone(layer(both, "title"))).toBe(sizeOnPhone(layer(phones, "title")) + 1);
  });
});

describe("a picture", () => {
  it("grows and shrinks with its shape", () => {
    const store = apply(base(), customize);
    const { at } = layer(store, "image");
    const smaller = layer(apply(store, scale("image", -2)), "image").at;
    expect(smaller.w).toBe(at.w - 2);
    expect(Math.abs(smaller.h / smaller.w - at.h / at.w)).toBeLessThan(0.2);
    const bigger = layer(apply(store, scale("image", 1)), "image").at;
    expect(bigger.w).toBe(at.w + 1);
    expect(bigger.col + bigger.w - 1).toBeLessThanOrEqual(12);
  });

  it("is hidden on phones and stays everywhere else", () => {
    const store = apply(base(), customize);
    const after = apply(store, { op: "showOnPhone", section: "hero", layer: "image", shown: false });
    expect(isShownOnPhone(design(after), "image")).toBe(false);
    expect(layer(after, "image").hidden).toBeUndefined();
    expect(design(apply(after, { op: "showOnPhone", section: "hero", layer: "image", shown: true }))).toEqual(design(store));
  });
});

describe("a longer text", () => {
  it("makes room below it, inside the shape that it is on", () => {
    const card: StoreEdit[] = [
      customize,
      {
        op: "editLayer",
        section: "hero",
        edit: { op: "addLayer", layer: { id: "card", kind: "shape", form: "box", color: "surface", at: { col: 1, row: 1, w: 6, h: design(apply(base(), customize)).rows } } },
      },
      { op: "editLayer", section: "hero", edit: { op: "restackLayer", id: "card", to: "back" } },
    ];
    const text = "A much longer description of this store and of everything that it has for you, for your home and for the people you love the most";
    const after = design(apply(base(), ...card, { op: "editLayer", section: "hero", edit: { op: "setLayerText", id: "lead", text } }, scale("lead", 3)));
    expect(crossed(after)).toEqual([]);
    const bottom = ({ at }: Layer) => at.row + at.h - 1;
    const [ground, button] = ["card", "button"].map((id) => after.layers.find((item) => item.id === id) as Layer);
    expect(bottom(ground as Layer)).toBeGreaterThanOrEqual(bottom(button as Layer));
    expect(after.rows).toBeGreaterThanOrEqual(bottom(ground as Layer));
  });
});

describe("the other sections", () => {
  it("changes only the values that are named", () => {
    const after = apply(base(), { op: "setBanner", section: "hero", props: { alignment: "center" } });
    expect(section(after, "hero", "HeroBanner").props).toEqual({ ...section(base(), "hero", "HeroBanner").props, alignment: "center" });
    expect(apply(base(), { op: "setTheme", theme: { paletteId: "midnight-gold" } }).theme).toEqual({ ...base().theme, paletteId: "midnight-gold" });
    expect(section(apply(base(), { op: "setProducts", section: "products", props: { columns: 2 } }), "products", "ProductGrid").props.columns).toBe(2);
  });

  it("moves a section next to the header or the footer when the place is beyond them", () => {
    const order = (place: number) => apply(base(), { op: "moveSection", section: "products", place }).sections.map(({ id }) => id);
    expect(order(0)).toEqual(["nav", "products", "hero", "trust", "footer"]);
    expect(order(9)).toEqual(["nav", "hero", "trust", "products", "footer"]);
    expect(applyStoreEdits(base(), [{ op: "moveSection", section: "nav", place: 2 }], PRODUCTS)).toMatchObject({ ok: false });
  });

  it("changes on phones only what the assistant names, and nothing when that is what they already show", () => {
    const custom = apply(base(), customize);
    const onPhone = (phone: Extract<CompositionEdit, { op: "setPhone" }>["phone"]): StoreEdit => ({
      op: "editLayer",
      section: "hero",
      edit: { op: "setPhone", id: "image", phone },
    });
    const { order } = layer(custom, "image").phone ?? {};
    expect(order).toBeDefined();
    const smaller = apply(custom, onPhone({ height: sizeOnPhone(layer(custom, "image")) - 2 }));
    expect(layer(smaller, "image").phone).toEqual({ order, height: sizeOnPhone(layer(custom, "image")) - 2 });
    expect(apply(custom, onPhone({ height: sizeOnPhone(layer(custom, "image")) }))).toEqual(custom);
    expect(apply(custom, onPhone({ order: 1 })).sections).not.toEqual(custom.sections);
  });

  it("adds a section with a name that the next changes can use", () => {
    const after = apply(
      base(),
      { op: "addSection", section: "offers", type: "ProductGrid" },
      { op: "setProducts", section: "offers", props: { title: "Offers" } },
      { op: "moveSection", section: "offers", place: 1 },
    );
    expect(after.sections[1]).toMatchObject({ id: "offers", type: "ProductGrid", props: { title: "Offers" } });
    expect(after.sections).toHaveLength(base().sections.length + 1);
  });
});

describe("a list with something wrong", () => {
  const refused = (...edits: StoreEdit[]) => applyStoreEdits(base(), edits, PRODUCTS);

  it("is refused whole, and says which change and why", () => {
    expect(refused({ op: "setLanguage", language: "es" }, { op: "removeSection", section: "ghost" })).toEqual({
      ok: false,
      index: 1,
      reason: "This section is no longer in the store.",
    });
    expect(refused({ op: "scaleLayer", section: "products", layer: "title", by: 1 })).toEqual({
      ok: false,
      index: 0,
      reason: "This section has no layers. Customize it first.",
    });
    expect(refused({ op: "setFooter", section: "hero", props: { text: "Hi" } })).toMatchObject({ ok: false, index: 0 });
    expect(refused({ op: "addSection", section: "hero", type: "ProductGrid" })).toMatchObject({ ok: false, index: 0 });
    const taken: StoreEdit = {
      op: "editLayer",
      section: "hero",
      edit: { op: "addLayer", layer: { id: "title", kind: "shape", form: "box", color: "surface", at: { col: 1, row: 1, w: 2, h: 2 } } },
    };
    expect(refused(taken)).toEqual({ ok: false, index: 0, reason: "Another layer already has this name." });
    expect(refused(customize, scale("ghost", 1))).toMatchObject({ ok: false, index: 1, reason: "This layer is no longer in the section." });
    expect(refused({ op: "setProducts", section: "products", props: { filter: "featured", featuredProductIds: ["not-mine"] } })).toMatchObject({ ok: false, index: 0 });
  });

  it("gives the reasons in the language of the screen", () => {
    const edit: StoreEdit = { op: "scaleLayer", section: "products", layer: "title", by: 1 };
    expect(applyStoreEdits(base(), [edit], PRODUCTS, "es")).toMatchObject({ reason: "Esta sección no tiene capas. Personalízala primero." });
  });
});

describe("any list", () => {
  it("ends in a valid store or changes nothing", () => {
    let seed = 7;
    const pick = <T,>(items: readonly T[]): T => {
      seed = (seed * 16807) % 2147483647;
      return items[seed % items.length] as T;
    };
    const ids = ["hero", "products", "nav", "ghost"];
    const layers = ["title", "lead", "button", "image", "ghost"];
    const anyEdit = (): StoreEdit =>
      pick<() => StoreEdit>([
        () => ({ op: "customizeSection", section: pick(ids) }),
        () => ({ op: "scaleLayer", section: "hero", layer: pick(layers), by: pick([-10, -3, -1, 1, 2, 10]), on: pick([undefined, "phone"] as const) }),
        () => ({ op: "showOnPhone", section: "hero", layer: pick(layers), shown: pick([true, false]) }),
        () => ({ op: "editLayer", section: "hero", edit: { op: "setLayerText", id: pick(layers), text: "word ".repeat(pick([1, 8, 30])) } }),
        () => ({ op: "editLayer", section: "hero", edit: { op: "removeLayer", id: pick(layers) } }),
        () => ({ op: "addSection", section: pick(["a", "b", "hero"]), type: pick(["ProductGrid", "Composition", "Footer"] as const) }),
        () => ({ op: "moveSection", section: pick(ids), place: pick([0, 1, 3, 9]) }),
        () => ({ op: "removeSection", section: pick(ids) }),
      ])();
    const fresh = () => apply(base(), customize);
    let store = fresh();
    let applied = 0;
    for (let round = 0; round < 800; round += 1) {
      const before = JSON.stringify(store);
      const result = applyStoreEdits(store, [anyEdit()], PRODUCTS);
      expect(JSON.stringify(store)).toBe(before);
      if (!result.ok) continue;
      expect(validateSnapshot(result.snapshot, PRODUCTS).ok).toBe(true);
      applied += 1;
      store = round % 5 === 4 ? fresh() : result.snapshot;
    }
    expect(applied).toBeGreaterThan(100);
  });
});
