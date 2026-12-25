import { describe, expect, it } from "vitest";
import { boxOf, linesOf, movedPlace, resizedPlace, type GridLines } from "./grid-lines";

// Twelve columns of 50 px, and rows of 20 px except the third one, which a long text made taller.
const LINES: GridLines = { columns: linesOf(Array(12).fill("50px").join(" "), 600), rows: linesOf("20px 20px 60px 20px 20px 20px", 160) };
const AT = { col: 3, row: 2, w: 4, h: 2 };

describe("linesOf", () => {
  it("turns the tracks of the browser into positions, at the size they have on screen", () => {
    expect(linesOf("100px 100px 200px", 400)).toEqual([0, 100, 200, 400]);
    // The preview draws the store smaller than it is.
    expect(linesOf("100px 100px 200px", 100)).toEqual([0, 25, 50, 100]);
  });

  it("gives nothing while the store is not on screen", () => {
    expect(linesOf("none", 0)).toEqual([0]);
    expect(linesOf("", 0)).toEqual([0]);
  });
});

it("boxOf gives the area of a layer", () => {
  expect(boxOf(AT, LINES)).toEqual({ left: 100, top: 20, width: 200, height: 80 });
});

describe("movedPlace", () => {
  it("takes the nearest column and row", () => {
    expect(movedPlace(AT, LINES, { x: 60, y: 0 })).toEqual({ col: 4, row: 2 });
    expect(movedPlace(AT, LINES, { x: 80, y: 12 })).toEqual({ col: 5, row: 3 });
    expect(movedPlace(AT, LINES, { x: -20, y: -8 })).toEqual({ col: 3, row: 2 });
  });

  it("knows that rows can have different heights", () => {
    expect(movedPlace(AT, LINES, { x: 0, y: 45 }).row).toBe(3);
    expect(movedPlace(AT, LINES, { x: 0, y: 75 }).row).toBe(4);
  });

  it("goes on below the last row, where the block will grow, and past every other edge", () => {
    expect(movedPlace(AT, LINES, { x: 0, y: 180 }).row).toBe(9);
    expect(movedPlace(AT, LINES, { x: -500, y: -500 })).toEqual({ col: -7, row: -23 });
  });
});

describe("resizedPlace", () => {
  it("moves only the edges of the handle", () => {
    expect(resizedPlace(AT, LINES, "e", { x: 60, y: 90 })).toEqual({ col: 3, row: 2, w: 5, h: 2 });
    expect(resizedPlace(AT, LINES, "w", { x: 60, y: 90 })).toEqual({ col: 4, row: 2, w: 3, h: 2 });
    expect(resizedPlace(AT, LINES, "se", { x: 60, y: 22 })).toEqual({ col: 3, row: 2, w: 5, h: 3 });
    expect(resizedPlace(AT, LINES, "nw", { x: -60, y: -18 })).toEqual({ col: 2, row: 1, w: 5, h: 3 });
    expect(resizedPlace(AT, LINES, "ne", { x: 60, y: -18 })).toEqual({ col: 3, row: 1, w: 5, h: 3 });
    expect(resizedPlace(AT, LINES, "sw", { x: -60, y: 22 })).toEqual({ col: 2, row: 2, w: 5, h: 3 });
  });

  it("keeps one cell when an edge passes the opposite one", () => {
    expect(resizedPlace(AT, LINES, "e", { x: -900, y: 0 })).toMatchObject({ col: 3, w: 1 });
    expect(resizedPlace(AT, LINES, "nw", { x: 900, y: 900 })).toEqual({ col: 6, row: 3, w: 1, h: 1 });
  });

  it("stops at the sides of the block and grows below it", () => {
    expect(resizedPlace(AT, LINES, "se", { x: 900, y: 100 })).toEqual({ col: 3, row: 2, w: 10, h: 7 });
    expect(resizedPlace(AT, LINES, "nw", { x: -900, y: -900 })).toEqual({ col: 1, row: 1, w: 6, h: 3 });
  });
});
