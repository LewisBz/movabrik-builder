import { describe, expect, it } from "vitest";
import { BODY_GLYPHS, HEADING_GLYPHS } from "./glyph-widths";
import { countLines, longestWord } from "./text-fit";

const INTER = BODY_GLYPHS.Inter;
const widthOf = (...input: Parameters<typeof longestWord>) => longestWord(...input).width;

describe("longestWord", () => {
  it("adds the widths of the letters of the widest word", () => {
    // Inter regular: H 75, o 61, l 25, a 57 hundredths of the font size, each rounded up.
    expect(widthOf("Hola", INTER)).toBeCloseTo(2.18, 1);
    expect(widthOf("Hola Hola", INTER)).toBe(widthOf("Hola", INTER));
    expect(widthOf("a internacional o", INTER)).toBe(widthOf("internacional", INTER));
  });

  it("measures the widest word, not the one with more letters", () => {
    expect(widthOf("illiilli WWWWWW", INTER)).toBe(widthOf("WWWWWW", INTER));
  });

  it("knows that a narrow font needs less room", () => {
    expect(widthOf("Fragancias", HEADING_GLYPHS.Oswald)).toBeLessThan(widthOf("Fragancias", HEADING_GLYPHS.Montserrat));
  });

  it("gives an accented letter the width of the letter, and a full square to what the fonts lack", () => {
    expect(widthOf("Colección", INTER)).toBe(widthOf("Coleccion", INTER));
    expect(widthOf("ñ", INTER)).toBe(widthOf("n", INTER));
    expect(widthOf("香水", INTER)).toBeGreaterThanOrEqual(2);
    expect(widthOf("🎁", INTER)).toBeGreaterThanOrEqual(1);
  });

  it("breaks where the browser breaks: spaces and hyphens", () => {
    expect(widthOf("paso-a-paso", INTER)).toBe(widthOf("paso-", INTER));
  });

  it("counts the letters of the word with more of them, for browsers that round the width of each letter", () => {
    expect(longestWord("illiilli WWWWWW", INTER).letters).toBe(8);
    expect(longestWord("Colección", INTER).letters).toBe(9);
    expect(longestWord("", INTER)).toEqual({ width: 0, letters: 0 });
  });
});

describe("countLines", () => {
  const word = widthOf("Hola", INTER);
  const space = (INTER[0] ?? 0) / 100;

  it("fills each line with as many words as fit", () => {
    expect(countLines("Hola Hola Hola", INTER, 3 * word + 2 * space)).toBe(1);
    expect(countLines("Hola Hola Hola", INTER, 2 * word + space)).toBe(2);
    expect(countLines("Hola Hola Hola", INTER, word)).toBe(3);
  });

  it("starts a line where the owner did, also an empty one", () => {
    expect(countLines("Hola\nHola", INTER, 100)).toBe(2);
    expect(countLines("Hola\n\nHola", INTER, 100)).toBe(3);
  });

  it("cuts a word that is wider than the line", () => {
    expect(countLines("Hola", INTER, word / 2 + 0.01)).toBe(2);
    expect(countLines("", INTER, 1)).toBe(1);
  });
});
