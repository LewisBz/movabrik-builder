import { describe, expect, it } from "vitest";
import { placeOf, shiftOf, withFriction } from "./drag-math";

// A header, three sections of different heights and a footer, 8 px apart.
const rows = [
  { top: 0, height: 50 },
  { top: 58, height: 50 },
  { top: 116, height: 80 },
  { top: 204, height: 50 },
  { top: 262, height: 50 },
];
const range = { first: 1, last: 3 };

describe("placeOf", () => {
  it("stays until the leading edge passes the middle of the next row", () => {
    expect(placeOf(rows, 1, 47, range)).toBe(1);
    expect(placeOf(rows, 1, 49, range)).toBe(2);
    expect(placeOf(rows, 1, 122, range)).toBe(3);
  });

  it("works upwards and for the tall row too", () => {
    expect(placeOf(rows, 3, -47, range)).toBe(3);
    expect(placeOf(rows, 3, -49, range)).toBe(2);
    expect(placeOf(rows, 2, -40, range)).toBe(1);
  });

  it("never takes the place of the header or the footer", () => {
    expect(placeOf(rows, 2, -5000, range)).toBe(1);
    expect(placeOf(rows, 2, 5000, range)).toBe(3);
  });
});

describe("shiftOf", () => {
  it("opens one gap, on the side the row came from", () => {
    expect([0, 1, 2, 3, 4].map((index) => shiftOf(index, 1, 3, 58))).toEqual([0, 0, -58, -58, 0]);
    expect([0, 1, 2, 3, 4].map((index) => shiftOf(index, 3, 1, 58))).toEqual([0, 58, 58, 0, 0]);
    expect([0, 1, 2, 3, 4].map((index) => shiftOf(index, 2, 2, 58))).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("withFriction", () => {
  it("follows the pointer inside, and lags behind it outside", () => {
    expect(withFriction(20, -50, 100)).toBe(20);
    expect(withFriction(200, -50, 100)).toBe(120);
    expect(withFriction(-150, -50, 100)).toBe(-70);
  });
});
