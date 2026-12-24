import { describe, expect, it } from "vitest";
import { BODY_GLYPHS, HEADING_GLYPHS } from "./glyph-widths";
import { longestWord } from "./text-fit";

const INTER = BODY_GLYPHS.Inter;

describe("longestWord", () => {
  it("adds the widths of the letters of the widest word", () => {
    // Inter regular: H 75, o 61, l 25, a 57 hundredths of the font size, each rounded up.
    expect(longestWord("Hola", INTER)).toBeCloseTo(2.18, 1);
    expect(longestWord("Hola Hola", INTER)).toBe(longestWord("Hola", INTER));
    expect(longestWord("a internacional o", INTER)).toBe(longestWord("internacional", INTER));
  });

  it("measures the widest word, not the one with more letters", () => {
    expect(longestWord("illiilli WWWWWW", INTER)).toBe(longestWord("WWWWWW", INTER));
  });

  it("knows that a narrow font needs less room", () => {
    expect(longestWord("Fragancias", HEADING_GLYPHS.Oswald)).toBeLessThan(longestWord("Fragancias", HEADING_GLYPHS.Montserrat));
  });

  it("gives an accented letter the width of the letter, and a full square to what the fonts lack", () => {
    expect(longestWord("Colección", INTER)).toBe(longestWord("Coleccion", INTER));
    expect(longestWord("ñ", INTER)).toBe(longestWord("n", INTER));
    expect(longestWord("香水", INTER)).toBeGreaterThanOrEqual(2);
    expect(longestWord("🎁", INTER)).toBeGreaterThanOrEqual(1);
  });

  it("breaks where the browser breaks: spaces and hyphens", () => {
    expect(longestWord("paso-a-paso", INTER)).toBe(longestWord("paso-", INTER));
  });
});
