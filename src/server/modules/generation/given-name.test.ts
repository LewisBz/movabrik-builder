import { describe, expect, it } from "vitest";
import type { StoreEdit } from "@/contract";
import { keepOwnName } from "./given-name";

const header = (props: Extract<StoreEdit, { op: "setHeader" }>["props"]): StoreEdit => ({ op: "setHeader", section: "nav", props });
const banner: StoreEdit = { op: "setBanner", section: "hero", props: { headline: "Hola" } };

describe("keepOwnName", () => {
  it.each([
    ["tienda de empanadas y jugos, se llama La Esquina", "La Esquina"],
    ["tienda de empanadas, se llama la esquina", "La Esquina"],
    ['Handmade jewelry, the name is "ember & oak"', "Ember & Oak"],
    ["Handmade jewelry called Ember & Oak, elegant and dark", "Ember & Oak"],
    ["Moda Luna: ropa cómoda para mamás", "Moda Luna"],
    ["ropa de Moda Luna", "Moda Luna"],
  ])("lets a store take the name that %s gives", (prompt, storeName) => {
    expect(keepOwnName([header({ storeName }), banner], prompt)).toEqual([header({ storeName }), banner]);
  });

  it.each([
    ["vendo velas artesanales de soya en Medellín, estilo natural", "Velas Artesanales de Soja"],
    ["I sell refurbished phones for students, modern and dark", "Student Phones"],
    ["panadería artesanal en Cali, cálida y sencilla", "Panadería Artesanal en Cali"],
    ["zapatos deportivos para niños", "Zapatos deportivos para niños"],
    ["Zapatos deportivos para niños", "Zapatos deportivos para niños"],
  ])("does not let %s turn into a name", (prompt, storeName) => {
    expect(keepOwnName([header({ storeName }), banner], prompt)).toEqual([banner]);
  });

  it("keeps the other changes of the header", () => {
    expect(keepOwnName([header({ storeName: "Velas", showCart: false })], "vendo velas")).toEqual([header({ showCart: false })]);
  });
});
