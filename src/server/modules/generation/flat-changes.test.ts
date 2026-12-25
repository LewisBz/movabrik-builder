import { describe, expect, it } from "vitest";
import { CompositionEditSchema, StoreEditSchema, type StoreEdit } from "@/contract";
import { FLAT_CHANGES_SCHEMA, FLAT_OPERATIONS, toProposal } from "./flat-changes";

const editsOf = (...edits: unknown[]) => (toProposal({ reply: "Listo.", edits }) as { edits: unknown[] }).edits;

// One change of each kind as the model writes it, and as the contract wants it.
const PAIRS: readonly (readonly [flat: Record<string, unknown>, edit: StoreEdit])[] = [
  [{ op: "setTheme", paletteId: "ivory-ink", radius: "lg" }, { op: "setTheme", theme: { paletteId: "ivory-ink", radius: "lg" } }],
  [{ op: "setLanguage", language: "en" }, { op: "setLanguage", language: "en" }],
  [
    { op: "setHeader", section: "nav", links: [{ label: "Productos", targetSectionId: "products" }] },
    { op: "setHeader", section: "nav", props: { links: [{ label: "Productos", targetSectionId: "products" }] } },
  ],
  [{ op: "setBanner", section: "hero", headline: "Hola" }, { op: "setBanner", section: "hero", props: { headline: "Hola" } }],
  [{ op: "setProducts", section: "products", columns: 3 }, { op: "setProducts", section: "products", props: { columns: 3 } }],
  [
    { op: "setBadges", section: "trust", badges: [{ icon: "shipping", text: "Envíos" }, { icon: "secure", text: "Seguro" }] },
    { op: "setBadges", section: "trust", props: { badges: [{ icon: "shipping", text: "Envíos" }, { icon: "secure", text: "Seguro" }] } },
  ],
  [{ op: "setFooter", section: "footer", text: "Gracias" }, { op: "setFooter", section: "footer", props: { text: "Gracias" } }],
  [{ op: "customizeSection", section: "hero" }, { op: "customizeSection", section: "hero" }],
  [{ op: "scaleLayer", section: "hero", layer: "title", by: 1 }, { op: "scaleLayer", section: "hero", layer: "title", by: 1 }],
  [
    { op: "showOnPhone", section: "hero", layer: "image", shown: false },
    { op: "showOnPhone", section: "hero", layer: "image", shown: false },
  ],
  [{ op: "addSection", section: "promo", type: "Composition" }, { op: "addSection", section: "promo", type: "Composition" }],
  [{ op: "moveSection", section: "trust", place: 1 }, { op: "moveSection", section: "trust", place: 1 }],
  [{ op: "removeSection", section: "trust" }, { op: "removeSection", section: "trust" }],
  [
    {
      op: "addLayer", section: "hero", layer: "note", kind: "text", text: "Nuevo", style: "body", color: "muted", size: 3, align: "start",
      col: 1, row: 8, w: 5, h: 1,
    },
    {
      op: "editLayer",
      section: "hero",
      edit: {
        op: "addLayer",
        layer: { id: "note", kind: "text", text: "Nuevo", style: "body", color: "muted", size: 3, align: "start", at: { col: 1, row: 8, w: 5, h: 1 } },
      },
    },
  ],
  [{ op: "removeLayer", section: "hero", layer: "lead" }, { op: "editLayer", section: "hero", edit: { op: "removeLayer", id: "lead" } }],
  [{ op: "duplicateLayer", section: "hero", layer: "lead" }, { op: "editLayer", section: "hero", edit: { op: "duplicateLayer", id: "lead" } }],
  [
    { op: "moveLayer", section: "hero", layer: "title", col: 2, row: 3 },
    { op: "editLayer", section: "hero", edit: { op: "moveLayer", id: "title", col: 2, row: 3 } },
  ],
  [
    { op: "resizeLayer", section: "hero", layer: "image", col: 6, row: 1, w: 7, h: 9 },
    { op: "editLayer", section: "hero", edit: { op: "resizeLayer", id: "image", at: { col: 6, row: 1, w: 7, h: 9 } } },
  ],
  [
    { op: "restackLayer", section: "hero", layer: "title", to: "front" },
    { op: "editLayer", section: "hero", edit: { op: "restackLayer", id: "title", to: "front" } },
  ],
  [
    { op: "setLayerText", section: "hero", layer: "title", text: "Hola" },
    { op: "editLayer", section: "hero", edit: { op: "setLayerText", id: "title", text: "Hola" } },
  ],
  [
    { op: "setLayerStyle", section: "hero", layer: "title", align: "center", color: "accent" },
    { op: "editLayer", section: "hero", edit: { op: "setLayerStyle", id: "title", align: "center", color: "accent" } },
  ],
  [
    { op: "setLayerImage", section: "hero", layer: "image", assetId: "home-lamp-03" },
    { op: "editLayer", section: "hero", edit: { op: "setLayerImage", id: "image", assetId: "home-lamp-03" } },
  ],
  [
    { op: "setHidden", section: "hero", layer: "lead", hidden: true },
    { op: "editLayer", section: "hero", edit: { op: "setHidden", id: "lead", hidden: true } },
  ],
  [
    { op: "setPhone", section: "hero", layer: "image", order: 1, height: 8 },
    { op: "editLayer", section: "hero", edit: { op: "setPhone", id: "image", phone: { order: 1, height: 8 } } },
  ],
  [
    { op: "setBlock", section: "hero", background: "surface" },
    { op: "editLayer", section: "hero", edit: { op: "setBlock", background: "surface" } },
  ],
];

describe("toProposal", () => {
  it.each(PAIRS.map(([flat, edit]) => [flat.op as string, flat, edit] as const))("translates %s", (_op, flat, edit) => {
    expect(editsOf(flat)).toEqual([edit]);
    expect(StoreEditSchema.safeParse(edit).error).toBeUndefined();
  });

  it("knows every change of the contract, and the pairs above cover them all", () => {
    const contract = [
      ...StoreEditSchema.options.map((option) => option.shape.op.value).filter((op) => op !== "editLayer"),
      ...CompositionEditSchema.options.map((option) => option.shape.op.value),
    ].sort();
    expect([...FLAT_OPERATIONS].sort()).toEqual(contract);
    expect(PAIRS.map(([flat]) => flat.op).sort()).toEqual(contract);
  });

  it("puts a new section in its place", () => {
    expect(editsOf({ op: "addSection", section: "promo", type: "Composition", place: 2 }, { op: "setTheme", radius: "lg" })).toEqual([
      { op: "addSection", section: "promo", type: "Composition" },
      { op: "moveSection", section: "promo", place: 2 },
      { op: "setTheme", theme: { radius: "lg" } },
    ]);
  });

  it("knows that a change for a section that does not exist is for the one that was just added", () => {
    const label = { op: "addLayer", layer: "big", kind: "text", text: "Summer sale", col: 1, row: 1, w: 12 };
    const answer = {
      reply: "Done.",
      edits: [
        { op: "addSection", section: "store", type: "Composition", place: 2 },
        { ...label, section: "composition-1" },
        { ...label, section: "hero" },
      ],
    };
    const { edits } = toProposal(answer, ["nav", "hero", "products"]) as { edits: { section: string }[] };
    expect(edits.map(({ section }) => section)).toEqual(["store", "store", "store", "hero"]);
    // Without a new section there is nothing to guess, and the contract refuses the change.
    const lost = toProposal({ reply: "Done.", edits: [{ ...label, section: "composition-1" }] }, ["hero"]) as typeof answer;
    expect(lost.edits[0]?.section).toBe("composition-1");
  });

  it("gives a new layer the usual look when the model says only what and where", () => {
    const place = { col: 1, row: 9, w: 6 };
    for (const layer of [
      { kind: "text", text: "Envíos a toda Colombia" },
      { kind: "button", text: "Comprar" },
      { kind: "badge", text: "Nuevo" },
      { kind: "image", assetId: "home-lamp-03" },
      { kind: "shape" },
    ]) {
      const edit = editsOf({ op: "addLayer", section: "hero", layer: "extra", ...layer, ...place })[0];
      expect(StoreEditSchema.safeParse(edit).error, layer.kind).toBeUndefined();
    }
  });

  it("forgets the fields that the model leaves empty, and a section where there is none", () => {
    expect(editsOf({ op: "setTheme", section: "hero", layer: null, radius: "lg", scale: null })).toEqual([{ op: "setTheme", theme: { radius: "lg" } }]);
  });

  it("keeps a field that does not belong there, so the contract refuses it instead of losing a part of the request", () => {
    const [edit] = editsOf({ op: "setBanner", section: "hero", headline: "Hola", size: 9 });
    expect(StoreEditSchema.safeParse(edit).success).toBe(false);
  });

  it("passes on whatever is not a list of changes, for the contract to refuse", () => {
    for (const nonsense of [undefined, null, "<h1>", 4, [], { edits: "all" }, { reply: "Hi", edits: [null, "x", { op: "setHtml", html: "<b>" }] }]) {
      expect(() => toProposal(nonsense)).not.toThrow();
    }
    expect(StoreEditSchema.safeParse(editsOf({ op: "setHtml", html: "<b>" })[0]).success).toBe(false);
  });
});

describe("FLAT_CHANGES_SCHEMA", () => {
  const change = FLAT_CHANGES_SCHEMA.properties.edits.items;

  it("has a described field for every value that a change can carry", () => {
    const used = new Set(PAIRS.flatMap(([flat]) => Object.keys(flat)));
    for (const field of used) expect(change.properties, field).toHaveProperty(field);
    for (const [field, schema] of Object.entries(change.properties)) expect(schema.description, field).toEqual(expect.any(String));
  });

  it("makes the model name a section every time, because it forgets the one that it adds", () => {
    expect(change.required).toEqual(["op", "section"]);
  });

  it("has a field for everything that the contract accepts", () => {
    const names = new Set<string>();
    collect(StoreEditSchema.toJSONSchema(), names);
    // Containers of the contract that the flat form does without.
    for (const container of ["theme", "props", "edit", "at", "phone", "id"]) names.delete(container);
    for (const inside of ["label", "targetSectionId", "icon"]) names.delete(inside);
    for (const name of names) expect(change.properties, name).toHaveProperty(name);
  });

  it("stays shallow and plain, as Amazon Nova asks", () => {
    expect(Object.keys(FLAT_CHANGES_SCHEMA).sort()).toEqual(["properties", "required", "type"]);
    expect(JSON.stringify(FLAT_CHANGES_SCHEMA)).not.toMatch(/anyOf|oneOf|allOf|\$ref|\$schema/);
  });
});

function collect(schema: unknown, names: Set<string>): void {
  if (Array.isArray(schema)) return schema.forEach((item) => collect(item, names));
  if (typeof schema !== "object" || schema === null) return;
  for (const [key, value] of Object.entries(schema)) {
    if (key === "properties") for (const name of Object.keys(value as object)) names.add(name);
    collect(value, names);
  }
}
