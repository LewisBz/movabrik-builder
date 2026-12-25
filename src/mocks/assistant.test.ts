import { describe, expect, it } from "vitest";
import { EditProposalSchema, createDefaultSnapshot, type Language, type StoreSnapshot } from "@/contract";
import { applyStoreEdits } from "@/features/builder/store-edits";
import { suggestEdits, type SuggestionInput } from "./assistant";

const store = (language: Language = "es") => createDefaultSnapshot("Casa Prueba", language);

function layered(): StoreSnapshot {
  const result = applyStoreEdits(store(), [{ op: "customizeSection", section: "hero" }], []);
  if (!result.ok) throw new Error(result.reason);
  return result.snapshot;
}

const ask = (prompt: string, rest: Partial<SuggestionInput> = {}) => suggestEdits({ prompt, language: "es", snapshot: store(), ...rest });

describe("suggestEdits", () => {
  it("answers only what the contract allows, and always something that fits the store", () => {
    const requests = [
      "Haz el título más grande",
      "achica el botón",
      "pon la foto más grande y colores oscuros",
      "make the title bigger",
      "oculta la imagen en el celular",
      "centra el banner",
      "esquinas redondeadas",
      "dos columnas de productos",
      "oculta los precios",
      'cambia el título a "Café de la montaña"',
    ];
    for (const snapshot of [store(), layered()]) {
      for (const prompt of requests) {
        const answer = ask(prompt, { snapshot });
        expect(EditProposalSchema.safeParse(answer).success, prompt).toBe(true);
        expect(answer.edits.length, prompt).toBeGreaterThan(0);
        expect(applyStoreEdits(snapshot, answer.edits, []), prompt).toMatchObject({ ok: true });
      }
    }
  });

  it("makes one layer bigger, and turns the banner into layers only when it is not", () => {
    const scale = { op: "scaleLayer", section: "hero", layer: "title", by: 1 };
    expect(ask("Haz el título más grande").edits).toEqual([{ op: "customizeSection", section: "hero" }, scale]);
    expect(ask("Haz el título más grande", { snapshot: layered() }).edits).toEqual([scale]);
    expect(ask("un subtítulo más pequeño", { snapshot: layered() }).edits).toEqual([{ ...scale, layer: "lead", by: -1 }]);
    expect(ask("el título más grande en el celular", { snapshot: layered() }).edits).toEqual([{ ...scale, on: "phone" }]);
  });

  it("changes the chosen layer when the request names none", () => {
    const focus = { sectionId: "hero", layerId: "button" };
    expect(ask("hazlo más grande", { snapshot: layered(), focus }).edits).toEqual([{ op: "scaleLayer", section: "hero", layer: "button", by: 1 }]);
    expect(ask("hazlo más grande").edits).toEqual([]);
  });

  it("changes a text to the words in quotes", () => {
    expect(ask('cambia el título a "Café de la montaña"').edits).toEqual([{ op: "setBanner", section: "hero", props: { headline: "Café de la montaña" } }]);
    expect(ask("pon “Comprar” en el botón", { snapshot: layered() }).edits).toEqual([
      { op: "editLayer", section: "hero", edit: { op: "setLayerText", id: "button", text: "Comprar" } },
    ]);
  });

  it("goes dark or light and leaves a store that already is", () => {
    expect(ask("colores oscuros").edits).toEqual([{ op: "setTheme", theme: { paletteId: expect.any(String) } }]);
    const dark = applyStoreEdits(store(), ask("colores oscuros").edits, []);
    if (!dark.ok) throw new Error(dark.reason);
    expect(ask("colores oscuros", { snapshot: dark.snapshot }).edits).toEqual([]);
    expect(ask("colores claros", { snapshot: dark.snapshot }).edits).toHaveLength(1);
  });

  it("says what it did, or what it can do, in the language of the screen", () => {
    expect(ask("Haz el título más grande").reply).toBe("Agrandé el título.");
    expect(ask("make the title bigger", { language: "en" }).reply).toBe("I made the title bigger.");
    const lost = ask("quiero algo con más alma");
    expect(lost.edits).toEqual([]);
    expect(lost.reply).toMatch(/haz el título más grande/i);
  });
});
