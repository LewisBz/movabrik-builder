import { describe, expect, it } from "vitest";
import { createDefaultSnapshot, type StoreEdit } from "@/contract";
import { sizeOnPhone } from "@/features/blocks/composition/phone-order";
import { applyStoreEdits } from "@/features/builder/store-edits";
import { checkEditsOn } from "./check-edits";

const snapshot = createDefaultSnapshot("Casa Prueba", "es");
const check = checkEditsOn({ snapshot, language: "es" }, [], []);
const SAME_STORE = { path: "edits", message: "Eso dejaría la tienda como está, así que no cambié nada." };

const customize: StoreEdit = { op: "customizeSection", section: "hero" };
const phoneHeight = (height: number): StoreEdit => ({ op: "editLayer", section: "hero", edit: { op: "setPhone", id: "image", phone: { height } } });

function heightNow(): number {
  const custom = applyStoreEdits(snapshot, [customize], []);
  const hero = custom.ok ? custom.snapshot.sections.find(({ id }) => id === "hero") : undefined;
  const image = hero?.type === "Composition" ? hero.props.layers.find(({ id }) => id === "image") : undefined;
  if (!image) throw new Error("The banner has no picture");
  return sizeOnPhone(image);
}

describe("checkEditsOn", () => {
  it("accepts changes that can be seen, and an answer without changes", () => {
    expect(check([])).toBeNull();
    expect(check([{ op: "setTheme", theme: { paletteId: "sage-cream" } }])).toBeNull();
    expect(check([phoneHeight(heightNow() - 2)])).toBeNull();
  });

  it("refuses changes that leave the store as it was", () => {
    expect(check([{ op: "setProducts", section: "products", props: { showPrice: true } }])).toEqual(SAME_STORE);
  });

  it("does not take a banner that turns into layers for a change, because it looks the same", () => {
    expect(check([phoneHeight(heightNow())])).toEqual(SAME_STORE);
    expect(check([customize, phoneHeight(heightNow())])).toEqual(SAME_STORE);
    // Unless that is all that the owner asked for.
    expect(check([customize])).toBeNull();
  });
});
