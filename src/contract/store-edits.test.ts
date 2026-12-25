import { describe, expect, it } from "vitest";
import { EditProposalSchema, MAX_STORE_EDITS, StoreEditSchema } from "./store-edits";

const accepts = (edit: unknown) => StoreEditSchema.safeParse(edit).success;

describe("StoreEditSchema", () => {
  it("accepts one change of each kind", () => {
    const edits = [
      { op: "setTheme", theme: { paletteId: "midnight-gold" } },
      { op: "setLanguage", language: "es" },
      { op: "setHeader", section: "nav", props: { showCart: false } },
      { op: "setBanner", section: "hero", props: { alignment: "center" } },
      { op: "setProducts", section: "products", props: { columns: 2 } },
      { op: "setBadges", section: "trust", props: { badges: [{ icon: "secure", text: "Safe" }, { icon: "returns", text: "Easy" }] } },
      { op: "setFooter", section: "footer", props: { text: "Thanks" } },
      { op: "customizeSection", section: "hero" },
      { op: "editLayer", section: "hero", edit: { op: "setLayerText", id: "title", text: "Hello" } },
      { op: "scaleLayer", section: "hero", layer: "title", by: 1 },
      { op: "scaleLayer", section: "hero", layer: "title", by: -2, on: "phone" },
      { op: "showOnPhone", section: "hero", layer: "image", shown: false },
      { op: "addSection", section: "offers", type: "ProductGrid" },
      { op: "moveSection", section: "offers", place: 1 },
      { op: "removeSection", section: "offers" },
    ];
    for (const edit of edits) expect(accepts(edit), JSON.stringify(edit)).toBe(true);
  });

  it("refuses anything outside the list", () => {
    expect(accepts({ op: "setHtml", html: "<b>Hi</b>" })).toBe(false);
    expect(accepts({ op: "setTheme", theme: { css: "body{}" } })).toBe(false);
    expect(accepts({ op: "setTheme", theme: { paletteId: "#ff0000" } })).toBe(false);
    expect(accepts({ op: "setBanner", section: "hero", props: { assetId: "https://example.com/a.png" } })).toBe(false);
    expect(accepts({ op: "setBanner", section: "hero", props: { alignment: "center" }, note: "x" })).toBe(false);
    expect(accepts({ op: "scaleLayer", section: "hero", layer: "title", by: 0 })).toBe(false);
  });

  it("refuses a change that names nothing to change", () => {
    expect(accepts({ op: "setTheme", theme: {} })).toBe(false);
    expect(accepts({ op: "setBanner", section: "hero", props: {} })).toBe(false);
  });
});

describe("EditProposalSchema", () => {
  const edit = { op: "customizeSection", section: "hero" };

  it("takes a reply with a short list of changes, or with none", () => {
    expect(EditProposalSchema.safeParse({ reply: "Done.", edits: [edit] }).success).toBe(true);
    expect(EditProposalSchema.safeParse({ reply: "I cannot do that.", edits: [] }).success).toBe(true);
    expect(EditProposalSchema.safeParse({ reply: "Done.", edits: Array(MAX_STORE_EDITS + 1).fill(edit) }).success).toBe(false);
    expect(EditProposalSchema.safeParse({ reply: "", edits: [edit] }).success).toBe(false);
  });
});
